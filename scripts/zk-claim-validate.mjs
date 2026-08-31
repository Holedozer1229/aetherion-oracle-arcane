#!/usr/bin/env node
/**
 * Validate Groth16 · Halo2 · Halo3 · Circom · STARK evidence for 137 ETH SKYNT claim.
 * Default dry-run — writes public/treasure/zk-claim-pipeline.json + starknet-claim-evidence.json
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http, formatEther } from "viem";
import { mainnet } from "viem/chains";
import { buildStarknetClaimEvidence, STARKNET_CLAIM_EVIDENCE_PATH } from "../src/lib/qai/starknetClaimEvidence.ts";
import {
  buildZkClaimPipeline,
  ZK_CLAIM_PIPELINE_PATH,
} from "../src/lib/qai/zkClaimPipeline.ts";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";
import { predictSphinxBridgeAddress, SPHINX_BOOTY_BRIDGE_BYTECODE_PATH } from "../src/lib/bootyInject.ts";
import { ethereumRpc } from "../src/lib/mainnetRpc.ts";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";
import { assertSpeculativeRealPreflight } from "./lib/speculative-real-preflight.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const OUT_PIPELINE = join(ROOT, "public/treasure/zk-claim-pipeline.json");
const OUT_EVIDENCE = join(ROOT, "public/treasure/starknet-claim-evidence.json");
const RPC = ethereumRpc();

function loadJson(rel) {
  return JSON.parse(readFileSync(join(ROOT, rel), "utf8"));
}

async function getBridgePreflight() {
  const client = createPublicClient({ chain: mainnet, transport: http(RPC) });
  const vault = TREASURE_VAULT;
  let bridgeAddress = vault;
  let bridgeIsContract = false;
  let bridgeBalanceWei = 0n;
  let simulationOk = false;
  const blockers = [];

  try {
    const code = await client.getBytecode({ address: vault });
    bridgeIsContract = Boolean(code && code !== "0x");
  } catch {
    blockers.push("RPC bytecode check failed");
  }

  if (!bridgeIsContract) {
    blockers.push("Vault is EOA — no claimStarkProof release path");
    try {
      const binPath = join(ROOT, SPHINX_BOOTY_BRIDGE_BYTECODE_PATH);
      if (existsSync(binPath)) {
        const { encodeDeployData, padHex } = await import("viem");
        const { CREATE2_SALT } = await import("../src/lib/skyntProvenance.ts");
        const bytecode = `0x${readFileSync(binPath, "utf8").trim()}`;
        const initCode = encodeDeployData({
          abi: [
            {
              type: "constructor",
              inputs: [
                { name: "_stateSig", type: "bytes32" },
                { name: "_vault", type: "address" },
                { name: "_bootyWei", type: "uint256" },
              ],
            },
          ],
          bytecode,
          args: [
            starkRaw.stateSig,
            vault,
            BigInt(starkRaw.lock.amountWei),
          ],
        });
        bridgeAddress = predictSphinxBridgeAddress(initCode);
      }
    } catch {
      /* predicted address optional */
    }
  } else {
    bridgeAddress = vault;
  }

  try {
    bridgeBalanceWei = await client.getBalance({ address: bridgeAddress });
  } catch {
    blockers.push("RPC balance check failed");
  }

  const key = resolveBridgeKey();
  let signerFunded = false;
  if (key) {
    try {
      const bal = await client.getBalance({ address: key.address });
      signerFunded = bal > 0n;
    } catch {
      blockers.push("Signer balance check failed");
    }
  }

  return {
    signerPresent: Boolean(key),
    signerAddress: key?.address,
    signerFunded,
    bridgeIsContract,
    bridgeBalanceWei: bridgeBalanceWei.toString(),
    bridgeBalanceEth: Number(formatEther(bridgeBalanceWei)),
    vault,
    claimValueWei: "0",
    simulationOk,
    blockers,
    bridgeAddress,
  };
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  ZK CLAIM VALIDATE — Groth16 · Halo2 · Halo3 · Circom · STARK ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log("137 ETH = proof-ledger only unless bridge contract holds balance.");
  console.log("");

  assertSpeculativeRealPreflight({ minimumPhase: "I", label: "zk:validate" });

  const starkRaw = loadJson("public/treasure/stark-bridge-claim-1814332222_88b0.json");
  const groth16Raw = loadJson("zk/examples/groth16-booty-lock.json");
  const halo2Raw = loadJson("zk/examples/halo2-booty-lock.json");
  const halo3Raw = loadJson("zk/examples/halo3-booty-lock.json");
  const circomRaw = loadJson("zk/examples/circom-booty-lock.json");

  const stark = starkRaw;
  const evidence = buildStarknetClaimEvidence(stark);
  writeFileSync(OUT_EVIDENCE, JSON.stringify(evidence, null, 2));
  console.log(`✓ wrote ${STARKNET_CLAIM_EVIDENCE_PATH} (${evidence.verdict})`);

  const pre = await getBridgePreflight();
  const artifact = buildZkClaimPipeline({
    starknetEvidence: evidence,
    groth16: {
      proof: groth16Raw.proof,
      publicSignals: groth16Raw.publicSignals,
    },
    halo2: halo2Raw,
    halo3: halo3Raw,
    circom: circomRaw,
    preflight: {
      signerPresent: pre.signerPresent,
      signerAddress: pre.signerAddress,
      signerFunded: pre.signerFunded,
      bridgeIsContract: pre.bridgeIsContract,
      bridgeBalanceWei: pre.bridgeBalanceWei,
      bridgeBalanceEth: pre.bridgeBalanceEth,
      vault: pre.vault,
      claimValueWei: pre.claimValueWei,
      simulationOk: pre.simulationOk,
      blockers: pre.blockers,
    },
    bridgeContract: pre.bridgeAddress,
  });

  writeFileSync(OUT_PIPELINE, JSON.stringify(artifact, null, 2));
  console.log(`✓ wrote ${ZK_CLAIM_PIPELINE_PATH} (${artifact.verdict})`);
  console.log("");

  for (const s of artifact.schemes) {
    const mark = s.valid ? "✓" : "✗";
    console.log(`  ${mark} ${s.scheme.padEnd(8)} struct=${s.structuralOk} bound=${s.publicInputBound}`);
    for (const e of s.errors) console.log(`      ${e}`);
  }

  console.log("");
  console.log(`verdict: ${artifact.verdict}`);
  console.log(`spendable: ${artifact.spendable}`);
  if (artifact.preflight.blockers.length) {
    console.log("blockers:");
    for (const b of artifact.preflight.blockers) console.log(`  - ${b}`);
  }

  process.exit(artifact.verdict === "FAIL_CLOSED" ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
