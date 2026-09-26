#!/usr/bin/env -S npx --yes tsx
/**
 * Merkaba geometric unfold demo — fold + ledger → unfold round-trip proof.
 *
 *   npm run merkaba:unfold
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { merkabaFold, merkabaRoundTripBatch, merkabaUnfold, merkabaUnfoldTraceLines } from "../src/lib/sacredGeometry/merkabaUnfold.ts";
import { toHex } from "../src/lib/sacredGeometry/hexagramSequenceHash.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/merkaba-unfold-demo.json");

function main() {
  const geometryBatch = merkabaRoundTripBatch(120, "geometry");
  const bitcoinBatch = merkabaRoundTripBatch(110, "bitcoin-isomorph");
  const roundTripVerified =
    geometryBatch.failed.length === 0 &&
    bitcoinBatch.failed.length === 0 &&
    geometryBatch.passed === 120 &&
    bitcoinBatch.passed === 110;

  const helloFold = merkabaFold("hello", { mode: "geometry" });
  const helloUnfold = merkabaUnfold(helloFold.digestHex, helloFold.ledger);

  const artifact = {
    kind: "merkaba-unfold-demo",
    version: "1.0.0",
    generatedAt: new Date().toISOString(),
    roundTripVerified,
    narrative:
      "You cannot lose information in a fold — only rearrange it. The ledger IS the unfolded memory.",
    reversibilityModes: {
      ledger: "100% — merkabaFold(message) + merkabaUnfold(digest, ledger) recovers exact message",
      geometryOnly:
        "Digest-only — reverse invertible XOR/permutation on 512-bit workspace; SHA-256 boundaries need ledger",
    },
    roundTrips: {
      geometry: geometryBatch,
      bitcoinIsomorph: bitcoinBatch,
    },
    demo: {
      message: "hello",
      digestHex: helloFold.digestHex,
      recovered: helloUnfold.messageText,
      verified: helloUnfold.verified,
      ledgerSteps: helloFold.ledger.steps.length,
    },
    trace: merkabaUnfoldTraceLines("hello"),
  };

  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);

  console.log("╔══════════════════════════════════════════════════════════════════════════════╗");
  console.log("║  MERKABA UNFOLD — geometric reverse pipeline (ledger = unfolded memory)    ║");
  console.log("╚══════════════════════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Geometry round-trips · ${geometryBatch.passed}/${geometryBatch.total} ✓`);
  console.log(`Bitcoin-isomorph round-trips · ${bitcoinBatch.passed}/${bitcoinBatch.total} ✓`);
  console.log(`roundTripVerified · ${roundTripVerified}`);
  console.log("");
  console.log(`Demo: fold("hello") → ${helloFold.digestHex.slice(0, 32)}…`);
  console.log(`      unfold → "${helloUnfold.messageText}" verified=${helloUnfold.verified}`);
  console.log("");
  console.log(`Artifact: ${OUT}`);

  if (!roundTripVerified) process.exit(1);
}

main();
