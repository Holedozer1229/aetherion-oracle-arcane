#!/usr/bin/env node
/**
 * PoX Nakamoto finality + FoldLedger consensus mapping — unified lab artifact.
 *
 *   npm run pox:fold-consensus
 *   MESSAGE=custom npm run pox:fold-consensus
 */
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildPoxNakamotoFinalityArtifact,
  poxNakamotoFinalityTraceLines,
  POX_NAKAMOTO_FINALITY_ARTIFACT_PATH,
} from "../src/lib/qai/poxNakamotoFinality.ts";
import {
  buildFoldLedgerConsensusMap,
  foldLedgerConsensusTraceLines,
} from "../src/lib/qai/foldLedgerConsensusMap.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", POX_NAKAMOTO_FINALITY_ARTIFACT_PATH.replace(/^\//, ""));
const message = process.env.MESSAGE ?? "pox-fold-consensus-demo";

function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  POX NAKAMOTO FINALITY + FOLD-LEDGER CONSENSUS MAP              ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log("Honesty: BTC-inherited finality comparison + structural fold-ledger analogy.");
  console.log("         NOT a Stacks node. NOT marketing-grade absolute finality.");
  console.log("");

  for (const line of poxNakamotoFinalityTraceLines()) console.log(line);
  console.log("");
  for (const line of foldLedgerConsensusTraceLines(message)) console.log(line);

  const artifact = {
    generatedAt: new Date().toISOString(),
    message,
    poxNakamotoFinality: buildPoxNakamotoFinalityArtifact(),
    foldLedgerConsensusMap: buildFoldLedgerConsensusMap(message, "bitcoin-isomorph"),
  };

  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
  console.log("");
  console.log(`Evidence JSON → ${OUT}`);
  console.log(`PoX verdict · ${artifact.poxNakamotoFinality.verdict}`);
  console.log(`Fold map verdict · ${artifact.foldLedgerConsensusMap.verdict}`);
  console.log(`Mapping steps · ${artifact.foldLedgerConsensusMap.mappings.length}`);
}

main();
