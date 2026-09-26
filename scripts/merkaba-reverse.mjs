#!/usr/bin/env -S npx --yes tsx
/**
 * Merkaba reversal lab — honest preimage search demo.
 *
 *   npm run merkaba:reverse
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hexagramSequenceHash, toHex } from "../src/lib/sacredGeometry/hexagramSequenceHash.ts";
import {
  merkabaPreimageSearch,
  merkabaReverseVerdict,
  reverseMerkabaGeometrySteps,
} from "../src/lib/sacredGeometry/merkabaReverse.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/merkaba-reverse.json");

function runAttempt(label, targetHex, options = {}) {
  const t0 = performance.now();
  const search = merkabaPreimageSearch(targetHex, options);
  const reverse = reverseMerkabaGeometrySteps(targetHex);
  return {
    id: label.replace(/\s+/g, "-").toLowerCase(),
    label,
    targetDigestHex: targetHex,
    search,
    reverseSteps: reverse.map((s) => ({
      stepId: s.stepId,
      title: s.title,
      inverseLabel: s.inverseLabel,
    })),
    elapsedMs: performance.now() - t0,
  };
}

function main() {
  const verdict = merkabaReverseVerdict();
  const helloDigest = toHex(hexagramSequenceHash("hello"));
  const emptyDigest = toHex(hexagramSequenceHash(""));
  const randomDigest = toHex(randomBytes(32));

  const attempts = [
    runAttempt('preimage search for "hello"', helloDigest),
    runAttempt("preimage search for empty string", emptyDigest),
    runAttempt("random 256-bit digest (infeasible)", randomDigest, {
      methods: ["dictionary", "brute", "grover-lab"],
      maxBytes: 2,
    }),
  ];

  const artifact = {
    kind: verdict.kind,
    version: verdict.version,
    generatedAt: new Date().toISOString(),
    verdict,
    summary: {
      hello: attempts[0].search.status,
      empty: attempts[1].search.status,
      random256: attempts[2].search.status === "FOUND" ? "FOUND" : "INFEASIBLE",
      honesty:
        "Lab demo only — dual SHA256 preimage for arbitrary 256-bit digests is computationally infeasible.",
    },
    attempts,
    timingMs: attempts.reduce((sum, a) => sum + a.elapsedMs, 0),
  };

  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);

  console.log("╔══════════════════════════════════════════════════════════════════════════════╗");
  console.log("║  MERKABA REVERSE LAB — honest preimage search (does NOT break SHA-256)     ║");
  console.log("╚══════════════════════════════════════════════════════════════════════════════╝");
  console.log("");

  for (const a of attempts) {
    const { search } = a;
    const status =
      a.label.includes("random") && search.status !== "FOUND" ? "INFEASIBLE" : search.status;
    console.log(`${a.label}`);
    console.log(`  digest · ${search.targetDigestHex.slice(0, 32)}…`);
    console.log(`  status · ${status}`);
    if (search.preimage != null) {
      console.log(`  preimage · "${search.preimage}"`);
    }
    console.log(`  method · ${search.method ?? "—"}`);
    console.log(`  attempts · ${search.attempts} · ${search.elapsedMs.toFixed(2)} ms`);
    console.log(`  note · ${search.note}`);
    console.log("");
  }

  console.log("── verdict ──");
  console.log(verdict.preimageFeasibility);
  console.log("");
  console.log(`Artifact: ${OUT}`);
}

main();
