#!/usr/bin/env node
/**
 * StarkNet claim evidence — EVIDENCE_ONLY cross-ref for 137 ETH SKYNT bundle.
 * Default dry-run — writes public/treasure/starknet-claim-evidence.json
 *
 *   npm run starknet:claim-evidence
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildStarknetClaimEvidence,
  STARKNET_CLAIM_EVIDENCE_PATH,
  starknetEvidenceTraceLines,
} from "../src/lib/qai/starknetClaimEvidence.ts";
import { assertSpeculativeRealPreflight } from "./lib/speculative-real-preflight.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/starknet-claim-evidence.json");
const STARK = join(ROOT, "public/treasure/stark-bridge-claim-1814332222_88b0.json");

function loadJson(path) {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  STARKNET CLAIM EVIDENCE — SKYNT public-input bind             ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log("137 ETH = proof-ledger only — EVIDENCE_ONLY, not spendable.");
  console.log("");

  assertSpeculativeRealPreflight({ minimumPhase: "0", label: "starknet:claim-evidence" });

  const stark = loadJson(STARK);
  const evidence = buildStarknetClaimEvidence(stark);
  writeFileSync(OUT, `${JSON.stringify(evidence, null, 2)}\n`);

  console.log(`✓ wrote ${STARKNET_CLAIM_EVIDENCE_PATH} (${evidence.verdict})`);
  console.log(`  binding: ${evidence.publicInputBinding.slice(0, 22)}…`);
  console.log("");
  for (const line of starknetEvidenceTraceLines(evidence)) {
    console.log(line);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
