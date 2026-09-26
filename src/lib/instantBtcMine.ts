/**
 * Instant BTC block mine — real dual-SHA256 header find at easy difficulty.
 *
 * Uses live mainnet tip shape + overridden easy bits so CPU finds a block in
 * milliseconds. The header is valid PoW for the easy target; mainnet nodes
 * reject it because bits ≠ network difficulty. For real regtest rewards use
 * BTC_NETWORK=regtest + BITCOIN_RPC + BTC_MINE_LIVE=1.
 */

import { merkabaDigest, dualSha256 } from "./sacredGeometry/hexagramSequenceHash";
import {
  attemptBitcoinBlock,
  bitsToTarget,
  fetchMineTemplateMeta,
  type MineAttempt,
} from "./bitcoinBlockMine";
import { createDualKey, type DualKey } from "./caduceusChain";

/** Very easy compact bits — expect find in ~256–4096 hashes. */
export const INSTANT_BTC_BITS = 0x207fffff;

export const INSTANT_BTC_HONESTY =
  "Instant mine runs real Merkaba/dual-SHA256 against an easy bits target on a live-shaped block template. Find is immediate on CPU. Mainnet will NOT accept the block (bits override ≠ network difficulty). Regtest/signet + live submitblock is the path to a network-accepted learning block.";

export type InstantBtcMineResult = {
  kind: "instant-btc-mine";
  version: "1.0.0";
  updatedAt: string;
  elapsedMs: number;
  found: boolean;
  bitsUsed: number;
  bitsHex: string;
  networkBits: number | null;
  mainnetAcceptable: boolean;
  merkabaVerified: boolean;
  merkabaDigestHex: string;
  attempt: Pick<
    MineAttempt,
    "hashesTried" | "height" | "coinbase" | "header" | "blockHex" | "submitted"
  >;
  dualKey: DualKey;
  honesty: { note: typeof INSTANT_BTC_HONESTY };
};

export async function runInstantBtcMine(p?: {
  maxHashes?: number;
  bitsOverride?: number;
  liveSubmit?: boolean;
  rpcUrl?: string;
  payout?: { address: string; scriptPubKey: string };
  dualKey?: DualKey;
}): Promise<InstantBtcMineResult> {
  const bits = p?.bitsOverride ?? INSTANT_BTC_BITS;
  const dualKey = p?.dualKey ?? createDualKey();
  const meta = await fetchMineTemplateMeta();
  const networkBits = meta.bits;
  const started = Date.now();
  const jobMerkaba = merkabaDigest(meta.tip.hash, `instant|h${meta.tip.height + 1}`, {
    mode: "bitcoin-isomorph",
  });

  const raw = await attemptBitcoinBlock({
    dualKey,
    maxHashes: p?.maxHashes ?? 100_000,
    bitsOverride: bits,
    liveSubmit: p?.liveSubmit,
    rpcUrl: p?.rpcUrl,
    payout: p?.payout,
    meta,
    phaseShift: {
      v: Number(process.env.PHASE_SHIFT_V ?? "0"),
      u: Number(process.env.PHASE_SHIFT_U ?? "0"),
      foldDigestHex: jobMerkaba.digestHex,
      merkabaSeal: jobMerkaba.digestHex,
    },
  });

  const elapsedMs = Date.now() - started;
  const headerHash = raw.header?.hash ?? "";
  const merkaba = headerHash
    ? merkabaDigest(headerHash, "instant-btc-mine", { mode: "bitcoin-isomorph" })
    : jobMerkaba;

  let merkabaVerified = false;
  if (raw.header?.raw) {
    const d = dualSha256(raw.header.raw);
    const displayHash = Array.from(d)
      .reverse()
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    merkabaVerified = displayHash === raw.header.hash;
  }

  return {
    kind: "instant-btc-mine",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    elapsedMs,
    found: raw.found,
    bitsUsed: bits,
    bitsHex: `0x${bits.toString(16)}`,
    networkBits,
    mainnetAcceptable: false,
    merkabaVerified,
    merkabaDigestHex: merkaba.digestHex,
    attempt: {
      hashesTried: raw.hashesTried,
      height: raw.height,
      coinbase: raw.coinbase,
      header: raw.header,
      blockHex: raw.blockHex,
      submitted: raw.submitted,
    },
    dualKey,
    honesty: { note: INSTANT_BTC_HONESTY },
  };
}

/** Human summary lines for CLI. */
export function instantBtcMineLines(r: InstantBtcMineResult): string[] {
  const target = bitsToTarget(r.bitsUsed);
  return [
    "INSTANT BTC MINE — Merkaba dual-SHA256 at easy difficulty",
    r.honesty.note,
    "",
    `elapsed · ${r.elapsedMs} ms`,
    `found · ${r.found}`,
    `hashes tried · ${r.attempt.hashesTried.toLocaleString()}`,
    `bits (demo) · ${r.bitsHex}`,
    `target · ${Array.from(target, (b) => b.toString(16).padStart(2, "0")).join("")}`,
    `mainnet acceptable · ${r.mainnetAcceptable} (bits override)`,
    `merkaba verified · ${r.merkabaVerified}`,
    `merkaba digest · ${r.merkabaDigestHex.slice(0, 24)}…`,
    "",
    r.found && r.attempt.header
      ? `header · ${r.attempt.header.hash}`
      : "no header — increase maxHashes or lower difficulty",
    r.found
      ? `miner · ${r.attempt.coinbase.minerAddress}`
      : "",
    r.found
      ? `subsidy · ${Number(r.attempt.coinbase.valueSats) / 1e8} BTC (template only unless regtest accepts)`
      : "",
  ].filter(Boolean);
}
