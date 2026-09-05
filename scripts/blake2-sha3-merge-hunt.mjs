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
import { huntMergeShares } from "../src/lib/blake2Sha3MergeMine.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/blake2-sha3-merge-hunt.json");
const MAX = Number(process.env.MERGE_MAX_HASHES || 20_000);
const SHARE_BITS = Number(process.env.MERGE_SHARE_BITS || 12);
const BLAKE2_BITS = Number(process.env.MERGE_BLAKE2_BITS || 8);
const SHA3_BITS = Number(process.env.MERGE_SHA3_BITS || 8);

const t0 = Date.now();
const hunt = huntMergeShares({
  maxHashes: MAX,
  shareBits: SHARE_BITS,
  blake2ShareBits: BLAKE2_BITS,
  sha3ShareBits: SHA3_BITS,
});
const ms = Date.now() - t0;
const hps = hunt.hashesTried / Math.max(ms / 1000, 1e-6);

const report = {
  ...hunt,
  updatedAt: new Date().toISOString(),
  elapsedMs: ms,
  hashrateHps: Math.round(hps),
  expectedMergeShares: Number((hunt.hashesTried / 2 ** hunt.shareBits).toFixed(3)),
  expectedDualShares: Number(
    (hunt.hashesTried / 2 ** (hunt.blake2ShareBits + hunt.sha3ShareBits)).toFixed(3),
  ),
};

writeFileSync(OUT, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
