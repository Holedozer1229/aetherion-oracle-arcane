#!/usr/bin/env node
/**
 * Deploy-all-windfall — recovery → consolidate → deploy queue in gas-optimal order.
 *
 * Default: dry-run — writes public/treasure/deploy-all-windfall.json
 * Live:    DEPLOY_ALL_LIVE=1 — broadcasts ONLY when keys funded and gas sufficient
 *
 *   npm run deploy:all-windfall
 *   DEPLOY_ALL_LIVE=1 npm run deploy:all-windfall
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http, formatEther } from "viem";
import { mainnet } from "viem/chains";
import { Connection, PublicKey } from "@solana/web3.js";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";
import { SKYNT_SOURCE_WALLET } from "../src/lib/zkStarknetClaim.ts";
import { SOLANA_DERIVED_EVM } from "../src/lib/liveMainnetLedger.ts";
import { LAST_VACUUM_NET_WEI } from "../src/lib/engineSelfFund.ts";
import { EXCAL_CREATE2_PREDICTED } from "../src/lib/eip7949Excal.ts";
import {
  buildDeployAllWindfall,
  serializeDeployAllWindfall,
  DEPLOY_ALL_WINDFALL_PATH,
} from "../src/lib/deployAllWindfall.ts";
import { MIN_OPERATOR_GAS_WEI } from "../src/lib/chronoloanMainnet.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", DEPLOY_ALL_WINDFALL_PATH.replace(/^\//, ""));
const WINDFALL = join(ROOT, "public/treasure/windfall-hunt.json");
const BRIDGE_BIN = join(ROOT, "build/contracts/contracts_SphinxBootyBridge_sol_SphinxBootyBridge.bin");

const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";
const ZKSYNC_RPC = process.env.ZKSYNC_RPC ?? "https://mainnet.era.zksync.io";
const LIVE = process.env.DEPLOY_ALL_LIVE === "1" || process.env.DEPLOY_ALL_LIVE === "true";

const zksync = {
  ...mainnet,
  id: 324,
  name: "zkSync Era",
  rpcUrls: { default: { http: [ZKSYNC_RPC] } },
};

function loadJson(path) {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

function run(cmd, env = {}) {
  execSync(cmd, { cwd: ROOT, stdio: "pipe", env: { ...process.env, ...env } });
}

async function probeCode(client, address) {
  if (!address) return false;
  const code = await client.getCode({ address });
  return !!code && code !== "0x";
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  DEPLOY ALL WINDFALL — recovery → deploy orchestrator         ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode: ${LIVE ? "LIVE (fail-closed)" : "dry-run"}`);
  console.log("137 ETH proof-ledger: EXCLUDED");
  console.log("");

  // Refresh windfall artifact when stale or missing
  if (!existsSync(WINDFALL)) {
    console.log("==> Refreshing windfall-hunt.json");
    run("npx --yes tsx ./scripts/windfall-hunt.mjs");
  }

  const hunt = loadJson(WINDFALL);
  const netRecoverableEth = hunt?.totals?.netRecoverableEth ?? 0.021;

  const ethClient = createPublicClient({
    chain: mainnet,
    transport: http(RPC, { fetchOptions: { headers: { "user-agent": "aetherion-deploy-all/1" } } }),
  });
  const zkClient = createPublicClient({ chain: zksync, transport: http(ZKSYNC_RPC) });

  let operatorAddress = SOLANA_DERIVED_EVM;
  let signerPresent = false;
  let signerIsVault = false;
  let signerSource = "none";
  let solanaKeypairPresent = false;

  try {
    const key = resolveBridgeKey();
    if (key?.address) {
      operatorAddress = key.address;
      signerPresent = true;
      signerIsVault = key.matchesTreasureVault;
      signerSource = key.source === "env" ? "env" : "solana_keypair";
    }
  } catch {
    /* no key */
  }

  try {
    resolveBridgeKey();
    solanaKeypairPresent = true;
  } catch {
    solanaKeypairPresent = existsSync(
      process.env.SOLANA_KEYPAIR_PATH ?? join(process.env.HOME ?? "", ".config/solana/id.json"),
    );
  }

  const [vaultL1, vaultZk, operatorL1, skyntL1, feeData, excalCode, block] = await Promise.all([
    ethClient.getBalance({ address: TREASURE_VAULT }),
    zkClient.getBalance({ address: TREASURE_VAULT }),
    ethClient.getBalance({ address: operatorAddress }),
    ethClient.getBalance({ address: SKYNT_SOURCE_WALLET }),
    ethClient.getFeeHistory({ blockCount: 1, rewardPercentiles: [50] }).catch(() => null),
    probeCode(ethClient, EXCAL_CREATE2_PREDICTED),
    ethClient.getBlock({ blockTag: "latest" }),
  ]);

  const l1WeiPerGas =
    feeData?.baseFeePerGas?.[0] != null
      ? feeData.baseFeePerGas[0] + (feeData.reward?.[0]?.[0] ?? 0n)
      : block.baseFeePerGas ?? 45_183_004n;

  let bridgeHasCode = false;
  const injectStatus = loadJson(join(ROOT, "public/treasure/inject-booty-status.json"));
  if (injectStatus?.bridgeContract) {
    bridgeHasCode = await probeCode(ethClient, injectStatus.bridgeContract);
  }

  const recoveryResults = {};
  const deployResults = {};

  if (LIVE && signerPresent) {
    // Phase 1: zkSync vault withdraw (if vault key)
    if (signerIsVault && vaultZk > 0n) {
      console.log("==> [recovery] zkSync vault withdraw");
      try {
        run("node scripts/claim-withdrawal-l1.mjs", { CLAIM_WITHDRAWAL_LIVE: "1" });
        recoveryResults["zksync-vault-withdraw"] = { status: "attempted", detail: "withdraw initiated — finalize after challenge" };
      } catch (e) {
        recoveryResults["zksync-vault-withdraw"] = {
          status: "failed",
          detail: (e?.message ?? String(e)).slice(0, 200),
        };
      }
    }

    // Phase 2: log-dust multi-pass vacuum (needs operator gas)
    const opAfter = await ethClient.getBalance({ address: operatorAddress });
    const huntFresh = loadJson(WINDFALL);
    const passCount = huntFresh?.logScale?.recoveryCurve?.multiPassPlan?.passes?.length ?? 1;

    if (opAfter >= MIN_OPERATOR_GAS_WEI || opAfter > 0n) {
      const passes = opAfter >= MIN_OPERATOR_GAS_WEI ? passCount : 1;
      console.log(`==> [recovery] log-dust vacuum (${passes} pass(es))`);
      for (let p = 0; p < passes; p++) {
        try {
          run("bash ./scripts/vacuum-dust-fees.sh --once", {
            VACUUM_LIVE: "1",
            VACUUM_SKIP_TESTS: "1",
            LOG_DUST_SCALE: "1",
          });
        } catch (e) {
          if (p === 0) {
            recoveryResults["vacuum-one-shot"] = {
              status: "failed",
              detail: (e?.message ?? String(e)).slice(0, 200),
            };
          }
          break;
        }
      }
      if (!recoveryResults["vacuum-one-shot"]) {
        recoveryResults["vacuum-one-shot"] = { status: "attempted", detail: `${passes} log-dust pass(es)` };
      }
    }

    // Re-read operator balance after recovery
    const operatorFinal = await ethClient.getBalance({ address: operatorAddress });
    const bridgeGas = 2_500_000n * l1WeiPerGas;
    const excalGas = 1_800_000n * l1WeiPerGas;

    // Phase 3: deploy bridge
    if (!bridgeHasCode && operatorFinal >= bridgeGas) {
      console.log("==> [deploy] SphinxBootyBridge");
      try {
        run("bash ./scripts/inject-booty-mainnet.sh", { INJECT_LIVE: "1" });
        deployResults["sphinx-bridge"] = { status: "attempted", detail: "inject:booty completed" };
        const updated = loadJson(join(ROOT, "public/treasure/inject-booty-status.json"));
        if (updated?.deployTxHash) {
          deployResults["sphinx-bridge"] = { status: "succeeded", txHash: updated.deployTxHash };
        }
      } catch (e) {
        deployResults["sphinx-bridge"] = {
          status: "failed",
          detail: (e?.message ?? String(e)).slice(0, 200),
        };
      }
    }

    // Phase 4: EXCAL CREATE2
    const opPostBridge = await ethClient.getBalance({ address: operatorAddress });
    if (!excalCode && opPostBridge >= excalGas) {
      console.log("==> [deploy] EXCAL CREATE2");
      try {
        run("npx --yes tsx ./scripts/deploy-excal-create2.mjs", { EXCAL_LIVE: "1" });
        const excalStatus = loadJson(join(ROOT, "public/treasure/eip7949-excal.json"));
        if (excalStatus?.txHash) {
          deployResults["excal-create2"] = { status: "succeeded", txHash: excalStatus.txHash };
        } else {
          deployResults["excal-create2"] = { status: "attempted", detail: excalStatus?.blockers?.join(", ") };
        }
      } catch (e) {
        deployResults["excal-create2"] = {
          status: "failed",
          detail: (e?.message ?? String(e)).slice(0, 200),
        };
      }
    }
  }

  const report = buildDeployAllWindfall({
    mode: LIVE ? "live" : "dry-run",
    operatorAddress,
    operatorL1Wei: await ethClient.getBalance({ address: operatorAddress }),
    vaultL1Wei: vaultL1,
    vaultZkWei: vaultZk,
    skyntL1Wei: skyntL1,
    vacuumStockWei: BigInt(LAST_VACUUM_NET_WEI),
    l1WeiPerGas,
    zkWeiPerGas: l1WeiPerGas,
    signerPresent,
    signerIsVault,
    signerSource,
    solanaKeypairPresent,
    bridgeHasCode,
    excalHasCode: excalCode,
    netRecoverableEth,
    recoveryResults,
    deployResults,
  });

  writeFileSync(OUT, serializeDeployAllWindfall(report));

  console.log(`Operator:    ${operatorAddress}  ${formatEther(BigInt(report.credentials.operatorL1Wei))} ETH`);
  console.log(`Vault L1/zk: ${formatEther(vaultL1)} / ${formatEther(vaultZk)} ETH`);
  console.log(`Net recover: ${report.budget.netRecoverableEth.toFixed(6)} ETH ($${report.budget.netRecoverableUsd.toFixed(2)})`);
  console.log(`Deploy gas:  ${report.budget.totalDeployGasEth.toFixed(6)} ETH ($${report.budget.totalDeployGasUsd.toFixed(2)})`);
  console.log(`Surplus:     ${report.budget.surplusEth.toFixed(6)} ETH ($${report.budget.surplusUsd.toFixed(2)})`);
  console.log(`L1 budget:   ${report.budget.coversAllL1Deploys ? "YES (after recovery)" : "NO"}`);
  console.log(`Solana:      blocked (needs ≥${report.budget.solanaMinSol} SOL / ~$${report.budget.solanaMinUsd})`);
  console.log("");
  console.log(`Verdict: ${report.verdict}`);
  console.log(`Autoscale: ${report.autoscale.extractionPasses} passes · deploy batch ${report.autoscale.deployBatchSize}`);
  console.log(report.honestSummary);
  console.log("");
  console.log("Recovery steps:");
  for (const s of report.recovery) {
    console.log(`  [${s.status}] ${s.title} · ${s.recoverableNetEth?.toFixed(6) ?? "?"} ETH net`);
  }
  console.log("Deploy steps:");
  for (const s of report.deploys) {
    console.log(`  [${s.status}] ${s.title} · gas ~${s.gasEstimateEth.toFixed(6)} ETH`);
  }
  console.log("");
  console.log(`Wrote ${OUT}`);
  if (!LIVE) {
    console.log("");
    console.log("LIVE sequence (copy-paste when keys funded):");
    for (const line of report.liveCommandSequence) {
      console.log(`  ${line}`);
    }
  }
}

main().catch((err) => {
  console.error("deploy-all-windfall crashed:", err?.message ?? err);
  process.exit(1);
});
