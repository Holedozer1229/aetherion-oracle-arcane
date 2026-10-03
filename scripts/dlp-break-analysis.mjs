#!/usr/bin/env -S npx --yes tsx
/**
 * DLP break honesty artifact — fold ledger vs secp256k1 discrete log separation.
 *
 *   npm run dlp:break-analysis
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDlpBreakAnalysis,
  dlpBreakTraceLines,
  DLP_BREAK_HEADLINE,
} from "../src/lib/sacredGeometry/dlpBreakAnalysis.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/dlp-break-analysis.json");

function main() {
  const analysis = buildDlpBreakAnalysis();
  const trace = dlpBreakTraceLines();

  const artifact = {
    ...analysis,
    trace,
    summary: {
      foldRoundTrip: analysis.foldDemo.verified ? "VERIFIED" : "FAILED",
      pubkeyOnlyDlp: analysis.dlpAttempt.status,
      headline: DLP_BREAK_HEADLINE,
      honesty:
        "FoldLedger reversibility is real with auxiliary ledger data. secp256k1 discrete log from pubkey alone remains infeasible.",
    },
  };

  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);

  console.log("╔══════════════════════════════════════════════════════════════════════════════╗");
  console.log("║  DLP BREAK HONESTY — fold-loss vs secp256k1 discrete log                   ║");
  console.log("╚══════════════════════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(DLP_BREAK_HEADLINE);
  console.log("");
  console.log(`Fold demo · "${analysis.foldDemo.message}" → verified=${analysis.foldDemo.verified}`);
  console.log(`Pubkey-only DLP · status=${analysis.dlpAttempt.status} · secret=${analysis.dlpAttempt.secretKeyRecovered}`);
  console.log("");
  for (const line of trace.slice(0, 20)) console.log(line);
  console.log("  …");
  console.log("");
  console.log(`Artifact: ${OUT}`);

  if (!analysis.foldDemo.verified || analysis.dlpAttempt.secretKeyRecovered != null) {
    process.exit(1);
  }
}

main();
