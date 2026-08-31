#!/usr/bin/env node
/**
 * Submit claimStarkProof for 137 ETH SKYNT bundle — FAIL-CLOSED by default.
 *
 * Live broadcast requires ALL of:
 *   ZK_CLAIM_LIVE=1
 *   TREASURE_BRIDGE_PRIVATE_KEY or Solana id.json
 *   SphinxBootyBridge deployed with booty balance
 *   claimStarkProof simulation succeeds
 *
 * Never attaches 137 ETH as msg.value — release is from contract balance.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import {
  createPublicClient,
  createWalletClient,
  http,
  formatEther,
  decodeErrorResult,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";
import { CLAIM_STARK_PROOF_ABI, CLAIM_TX_VALUE_WEI } from "../src/lib/zkStarknetClaim.ts";
import { assessSubmitPreflight } from "../src/lib/qai/zkClaimPipeline.ts";
import { ZK_CLAIM_PIPELINE_PATH } from "../src/lib/qai/zkClaimPipeline.ts";
import { ethereumRpc } from "../src/lib/mainnetRpc.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const PIPELINE_PATH = join(ROOT, "public/treasure/zk-claim-pipeline.json");
const RPC = ethereumRpc();
const LIVE = process.env.ZK_CLAIM_LIVE === "1";

async function ensurePipeline() {
  if (existsSync(PIPELINE_PATH)) return JSON.parse(readFileSync(PIPELINE_PATH, "utf8"));
  console.log("==> Running zk:validate first…");
  execSync("node ./scripts/zk-claim-validate.mjs", { cwd: ROOT, stdio: "inherit" });
  return JSON.parse(readFileSync(PIPELINE_PATH, "utf8"));
}

async function simulateClaim(client, artifact, from) {
  const { claimCalldata } = artifact;
  try {
    await client.call({
      account: from,
      to: claimCalldata.contract,
      data: claimCalldata.calldata,
      value: 0n,
    });
    return true;
  } catch (err) {
    const msg = err?.shortMessage ?? err?.message ?? String(err);
    console.log("    ⊘ Simulation reverted:", msg.slice(0, 200));
    try {
      if (err?.data) {
        const decoded = decodeErrorResult({ abi: CLAIM_STARK_PROOF_ABI, data: err.data });
        console.log("    Revert:", decoded.errorName, decoded.args);
      }
    } catch {
      /* unknown */
    }
    return false;
  }
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log(`║  ZK CLAIM SUBMIT — ${LIVE ? "LIVE" : "DRY-RUN"}                                      ║`);
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log("137 ETH is proof-ledger only — NOT spendable without bridge balance.");
  console.log(`ZK_CLAIM_LIVE=${LIVE ? "1" : "0 (set to 1 for broadcast)"}`);
  console.log("");

  const artifact = await ensurePipeline();
  const key = resolveBridgeKey();

  const ethClient = createPublicClient({ chain: mainnet, transport: http(RPC) });
  let bridgeBalanceWei = 0n;
  try {
    bridgeBalanceWei = await ethClient.getBalance({ address: artifact.claimCalldata.contract });
  } catch {
    /* fail closed below */
  }

  let signerFunded = false;
  if (key) {
    try {
      const bal = await ethClient.getBalance({ address: key.address });
      signerFunded = bal > 0n;
    } catch {
      /* fail closed */
    }
  }

  let bridgeIsContract = false;
  try {
    const code = await ethClient.getBytecode({ address: artifact.claimCalldata.contract });
    bridgeIsContract = Boolean(code && code !== "0x");
  } catch {
    /* fail closed */
  }

  const simulationOk = key
    ? await simulateClaim(ethClient, artifact, key.address)
    : false;

  const preflight = {
    signerPresent: Boolean(key),
    signerAddress: key?.address,
    signerFunded,
    bridgeIsContract,
    bridgeBalanceWei: bridgeBalanceWei.toString(),
    bridgeBalanceEth: Number(formatEther(bridgeBalanceWei)),
    vault: artifact.publicInputs.vault,
    claimValueWei: CLAIM_TX_VALUE_WEI,
    simulationOk,
    blockers: [...artifact.preflight.blockers],
  };

  const { ready, blockers } = assessSubmitPreflight(preflight);

  artifact.preflight = preflight;
  artifact.verdict = ready ? "SUBMIT_READY" : "VALIDATED_EVIDENCE";
  artifact.spendable = ready;
  artifact.generatedAt = new Date().toISOString();
  writeFileSync(PIPELINE_PATH, JSON.stringify(artifact, null, 2));

  console.log(`contract: ${artifact.claimCalldata.contract}`);
  console.log(`bridge balance: ${preflight.bridgeBalanceEth.toFixed(6)} ETH`);
  console.log(`bridge is contract: ${bridgeIsContract}`);
  console.log(`simulation: ${simulationOk ? "ok" : "reverted/skipped"}`);
  console.log(`submit ready: ${ready}`);
  console.log("");

  if (blockers.length) {
    console.log("blockers (fail-closed):");
    for (const b of blockers) console.log(`  - ${b}`);
    console.log("");
  }

  if (!LIVE) {
    console.log("DRY-RUN — no transaction broadcast.");
    console.log("Live path: ZK_CLAIM_LIVE=1 npm run zk:submit");
    process.exit(ready ? 0 : 1);
  }

  if (!ready) {
    console.error("FAIL_CLOSED — preflight blockers prevent live submit.");
    process.exit(1);
  }

  if (!key) {
    console.error("FAIL_CLOSED — no operator key.");
    process.exit(1);
  }

  console.log("==> Broadcasting claimStarkProof (value 0)…");
  const account = privateKeyToAccount(key.privateKey);
  const wallet = createWalletClient({
    account,
    chain: mainnet,
    transport: http(RPC),
  });

  const hash = await wallet.writeContract({
    address: artifact.claimCalldata.contract,
    abi: CLAIM_STARK_PROOF_ABI,
    functionName: "claimStarkProof",
    args: [
      artifact.publicInputs.lockCommitment,
      BigInt(artifact.publicInputs.nonce),
      artifact.publicInputs.stateSig,
      artifact.publicInputs.traceRoot,
    ],
    value: 0n,
  });

  console.log(`✓ tx hash: ${hash}`);
  artifact.mainnetTx = { hash, broadcastAt: new Date().toISOString() };
  writeFileSync(PIPELINE_PATH, JSON.stringify(artifact, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
