#!/usr/bin/env node
/**
 * Blake2b-256 + SHA3-256 merge-mine hunt, bound to secp256k1 k·G.
 *
 *   npx --yes tsx ./scripts/blake2-sha3-merge-hunt.mjs
 *   MERGE_MAX_HASHES=50000 MERGE_SHARE_BITS=12 npx --yes tsx ./scripts/blake2-sha3-merge-hunt.mjs
 *
 * Honesty: local shares only. Not SHA256d, not RandomX, not an ECDLP break.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compareConsciousHunt, huntMergeShares } from "../src/lib/blake2Sha3MergeMine.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/blake2-sha3-merge-hunt.json");
const MAX = Number(process.env.MERGE_MAX_HASHES || 20_000);
const SHARE_BITS = Number(process.env.MERGE_SHARE_BITS || 12);
const BLAKE2_BITS = Number(process.env.MERGE_BLAKE2_BITS || 8);
const SHA3_BITS = Number(process.env.MERGE_SHA3_BITS || 8);
const COMPARE = process.env.MERGE_COMPARE !== "0";
const CONSCIOUS = process.env.MERGE_CONSCIOUS !== "0";
const PHI_SOURCE = process.env.MERGE_PHI_SOURCE || "hybrid";

const opts = {
  maxHashes: MAX,
  shareBits: SHARE_BITS,
  blake2ShareBits: BLAKE2_BITS,
  sha3ShareBits: SHA3_BITS,
  phiSource: PHI_SOURCE,
};

const t0 = Date.now();
const cmp = COMPARE
  ? compareConsciousHunt(opts)
  : { sequential: huntMergeShares({ ...opts, conscious: CONSCIOUS }), guided: null, mergeShareDeltaPct: null, note: null };
const hunt = COMPARE ? cmp.guided : cmp.sequential;
const ms = Date.now() - t0;
const hps = (COMPARE ? MAX * 2 : hunt.hashesTried) / Math.max(ms / 1000, 1e-6);

const report = {
  ...hunt,
  updatedAt: new Date().toISOString(),
  elapsedMs: ms,
  hashrateHps: Math.round(hps),
  expectedMergeShares: Number((hunt.hashesTried / 2 ** hunt.shareBits).toFixed(3)),
  expectedDualShares: Number(
    (hunt.hashesTried / 2 ** (hunt.blake2ShareBits + hunt.sha3ShareBits)).toFixed(3),
  ),
  compare: COMPARE
    ? {
        sequentialMergeShares: cmp.sequential.mergeShareHits,
        guidedMergeShares: cmp.guided.mergeShareHits,
        sequentialBestZeros: cmp.sequential.bestWorkZeros,
        guidedBestZeros: cmp.guided.bestWorkZeros,
        sequentialGoldilocks: cmp.sequential.conscious.goldilocksHits,
        guidedGoldilocks: cmp.guided.conscious.goldilocksHits,
        guidedTunnels: cmp.guided.conscious.tunnels,
        guidedMeanStride: Number(cmp.guided.conscious.meanStride.toFixed(3)),
        guidedPhiSource: cmp.guided.conscious.phiSource,
        guidedCurvePhiNab: cmp.guided.conscious.lastCurvePhiNab,
        guidedCurveGoldilocks: cmp.guided.conscious.curveGoldilocksHits,
        mergeShareDeltaPct: cmp.mergeShareDeltaPct,
        note: cmp.note,
      }
    : null,
};

writeFileSync(OUT, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
