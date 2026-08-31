#!/usr/bin/env node
/**
 * Export full verified evidence-backed claim bundle for manual bridge deploy + claimStarkProof.
 *
 * Writes:
 *   public/treasure/manual-claim-export.json
 *   public/treasure/manual-claim/*.json  (split artifacts)
 *   public/treasure/windfall-status.json   (when windfall-hunt exists or refreshed)
 *
 * Default dry-run. Live RPC probe: MANUAL_CLAIM_LIVE=1
 *
 *   npm run claim:export
 *   MANUAL_CLAIM_LIVE=1 npm run claim:export
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import { createPublicClient, http, formatEther, encodeDeployData } from "viem";
import { mainnet } from "viem/chains";
import {
  buildManualClaimExport,
  buildWindfallStatus,
  manualClaimExportTraceLines,
  MANUAL_CLAIM_EXPORT_PATH,
  WINDFALL_STATUS_PATH,
} from "../src/lib/qai/manualClaimExport.ts";
import { buildStarknetClaimEvidence } from "../src/lib/qai/starknetClaimEvidence.ts";
import { buildZkClaimPipeline } from "../src/lib/qai/zkClaimPipeline.ts";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";
import {
  predictSphinxBridgeAddress,
  SPHINX_BOOTY_BRIDGE_ABI,
  SPHINX_BOOTY_BRIDGE_BYTECODE_PATH,
} from "../src/lib/bootyInject.ts";
import { buildWindfallHunt } from "../src/lib/windfallHunt.ts";
import { SKYNT_SOURCE_WALLET } from "../src/lib/zkStarknetClaim.ts";
import { SOLANA_DERIVED_EVM } from "../src/lib/liveMainnetLedger.ts";
import { LAST_VACUUM_NET_WEI } from "../src/lib/engineSelfFund.ts";
import { SOLANA_DEPLOY_WALLET } from "../src/lib/wormholeEventHorizon.ts";
import { ethereumRpc } from "../src/lib/mainnetRpc.ts";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";
import { assertSpeculativeRealPreflight } from "./lib/speculative-real-preflight.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/manual-claim-export.json");
const OUT_DIR = join(ROOT, "public/treasure/manual-claim");
const WINDFALL_OUT = join(ROOT, "public/treasure/windfall-hunt.json");
const WINDFALL_STATUS = join(ROOT, "public/treasure/windfall-status.json");
const SPEND = join(ROOT, "public/treasure/spendability-playbook.json");
const RPC = ethereumRpc();
const ZKSYNC_RPC = process.env.ZKSYNC_RPC ?? "https://mainnet.era.zksync.io";
const LIVE = process.env.MANUAL_CLAIM_LIVE === "1" || process.env.MANUAL_CLAIM_LIVE === "true";

const zksync = {
  ...mainnet,
  id: 324,
  name: "zkSync Era",
  rpcUrls: { default: { http: [ZKSYNC_RPC] } },
};

function loadJson(rel) {
  return JSON.parse(readFileSync(join(ROOT, rel), "utf8"));
}

function ensure(rel, cmd, label) {
  const path = join(ROOT, rel);
  if (existsSync(path)) return;
  console.log(`==> ${label} missing — running ${cmd}…`);
  execSync(cmd, { cwd: ROOT, stdio: "inherit" });
}

async function probeBalances() {
  const ethClient = createPublicClient({ chain: mainnet, transport: http(RPC) });
  const zkClient = createPublicClient({ chain: zksync, transport: http(ZKSYNC_RPC) });

  let operatorAddress = SOLANA_DERIVED_EVM;
  let signerPresent = false;
  let signerIsVault = false;
  try {
    const key = resolveBridgeKey();
    if (key?.address) {
      operatorAddress = key.address;
      signerPresent = true;
      signerIsVault = key.address.toLowerCase() === TREASURE_VAULT.toLowerCase();
    }
  } catch {
    /* no signer */
  }

  const [vaultL1, vaultZk, operatorL1, skyntL1, vaultCode] = await Promise.all([
    ethClient.getBalance({ address: TREASURE_VAULT }),
    zkClient.getBalance({ address: TREASURE_VAULT }),
    ethClient.getBalance({ address: operatorAddress }),
    ethClient.getBalance({ address: SKYNT_SOURCE_WALLET }),
    ethClient.getBytecode({ address: TREASURE_VAULT }),
  ]);

  const bridgeIsContract = Boolean(vaultCode && vaultCode !== "0x");
  const blockers = [];
  if (!bridgeIsContract) blockers.push("Vault is EOA — deploy SphinxBootyBridge first");

  return {
    vaultL1,
    vaultZk,
    operatorL1,
    skyntL1,
    operatorAddress,
    signerPresent,
    signerIsVault,
    bridgeIsContract,
    blockers,
    ethClient,
  };
}

async function getBridgePreflight(starkRaw) {
  const probe = await probeBalances();
  let bridgeAddress = TREASURE_VAULT;
  let predictedCreate2 = null;

  if (!probe.bridgeIsContract) {
    try {
      const binPath = join(ROOT, SPHINX_BOOTY_BRIDGE_BYTECODE_PATH);
      if (existsSync(binPath)) {
        const bytecode = `0x${readFileSync(binPath, "utf8").trim()}`;
        const initCode = encodeDeployData({
          abi: SPHINX_BOOTY_BRIDGE_ABI,
          bytecode,
          args: [starkRaw.stateSig, TREASURE_VAULT, BigInt(starkRaw.lock.amountWei)],
        });
        predictedCreate2 = predictSphinxBridgeAddress(initCode);
        bridgeAddress = predictedCreate2;
      }
    } catch {
      /* optional */
    }
  }

  let bridgeBalanceWei = probe.vaultL1;
  try {
    bridgeBalanceWei = await probe.ethClient.getBalance({ address: bridgeAddress });
  } catch {
    probe.blockers.push("RPC balance check failed");
  }

  return {
    preflight: {
      signerPresent: probe.signerPresent,
      signerAddress: probe.operatorAddress,
      signerFunded: probe.operatorL1 > 0n,
      bridgeIsContract: probe.bridgeIsContract,
      bridgeBalanceWei: bridgeBalanceWei.toString(),
      bridgeBalanceEth: Number(formatEther(bridgeBalanceWei)),
      vault: TREASURE_VAULT,
      claimValueWei: "0",
      simulationOk: false,
      blockers: probe.blockers,
    },
    bridgeContract: probe.bridgeIsContract ? TREASURE_VAULT : null,
    predictedCreate2Bridge: predictedCreate2,
    probe,
  };
}

async function refreshWindfall(probe) {
  const spendability = existsSync(SPEND) ? JSON.parse(readFileSync(SPEND, "utf8")) : null;
  const vacuum = existsSync(join(ROOT, "public/treasure/dust-vacuum-status.json"))
    ? loadJson("public/treasure/dust-vacuum-status.json")
    : null;
  const tetra = existsSync(join(ROOT, "public/treasure/tetra-pow.json"))
    ? loadJson("public/treasure/tetra-pow.json")
    : null;

  const hunt = buildWindfallHunt({
    vaultL1Wei: probe.vaultL1,
    vaultZkWei: probe.vaultZk,
    operatorL1Wei: probe.operatorL1,
    skyntPortfolioL1Wei: probe.skyntL1,
    vacuumStockWei: BigInt(LAST_VACUUM_NET_WEI),
    vacuumNetWei: vacuum?.profit?.netWei ? BigInt(vacuum.profit.netWei) : undefined,
    tetraSupply: tetra?.supply ?? 0,
    tetraTipHash: tetra?.tip?.hash ?? null,
    operatorAddress: probe.operatorAddress,
    signerPresent: probe.signerPresent,
    signerIsVault: probe.signerIsVault,
    spendabilityVerdict: spendability?.verdict ?? null,
    live: LIVE,
  });

  writeFileSync(WINDFALL_OUT, `${JSON.stringify(hunt, null, 2)}\n`);
  const status = buildWindfallStatus(hunt);
  writeFileSync(
    WINDFALL_STATUS,
    `${JSON.stringify({ kind: "windfall-status", version: "1.0.0", ...status, huntArtifact: "/treasure/windfall-hunt.json" }, null, 2)}\n`,
  );
  return hunt;
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  MANUAL CLAIM EXPORT — evidence bundle for bridge + claim       ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode: ${LIVE ? "live RPC probe" : "dry-run"}`);
  console.log("137 ETH = proof-ledger only unless bridge contract holds balance.");
  console.log("");

  assertSpeculativeRealPreflight({ minimumPhase: "0", label: "claim:export", bootstrap: true });

  ensure("public/treasure/spendability-playbook.json", "npx --yes tsx ./scripts/spendability-audit.mjs", "spendability-playbook.json");
  ensure("public/treasure/pos-evidence.json", "npx --yes tsx ./scripts/pos-evidence.mjs", "pos-evidence.json");

  const starkRaw = loadJson("public/treasure/stark-bridge-claim-1814332222_88b0.json");
  const groth16Raw = loadJson("zk/examples/groth16-booty-lock.json");
  const halo2Raw = loadJson("zk/examples/halo2-booty-lock.json");
  const halo3Raw = loadJson("zk/examples/halo3-booty-lock.json");
  const circomRaw = loadJson("zk/examples/circom-booty-lock.json");

  const { preflight, bridgeContract, predictedCreate2Bridge, probe } = await getBridgePreflight(starkRaw);
  const windfall = await refreshWindfall(probe);

  let zkCalldata;
  if (existsSync(join(ROOT, "public/treasure/zkstarknet-mainnet-claim.json"))) {
    const zk = loadJson("public/treasure/zkstarknet-mainnet-claim.json");
    zkCalldata = zk.mainnetClaim?.calldata;
  }

  const export_ = buildManualClaimExport({
    starkBridge: starkRaw,
    zkClaimCalldata: zkCalldata,
    preflight,
    bridgeContract,
    predictedCreate2Bridge,
    groth16: {
      proof: groth16Raw.proof,
      publicSignals: groth16Raw.publicSignals,
      artifact: "zk/examples/groth16-booty-lock.json",
    },
    halo2: { ...halo2Raw, artifact: "zk/examples/halo2-booty-lock.json" },
    halo3: { ...halo3Raw, artifact: "zk/examples/halo3-booty-lock.json" },
    circom: { ...circomRaw, artifact: "zk/examples/circom-booty-lock.json" },
    windfall,
  });

  writeFileSync(OUT, `${JSON.stringify(export_, null, 2)}\n`);

  mkdirSync(OUT_DIR, { recursive: true });
  const starkEvidence = buildStarknetClaimEvidence(starkRaw);
  writeFileSync(join(OUT_DIR, "starknet-claim-evidence.json"), `${JSON.stringify(starkEvidence, null, 2)}\n`);
  const pipeline = buildZkClaimPipeline({
    starknetEvidence: starkEvidence,
    groth16: { proof: groth16Raw.proof, publicSignals: groth16Raw.publicSignals },
    halo2: halo2Raw,
    halo3: halo3Raw,
    circom: circomRaw,
    preflight,
    bridgeContract: bridgeContract ?? predictedCreate2Bridge ?? undefined,
  });
  writeFileSync(join(OUT_DIR, "zk-claim-pipeline.json"), `${JSON.stringify(pipeline, null, 2)}\n`);
  writeFileSync(join(OUT_DIR, "claim-calldata.json"), `${JSON.stringify(export_.claimStarkProof, null, 2)}\n`);
  writeFileSync(join(OUT_DIR, "preflight-checklist.json"), `${JSON.stringify(export_.preflight, null, 2)}\n`);
  writeFileSync(join(OUT_DIR, "manual-steps.json"), `${JSON.stringify(export_.manualSteps, null, 2)}\n`);

  console.log(`✓ wrote ${MANUAL_CLAIM_EXPORT_PATH}`);
  console.log(`✓ wrote ${OUT_DIR}/*.json`);
  console.log(`✓ wrote ${WINDFALL_STATUS_PATH}`);
  console.log("");

  for (const line of manualClaimExportTraceLines(export_)) {
    console.log(line);
  }

  process.exit(export_.verdict === "FAIL_CLOSED" ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
