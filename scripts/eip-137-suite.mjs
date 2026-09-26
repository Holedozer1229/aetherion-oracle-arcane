#!/usr/bin/env node
/**
 * Build EIP-8137 suite manifest (spec content hashes + conformance).
 *
 *   npm run eip:137-suite
 *   npm run eip:137-suite -- --apply
 */
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildEip137Suite } from "../src/lib/eip137Suite.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/eip-137-suite.json");

const suite = buildEip137Suite(ROOT);

console.log("EIP-8137 SUITE");
console.log("═".repeat(60));
console.log(`canonical booty · ${suite.canonicalBootyEth} ETH (proof-ledger)`);
console.log(`stateSig        · ${suite.stateSig.slice(0, 18)}…`);
console.log(`specs           · ${suite.specs.length} documents`);
console.log(`suiteRootHash   · ${suite.suiteRootHash}`);
console.log("");

for (const s of suite.specs) {
  console.log(`  EIP-${s.eip}  ${s.contentHash.slice(0, 14)}…  ${s.path}`);
}

console.log("");
console.log("── conformance ──");
for (const c of suite.conformance) {
  console.log(`  ${c.pass ? "✓" : "✗"} [EIP-${c.eip}] ${c.id}`);
}
console.log("");
console.log(`conformanceOk · ${suite.conformanceOk}`);

if (process.argv.includes("--apply")) {
  writeFileSync(OUT, `${JSON.stringify(suite, null, 2)}\n`);
  console.log(`\nwrote ${OUT}`);
} else {
  console.log("\n(dry-run — pass --apply to write artifact)");
}

if (!suite.conformanceOk) process.exit(1);
