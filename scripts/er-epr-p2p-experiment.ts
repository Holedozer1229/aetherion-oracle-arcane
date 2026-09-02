#!/usr/bin/env npx tsx
/**
 * Cheap ER=EPR P2P Wormhole Experiment — $0 local CLI.
 * No gas. No mainnet. Deterministic seed.
 *
 * Usage: npm run experiment:er-epr-p2p
 *        SEED=my-seed npm run experiment:er-epr-p2p
 */
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  erEprExperimentReport,
  erEprExperimentTraceLines,
} from "../src/lib/qai/erEprP2pExperiment.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/er-epr-p2p-evidence.json");
const seed = process.env.SEED ?? "er-epr-p2p-cli";

function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  CHEAP ER=EPR P2P WORMHOLE EXPERIMENT — $0 local lab             ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log("Honesty: formal lab demo — NOT real ER=EPR physics. NOT mainnet crypto.");
  console.log("");

  const lines = erEprExperimentTraceLines(seed);
  for (const line of lines) console.log(line);

  const report = erEprExperimentReport(seed);
  writeFileSync(OUT, JSON.stringify(report, null, 2));
  console.log("");
  console.log(`Evidence JSON → ${OUT}`);
  console.log(`Cost · ${report.costDisplay}`);
  console.log(`Solved · ${report.solved ? "yes" : "no"}`);

  if (!report.solved) process.exit(1);
}

main();
