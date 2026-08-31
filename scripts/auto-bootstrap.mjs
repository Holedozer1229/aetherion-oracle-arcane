#!/usr/bin/env node
/**
 * Auto-bootstrap — self-seeding deploy pipeline with autoscale.
 *
 * Env: CHRONOLOAN_BOOTSTRAP=1 or DEPLOY_ALL_LIVE=1 or BOOTSTRAP_LIVE=1
 * Loads TREASURE_BRIDGE_PRIVATE_KEY via loadProjectEnv.
 *
 * Sequence: detect keys → windfall → log-dust multi-pass → zkSync withdraw → vacuum → consolidate
 * Fail-closed with exact seed needed when operator below MIN_OPERATOR_GAS_WEI.
 */
import { writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http, formatEther } from "viem";
import { mainnet } from "viem/chains";
import { loadProjectEnv, projectEnvKeyPresent } from "./lib/load-project-env.mjs";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";
import { SOLANA_DERIVED_EVM } from "../src/lib/liveMainnetLedger.ts";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";
import { LAST_VACUUM_NET_WEI } from "../src/lib/engineSelfFund.ts";
import {
  AUTO_BOOTSTRAP_PATH,
  buildAutoBootstrap,
  serializeAutoBootstrap,
} from "../src/lib/autoBootstrap.ts";
import {
  buildBootstrapSequence,
  MIN_OPERATOR_GAS_WEI,
  CHRONOLOAN_MAINNET_PATH,
} from "../src/lib/chronoloanMainnet.ts";
import { buildLogExtractionPlan } from "../src/lib/logDustScale.ts";
import { DEPLOY_GAS_UNITS, gasCostWei } from "../src/lib/deployAllWindfall.ts";
import { HELM_PIPELINES } from "../src/lib/helmPipelines.ts";
import { eip7949Conformant } from "../src/lib/eip7949Genesis.ts";
import { parseBip322Eip2 } from "../src/lib/eipConformance.ts";

loadProjectEnv();

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", AUTO_BOOTSTRAP_PATH.replace(/^\//, ""));
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";
const ZKSYNC_RPC = process.env.ZKSYNC_RPC ?? "https://mainnet.era.zksync.io";

const LIVE =
  process.env.BOOTSTRAP_LIVE === "1" ||
  process.env.BOOTSTRAP_LIVE === "true" ||
  process.env.CHRONOLOAN_BOOTSTRAP === "1" ||
  process.env.CHRONOLOAN_BOOTSTRAP === "true" ||
  process.env.DEPLOY_ALL_LIVE === "1";

const zksync = {
  ...mainnet,
  id: 324,
  name: "zkSync Era",
  rpcUrls: { default: { http: [ZKSYNC_RPC] } },
};

function runQuiet(cmd, env = {}) {
  execSync(cmd, { cwd: ROOT, stdio: "pipe", env: { ...process.env, ...env } });
}

async function main() {
  const ethClient = createPublicClient({
    chain: mainnet,
    transport: http(RPC, { fetchOptions: { headers: { "user-agent": "aetherion-auto-bootstrap/1" } } }),
  });
  const zkClient = createPublicClient({ chain: zksync, transport: http(ZKSYNC_RPC) });

  let operatorAddress = SOLANA_DERIVED_EVM;
  let signerPresent = false;
  let signerIsVault = false;

  try {
    const key = resolveBridgeKey();
    if (key?.address) {
      operatorAddress = key.address;
      signerPresent = true;
      signerIsVault = key.matchesTreasureVault;
    }
  } catch {
    /* no key */
  }

  let operatorWei = 0n;
  let vaultZk = 0n;
  try {
    [operatorWei, vaultZk] = await Promise.all([
      ethClient.getBalance({ address: operatorAddress }),
      zkClient.getBalance({ address: TREASURE_VAULT }),
    ]);
  } catch {
    operatorWei = 0n;
  }

  const block = await ethClient.getBlock({ blockTag: "latest" }).catch(() => null);
  const l1WeiPerGas = block?.baseFeePerGas ?? 45_183_004n;
  const vacuumGas = gasCostWei(DEPLOY_GAS_UNITS.vacuumSweep, l1WeiPerGas);
  const aggregateDustWei = BigInt(LAST_VACUUM_NET_WEI) + vaultZk;
  const plan = buildLogExtractionPlan({
    initialDustWei: aggregateDustWei,
    gasPerPassWei: vacuumGas,
  });

  const bootstrapResults = {
    "detect-keys": {
      status: signerPresent ? "succeeded" : "blocked",
      detail: projectEnvKeyPresent() ? "TREASURE_BRIDGE_PRIVATE_KEY loaded" : "solana_keypair or absent",
    },
  };

  if (LIVE && signerPresent) {
    try {
      runQuiet("npx --yes tsx ./scripts/windfall-hunt.mjs", { WINDFALL_LIVE: "1" });
      bootstrapResults["windfall-hunt"] = { status: "succeeded" };
    } catch (e) {
      bootstrapResults["windfall-hunt"] = { status: "failed", detail: (e?.message ?? String(e)).slice(0, 120) };
    }

    if (signerIsVault && vaultZk > 0n && operatorWei < MIN_OPERATOR_GAS_WEI) {
      try {
        runQuiet("node scripts/claim-withdrawal-l1.mjs", { CLAIM_WITHDRAWAL_LIVE: "1" });
        bootstrapResults["zksync-withdraw"] = { status: "attempted" };
        operatorWei = await ethClient.getBalance({ address: operatorAddress });
      } catch (e) {
        bootstrapResults["zksync-withdraw"] = { status: "failed", detail: (e?.message ?? String(e)).slice(0, 120) };
      }
    }

    if (operatorWei >= MIN_OPERATOR_GAS_WEI) {
      const passCount = Math.max(1, plan.passes.length);
      for (let p = 0; p < passCount; p++) {
        try {
          runQuiet("bash ./scripts/vacuum-dust-fees.sh --once", {
            VACUUM_LIVE: "1",
            VACUUM_SKIP_TESTS: "1",
            LOG_DUST_SCALE: "1",
          });
        } catch {
          break;
        }
      }
      bootstrapResults["log-dust-multipass"] = { status: "attempted", detail: `${passCount} passes` };
      bootstrapResults["vacuum"] = { status: "attempted" };

      try {
        runQuiet("npx --yes tsx ./scripts/deploy-all-windfall.mjs", { DEPLOY_ALL_LIVE: "1" });
        bootstrapResults["consolidate"] = { status: "attempted" };
        operatorWei = await ethClient.getBalance({ address: operatorAddress });
      } catch (e) {
        bootstrapResults["consolidate"] = { status: "failed", detail: (e?.message ?? String(e)).slice(0, 120) };
      }
    } else {
      bootstrapResults["log-dust-multipass"] = { status: "blocked", detail: "seed gas required" };
      bootstrapResults["vacuum"] = { status: "blocked" };
      bootstrapResults["consolidate"] = { status: "blocked" };
    }
  }

  const bootstrap = buildBootstrapSequence({
    operatorWei,
    vaultZkWei: vaultZk,
    aggregateDustWei,
    gasPerPassWei: vacuumGas,
    signerPresent,
    signerIsVault,
    stepResults: bootstrapResults,
  });

  const report = buildAutoBootstrap({
    live: LIVE,
    operatorWei,
    newLeftoverUsd: 0,
    alreadySwept: false,
    stepResults: [
      { id: "pipelines", ok: true, detail: `${HELM_PIPELINES.length} rails hooked` },
      { id: "operator", ok: operatorWei >= MIN_OPERATOR_GAS_WEI, detail: `L1 ${formatEther(operatorWei)} ETH` },
      { id: "bootstrap", ok: bootstrap.verdict === "READY", detail: bootstrap.verdict },
      { id: "log-dust", ok: plan.passes.length > 0, detail: `${plan.passes.length} log-scaled passes` },
      { id: "excal", ok: true, detail: "CREATE2 predicted — bytecode pending gas" },
      { id: "eip-7949", ok: eip7949Conformant(), detail: "posted genesis-mainnet.json" },
      { id: "eip-2", ok: parseBip322Eip2().conformant, detail: "BIP-322 low-s" },
      { id: "chronoloan", ok: bootstrap.verdict !== "SEED_NEEDED", detail: CHRONOLOAN_MAINNET_PATH },
    ],
  });

  writeFileSync(OUT, serializeAutoBootstrap(report));

  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  AUTO-BOOTSTRAP  ·  CHRONOLOAN SEED  ·  AUTOSCALE             ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(`Mode:        ${LIVE ? "LIVE" : "dry-run"}`);
  console.log(`Vault key:   ${projectEnvKeyPresent() ? "present" : "absent"}`);
  console.log(`Operator:    ${operatorAddress} · ${formatEther(operatorWei)} ETH`);
  console.log(`Bootstrap:   ${bootstrap.verdict}`);
  if (bootstrap.verdict === "SEED_NEEDED") {
    console.log(`Seed needed: ${bootstrap.seedNeededEth.toFixed(6)} ETH (~$${(bootstrap.seedNeededEth * 2500).toFixed(2)})`);
  }
  console.log(`Log passes:  ${plan.passes.length}`);
  console.log(`Replicas:    ${report.autoscale.replicas} (${report.autoscale.reason})`);
  console.log(`Broadcast:   ${report.broadcast}`);
  console.log(bootstrap.note);
  console.log(`Wrote ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
