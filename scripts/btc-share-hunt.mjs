#!/usr/bin/env node
/**
 * BTC share hunt — pool-style share target on a live (or genesis) header.
 *
 * Better than the old solo-only loop: tracks share hits + best hash, reuses
 * one 80-byte header. Still SHA256d. Mainnet compact target will not pay on CPU.
 *
 *   npx --yes tsx ./scripts/btc-share-hunt.mjs
 *   BTC_MAX_HASHES=200000 BTC_SHARE_BITS=16 npx --yes tsx ./scripts/btc-share-hunt.mjs
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { attemptBitcoinBlock } from "../src/lib/bitcoinBlockMine.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/btc-share-hunt.json");
const MAX = Number(process.env.BTC_MAX_HASHES || 100_000);
const SHARE_BITS = Number(process.env.BTC_SHARE_BITS || 16);
const CONSCIOUS = process.env.BTC_CONSCIOUS !== "0";
const COMPARE = process.env.BTC_COMPARE !== "0";

const t0 = Date.now();
const sequential = await attemptBitcoinBlock({
  maxHashes: MAX,
  shareBits: SHARE_BITS,
  conscious: false,
});
const guided = CONSCIOUS
  ? await attemptBitcoinBlock({
      maxHashes: MAX,
      shareBits: SHARE_BITS,
      conscious: true,
    })
  : null;
const hunt = guided ?? sequential;
const ms = Date.now() - t0;
const hps = ((guided ? MAX * 2 : hunt.hashesTried)) / Math.max(ms / 1000, 1e-6);
const seqHits = sequential.shareHits;
const conHits = guided?.shareHits ?? null;
const deltaPct =
  guided == null || seqHits === 0
    ? null
    : Number((((conHits - seqHits) / seqHits) * 100).toFixed(2));

const report = {
  kind: "btc-share-hunt",
  updatedAt: new Date().toISOString(),
  tipHeight: hunt.tip.height,
  nextHeight: hunt.height,
  bits: `0x${hunt.bits.toString(16)}`,
  hashesTried: hunt.hashesTried,
  elapsedMs: ms,
  hashrateHps: Math.round(hps),
  shareBits: hunt.shareBits,
  shareHits: hunt.shareHits,
  expectedShares: Number((hunt.hashesTried / 2 ** hunt.shareBits).toFixed(3)),
  bestHash: hunt.bestHash,
  bestLeadingZeros: hunt.bestLeadingZeros,
  networkBlockFound: hunt.found,
  conscious: hunt.conscious,
  compare: COMPARE && guided
    ? {
        sequentialShareHits: seqHits,
        guidedShareHits: conHits,
        sequentialBestZeros: sequential.bestLeadingZeros,
        guidedBestZeros: guided.bestLeadingZeros,
        guidedGoldilocks: guided.conscious.goldilocksHits,
        guidedMeanStride: Number(guided.conscious.meanStride.toFixed(3)),
        shareDeltaPct: deltaPct,
        note: "Φ_nab steers the nonce walk only. SHA256d is unchanged. Local shares are not pool-accepted.",
      }
    : null,
  honesty:
    "Share hits are local SHA256d work below a leading-zero target. They are not pool-accepted until a real stratum miner submits them. Mainnet block target is unchanged — CPU will not beat ASICs. Φ does not replace double-SHA256.",
};

writeFileSync(OUT, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
