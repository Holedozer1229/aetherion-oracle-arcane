#!/usr/bin/env node
/**
 * Export sample Gasless EXCAL HTLC Draft for solver / relayer pickup.
 *
 * Writes public/treasure/gasless-excal-htlc-draft.json
 */

import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createGaslessExcalHtlcDraft,
  generateHtlcSecretCommitment,
  SWAP,
} from "../src/lib/atomicSwap.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const OUT_PATH = join(ROOT, "public", "treasure", "gasless-excal-htlc-draft.json");

console.log("╔══════════════════════════════════════════════════════════════╗");
console.log("║  GASLESS EXCAL HTLC / QHTLC DRAFT EXPORT                     ║");
console.log("╚══════════════════════════════════════════════════════════════╝");
console.log("");

// Generate local random secret commitment
const { secretHex, hashHex } = generateHtlcSecretCommitment();

const draft = createGaslessExcalHtlcDraft({
  amount: "0.05",
  contact: "@taker-pilot",
  btcAddress: SWAP.makerBtc,
  excalAddress: SWAP.makerExcalLock,
  hashHex,
  note: "Gasless EXCAL ↔ BTC pilot test. Solver sponsors gas; secret S kept offline.",
  acknowledged: true,
});

writeFileSync(OUT_PATH, JSON.stringify(draft, null, 2));

console.log(`✓ wrote /treasure/gasless-excal-htlc-draft.json`);
console.log(`  Secret Hash H:    ${hashHex}`);
console.log(`  Swap Amount:      ${draft.btcAmount} BTC ↔ ${draft.excalAmount} EXCAL`);
console.log(`  Sponsor Policy:   ${draft.sponsorPolicy}`);
console.log(`  Status:           ${draft.status}`);
console.log("");
console.log("NOTE: Preimage S is generated offline and NOT stored in the draft payload.");
