/**
 * Retrocausal block-fire — tip N seeds coinbase of block N+1.
 *
 * On every tip, fire immediately so the Tetra-PoW coinbase is ready as
 * transaction #0 of the *next* block. The seed is the tip that just closed
 * (past → next), which is the honest meaning of "retrocausal" here: the past
 * tip determines the next coinbase; nothing rewrites history.
 *
 * Bitcoin honesty: only the miner who finds a block can place its coinbase.
 * This rail owns Tetra-PoW's next-block coinbase. It does not inject into
 * Bitcoin mainnet as first-tx-of-next-block.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import {
  buildCoinbaseReward,
  createDualKey,
  type CoinbaseTx,
  type DualKey,
} from "./caduceusChain";
import { BITCOIN_GENESIS_TXID } from "./skyntBitcoinWitness";

export const MEMPOOL_TIP_API = "https://mempool.space/api/blocks/tip/height";
export const MEMPOOL_TIP_HASH_API = "https://mempool.space/api/blocks/tip/hash";

export const RETROCAUSAL_HONESTY =
  "Retrocausal = tip N seeds coinbase of height N+1. Past tip determines next first-tx; history is not rewritten. On Tetra-PoW the coinbase is yours to assemble. On Bitcoin mainnet only the winning miner places coinbase — this rail does not inject into BTC as first-of-next-block.";

export type BlockTip = {
  height: number;
  hash: string;
  source: "live" | "simulated" | "genesis";
};

export type NextBlockFire = {
  kind: "retrocausal-next-block-fire";
  tip: BlockTip;
  nextHeight: number;
  dualKey: DualKey;
  coinbase: CoinbaseTx;
  /** sha256(tip.hash) — retrocausal seed from the closed tip into the next coinbase. */
  retrocausalSeed: string;
  position: "first-tx-of-next-block";
  firedAtMs: number;
  honesty: {
    tetraOwnsNextCoinbase: true;
    cannotInjectBtcCoinbase: true;
    note: typeof RETROCAUSAL_HONESTY;
  };
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Tip of the closed block seeds the next height's coinbase (rapid-fire ready). */
export function fireNextBlockCoinbase(
  tip: BlockTip,
  dualKey: DualKey = createDualKey(),
  nowMs = Date.now(),
): NextBlockFire {
  const nextHeight = tip.height + 1;
  const retrocausalSeed = toHex(sha256(new TextEncoder().encode(tip.hash.toLowerCase())));
  const coinbase = buildCoinbaseReward({
    dualKey,
    height: nextHeight,
    message: `retro|h${tip.height}|${retrocausalSeed.slice(0, 16)}`,
  });
  return {
    kind: "retrocausal-next-block-fire",
    tip,
    nextHeight,
    dualKey,
    coinbase,
    retrocausalSeed,
    position: "first-tx-of-next-block",
    firedAtMs: nowMs,
    honesty: {
      tetraOwnsNextCoinbase: true,
      cannotInjectBtcCoinbase: true,
      note: RETROCAUSAL_HONESTY,
    },
  };
}

/**
 * Rapid-fire: for each tip in sequence, immediately prepare first-tx of next.
 * Simulates end-of-every-block cadence without waiting on wall clock.
 */
export function rapidFireNextBlocks(
  tips: BlockTip[],
  dualKey: DualKey = createDualKey(),
): NextBlockFire[] {
  return tips.map((tip, i) =>
    fireNextBlockCoinbase(tip, dualKey, Date.now() + i),
  );
}

/** Live Bitcoin tip probe (CORS-open). Fail-closed → null. Does not broadcast. */
export async function fetchLiveBitcoinTip(): Promise<BlockTip | null> {
  try {
    const [hRes, hashRes] = await Promise.all([
      fetch(MEMPOOL_TIP_API),
      fetch(MEMPOOL_TIP_HASH_API),
    ]);
    if (!hRes.ok || !hashRes.ok) return null;
    const height = Number(await hRes.text());
    const hash = (await hashRes.text()).trim();
    if (!Number.isFinite(height) || !/^[0-9a-fA-F]{64}$/.test(hash)) return null;
    return { height, hash: hash.toLowerCase(), source: "live" };
  } catch {
    return null;
  }
}

/** Genesis tip — retrocausal seed from Satoshi's first block when offline. */
export function genesisTip(): BlockTip {
  return {
    height: 0,
    hash: BITCOIN_GENESIS_TXID,
    source: "genesis",
  };
}

/** Fire once from live tip if reachable, else genesis tip. Always dry-run coinbase. */
export async function fireFromLiveOrGenesis(
  dualKey: DualKey = createDualKey(),
): Promise<NextBlockFire> {
  const tip = (await fetchLiveBitcoinTip()) ?? genesisTip();
  return fireNextBlockCoinbase(tip, dualKey);
}
