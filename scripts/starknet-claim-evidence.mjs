#!/usr/bin/env node
/**
 * Build starknet-claim-evidence.json from stark-bridge artifact — EVIDENCE_ONLY dry-run.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildStarknetClaimEvidence, STARKNET_CLAIM_EVIDENCE_PATH } from "../src/lib/qai/starknetClaimEvidence.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const STARK_PATH = join(ROOT, "public/treasure/stark-bridge-claim-1814332222_88b0.json");
const OUT = join(ROOT, "public/treasure/starknet-claim-evidence.json");

const stark = JSON.parse(readFileSync(STARK_PATH, "utf8"));
const evidence = buildStarknetClaimEvidence(stark);
writeFileSync(OUT, JSON.stringify(evidence, null, 2));
console.log(`✓ ${STARKNET_CLAIM_EVIDENCE_PATH} (${evidence.verdict})`);
console.log(evidence.honesty);
