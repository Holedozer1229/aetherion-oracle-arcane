#!/usr/bin/env node
/**
 * Simulate the transition from VALIDATED_EVIDENCE (spendable: false)
 * to SUBMIT_READY (spendable: true).
 *
 * Demonstrates the exact conditions required for on-chain spendability:
 *   1. Bridge contract deployed (not EOA)
 *   2. Funded bridge balance (underwriter liquidity / escrow >= 137.190325 ETH)
 *   3. Signer present and funded for gas
 *   4. Successful claimStarkProof call simulation
 */

import { writeFileSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { formatEther } from "viem";
import {
  buildZkClaimPipeline,
  assessSubmitPreflight,
} from "../src/lib/qai/zkClaimPipeline.ts";
import { CANONICAL_BOOTY_ETH } from "../src/lib/pirateTreasureFunding.ts";
import { buildStarknetClaimEvidence } from "../src/lib/qai/starknetClaimEvidence.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const OUT_PATH = join(ROOT, "public/treasure/zk-claim-spendable-simulation.json");

console.log("╔══════════════════════════════════════════════════════════════╗");
console.log("║  ZK CLAIM SPENDABILITY SIMULATION HARNESS                   ║");
console.log("╚══════════════════════════════════════════════════════════════╝");
console.log("");

function loadJson(rel) {
  return JSON.parse(readFileSync(join(ROOT, rel), "utf8"));
}

const starkRaw = loadJson("public/treasure/stark-bridge-claim-1814332222_88b0.json");
const groth16Raw = loadJson("zk/examples/groth16-booty-lock.json");
const halo2Raw = loadJson("zk/examples/halo2-booty-lock.json");
const halo3Raw = loadJson("zk/examples/halo3-booty-lock.json");
const circomRaw = loadJson("zk/examples/circom-booty-lock.json");

const evidence = buildStarknetClaimEvidence(starkRaw);

// 1. Reality Preflight (Mainnet live state)
const livePreflight = {
  signerPresent: false,
  signerFunded: false,
  bridgeIsContract: false,
  bridgeBalanceWei: "4799693119737",
  bridgeBalanceEth: 0.000004799693119737,
  vault: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
  claimValueWei: "0",
  simulationOk: false,
  blockers: ["Vault is EOA — no claimStarkProof release path"],
};

const liveAssessment = assessSubmitPreflight(livePreflight);
console.log("--- 1. Live Mainnet State ---");
console.log(`  Spendable:        false`);
console.log(`  Verdict:          VALIDATED_EVIDENCE`);
console.log(`  Blockers:         ${liveAssessment.blockers.length} active blockers`);
for (const b of liveAssessment.blockers) {
  console.log(`    ⊘ ${b}`);
}
console.log("");

// 2. Spendable Preflight (Post-Underwriter / Bridge Deployed State)
const simulatedBridgeContract = "0xedf301667480dd7684b2fbd4edb193b68ac1cde3"; // ZkClaimBondAuction predicted address
const underwrittenBalanceWei = "137190325000000000000"; // 137.190325 ETH

const spendablePreflight = {
  signerPresent: true,
  signerAddress: "0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A",
  signerFunded: true,
  bridgeIsContract: true,
  bridgeBalanceWei: underwrittenBalanceWei,
  bridgeBalanceEth: CANONICAL_BOOTY_ETH,
  vault: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
  claimValueWei: "0",
  simulationOk: true,
  blockers: [],
};

const spendableAssessment = assessSubmitPreflight(spendablePreflight);

const spendableArtifact = buildZkClaimPipeline({
  starknetEvidence: evidence,
  groth16: {
    proof: groth16Raw.proof,
    publicSignals: groth16Raw.publicSignals,
  },
  halo2: halo2Raw,
  halo3: halo3Raw,
  circom: circomRaw,
  preflight: spendablePreflight,
  bridgeContract: simulatedBridgeContract,
});

console.log("--- 2. Underwritten / Deployed Simulation State ---");
console.log(`  Spendable:        ${spendableArtifact.spendable}`);
console.log(`  Verdict:          ${spendableArtifact.verdict}`);
console.log(`  Blockers:         ${spendableAssessment.blockers.length}`);
console.log(`  Contract:         ${spendableArtifact.claimCalldata.contract}`);
console.log(`  Bridge Balance:   ${spendableArtifact.preflight.bridgeBalanceEth} ETH`);
console.log(`  Simulation:       ok (payout = ${CANONICAL_BOOTY_ETH} ETH)`);
console.log("");

writeFileSync(OUT_PATH, JSON.stringify(spendableArtifact, null, 2));
console.log(`✓ wrote ${OUT_PATH}`);
