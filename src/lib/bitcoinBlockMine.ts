/**
 * Bitcoin block mine attempt — real header PoW toward a coinbase reward.
 *
 * Builds a mainnet-shaped block template: BIP34 coinbase paying the dual-secp
 * P2PKH address, merkle root, header, then CPU double-SHA256 nonce search.
 * If a valid header is found, prepares Bitcoin Core `submitblock` JSON-RPC.
 *
 * Honesty:
 *   - Mainnet difficulty makes a CPU find effectively impossible. This still
 *     *tries* — real hashes, real target compare, real submit payload.
 *   - Dry-run submit by default. Live needs an explicit flag + bitcoind RPC.
 *   - Does not sweep genesis. Does not claim a reward was earned without a find.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { createDualKey, type DualKey } from "./caduceusChain";
import { fetchLiveBitcoinTip, genesisTip, type BlockTip } from "./retrocausalBlockFire";
import { SATOSHI_TIMES } from "./tetraPow";
import { BITCOIN_GENESIS_TXID } from "./skyntBitcoinWitness";
import {
  computePhaseShiftNonceRelation,
  phaseShiftNonceSequence,
  type PhaseShiftNonceRelation,
} from "./mining/phaseShiftNonceRelation";

/** Genesis compact bits — used only as offline fallback, not mainnet tip. */
export const GENESIS_BITS = 0x1d00ffff;
/** Post–2024-halving subsidy (sats). Fees omitted in empty-tx template. */
export const CURRENT_SUBSIDY_SATS = 312_500_000n;

export const MINE_HONESTY =
  "This runs real double-SHA256 against a real compact target and builds a real submitblock payload. Mainnet CPU mining has effectively zero chance of a find; a 'tried' result with found=false is the expected outcome. Dry-run submit by default. No genesis sweep. No reward claimed without a valid header.";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array {
  const h = hex.replace(/^0x/i, "").toLowerCase();
  if (h.length % 2 !== 0) throw new Error("odd hex");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const n = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function u8(n: number): Uint8Array {
  return Uint8Array.of(n & 0xff);
}

function u32le(n: number): Uint8Array {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n >>> 0, true);
  return b;
}

function u64le(n: bigint): Uint8Array {
  const b = new Uint8Array(8);
  const v = new DataView(b.buffer);
  v.setUint32(0, Number(n & 0xffffffffn), true);
  v.setUint32(4, Number((n >> 32n) & 0xffffffffn), true);
  return b;
}

function reverse(bytes: Uint8Array): Uint8Array {
  return Uint8Array.from(bytes).reverse();
}

function doubleSha(bytes: Uint8Array): Uint8Array {
  return sha256(sha256(bytes));
}

function pushData(data: Uint8Array): Uint8Array {
  if (data.length < 0x4c) return concat(u8(data.length), data);
  if (data.length <= 0xff) return concat(u8(0x4c), u8(data.length), data);
  throw new Error("push too large");
}

/** Compact bits → 32-byte big-endian target. */
export function bitsToTarget(bits: number): Uint8Array {
  const exp = bits >>> 24;
  const mant = bits & 0x007fffff;
  const target = new Uint8Array(32);
  if (exp <= 3) {
    const shifted = mant >> (8 * (3 - exp));
    target[29] = (shifted >> 16) & 0xff;
    target[30] = (shifted >> 8) & 0xff;
    target[31] = shifted & 0xff;
  } else {
    const i = 32 - exp;
    if (i >= 0 && i + 2 < 32) {
      target[i] = (mant >> 16) & 0xff;
      target[i + 1] = (mant >> 8) & 0xff;
      target[i + 2] = mant & 0xff;
    }
  }
  return target;
}

export function hashMeetsTarget(hashBe: Uint8Array, target: Uint8Array): boolean {
  for (let i = 0; i < 32; i++) {
    if (hashBe[i]! < target[i]!) return true;
    if (hashBe[i]! > target[i]!) return false;
  }
  return true;
}

export type BtcCoinbase = {
  raw: Uint8Array;
  txid: string;
  minerAddress: string;
  scriptPubKey: string;
  valueSats: bigint;
};

/** BIP34 height-prefixed coinbase paying miner P2PKH. Binary-correct for mainnet shape. */
export function buildBtcCoinbase(p: {
  dualKey: DualKey;
  height: number;
  valueSats?: bigint;
  message?: string;
  /** Optional payout override (e.g. BTC_PAYOUT_ADDRESS env — never commit). */
  payout?: { address: string; scriptPubKey: string };
}): BtcCoinbase {
  const height = p.height;
  // BIP34: serialized height as little-endian bytes (minimal length).
  let h = height;
  const heightBytes: number[] = [];
  do {
    heightBytes.push(h & 0xff);
    h >>= 8;
  } while (h > 0);
  const heightPush = pushData(Uint8Array.from(heightBytes));
  const tag = new TextEncoder().encode(
    p.message ?? `Aetherion|${p.dualKey.commitment.slice(0, 16)}|${SATOSHI_TIMES.slice(0, 24)}`,
  );
  const scriptSig = concat(heightPush, pushData(tag));
  const scriptPubKey = fromHex(p.payout?.scriptPubKey ?? p.dualKey.primary.btcScriptPubKey);
  const value = p.valueSats ?? CURRENT_SUBSIDY_SATS;

  const raw = concat(
    u32le(1), // version
    u8(1), // vin count
    new Uint8Array(32), // null prevout
    u32le(0xffffffff),
    u8(scriptSig.length),
    scriptSig,
    u32le(0xffffffff),
    u8(1), // vout count
    u64le(value),
    u8(scriptPubKey.length),
    scriptPubKey,
    u32le(0), // locktime
  );
  const txid = toHex(reverse(doubleSha(raw)));
  return {
    raw,
    txid,
    minerAddress: p.payout?.address ?? p.dualKey.primary.btcAddress,
    scriptPubKey: p.payout?.scriptPubKey ?? p.dualKey.primary.btcScriptPubKey,
    valueSats: value,
  };
}

export type BlockHeader = {
  version: number;
  prevHash: string;
  merkleRoot: string;
  time: number;
  bits: number;
  nonce: number;
  raw: Uint8Array;
  hash: string;
};

export function buildHeader(p: {
  version?: number;
  prevHash: string;
  merkleRoot: string;
  time: number;
  bits: number;
  nonce: number;
}): BlockHeader {
  const raw = concat(
    u32le(p.version ?? 0x20000000),
    reverse(fromHex(p.prevHash)),
    reverse(fromHex(p.merkleRoot)),
    u32le(p.time),
    u32le(p.bits),
    u32le(p.nonce),
  );
  const hash = toHex(reverse(doubleSha(raw)));
  return { ...p, version: p.version ?? 0x20000000, raw, hash };
}

export type MineAttempt = {
  kind: "bitcoin-block-mine-attempt";
  tip: BlockTip;
  height: number;
  bits: number;
  targetHex: string;
  dualKey: DualKey;
  coinbase: BtcCoinbase;
  merkleRoot: string;
  hashesTried: number;
  /** Lowest header hash seen this batch (big-endian compare vs target). */
  bestHash?: string;
  found: boolean;
  header?: BlockHeader;
  blockHex?: string;
  submitPayload?: {
    jsonrpc: "2.0";
    id: number;
    method: "submitblock";
    params: [string];
  };
  submitted: false | { live: boolean; ok?: boolean; error?: string };
  honesty: {
    triedForReal: true;
    mainnetCpuOddsNearZero: true;
    rewardOnlyIfFoundAndAccepted: true;
    note: typeof MINE_HONESTY;
  };
};

export type TipBlockMeta = {
  tip: BlockTip;
  bits: number;
  prevHash: string;
};

/** Live tip + compact bits from mempool.space. Fail-closed → genesis bits. */
export async function fetchMineTemplateMeta(): Promise<TipBlockMeta> {
  const tip = (await fetchLiveBitcoinTip()) ?? genesisTip();
  if (tip.source === "genesis") {
    return { tip, bits: GENESIS_BITS, prevHash: BITCOIN_GENESIS_TXID };
  }
  try {
    const res = await fetch(`https://mempool.space/api/block/${tip.hash}`);
    if (!res.ok) return { tip, bits: GENESIS_BITS, prevHash: tip.hash };
    const j = (await res.json()) as { bits?: number; previousblockhash?: string; height?: number };
    const bits = typeof j.bits === "number" ? j.bits : GENESIS_BITS;
    return {
      tip: { height: j.height ?? tip.height, hash: tip.hash, source: tip.source },
      bits,
      prevHash: tip.hash,
    };
  } catch {
    return { tip, bits: GENESIS_BITS, prevHash: tip.hash };
  }
}

/**
 * Attempt to mine the next Bitcoin block paying dual-secp P2PKH.
 * @param maxHashes CPU hashes to try this call (default 50_000 — a real try, not a pretend win).
 * @param bitsOverride if set (e.g. GENESIS_BITS), use that target — for tests / regtest-shaped demos.
 */
export async function attemptBitcoinBlock(p?: {
  maxHashes?: number;
  bitsOverride?: number;
  dualKey?: DualKey;
  payout?: { address: string; scriptPubKey: string };
  liveSubmit?: boolean;
  rpcUrl?: string;
  now?: number;
  meta?: TipBlockMeta;
  /** Unity phase axes for phase-shift nonce orbit (v, u). */
  phaseShift?: { v?: number; u?: number; foldDigestHex?: string; merkabaSeal?: string };
}): Promise<MineAttempt> {
  const meta = p?.meta ?? (await fetchMineTemplateMeta());
  const attempt = mineWithMeta(meta, p);
  if (attempt.found && attempt.submitPayload && p?.liveSubmit && p.rpcUrl) {
    try {
      const res = await fetch(p.rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(attempt.submitPayload),
      });
      const json = (await res.json()) as { result?: unknown; error?: { message?: string } };
      attempt.submitted = {
        live: true,
        ok: !json.error && (json.result === null || json.result === undefined),
        error: json.error?.message,
      };
    } catch (e) {
      attempt.submitted = {
        live: true,
        ok: false,
        error: e instanceof Error ? e.message : "submit failed",
      };
    }
  }
  return attempt;
}

/** Sync mine when tip meta is already known (Caduceus agent path). */
export function attemptBitcoinBlockSync(p: {
  meta: TipBlockMeta;
  maxHashes?: number;
  bitsOverride?: number;
  dualKey?: DualKey;
  payout?: { address: string; scriptPubKey: string };
  now?: number;
  phaseShift?: { v?: number; u?: number; foldDigestHex?: string; merkabaSeal?: string };
}): MineAttempt {
  return mineWithMeta(p.meta, p);
}

function mineWithMeta(
  meta: TipBlockMeta,
  p?: {
    maxHashes?: number;
    bitsOverride?: number;
    dualKey?: DualKey;
    payout?: { address: string; scriptPubKey: string };
    liveSubmit?: boolean;
    rpcUrl?: string;
    now?: number;
    phaseShift?: { v?: number; u?: number; foldDigestHex?: string; merkabaSeal?: string };
  },
): MineAttempt {
  const dualKey = p?.dualKey ?? createDualKey();
  const height = meta.tip.height + 1;
  const bits = p?.bitsOverride ?? meta.bits;
  const target = bitsToTarget(bits);
  const coinbase = buildBtcCoinbase({ dualKey, height, payout: p?.payout });
  const merkleRootHex = coinbase.txid;

  const time = Math.floor((p?.now ?? Date.now()) / 1000);
  const maxHashes = p?.maxHashes ?? 50_000;

  let phaseRelation: PhaseShiftNonceRelation | undefined;
  if (p?.phaseShift) {
    phaseRelation = computePhaseShiftNonceRelation({
      v: p.phaseShift.v,
      u: p.phaseShift.u,
      foldDigestHex: p.phaseShift.foldDigestHex,
      merkabaSeal: p.phaseShift.merkabaSeal,
    });
  }
  const nonceOrder = phaseRelation
    ? phaseShiftNonceSequence(phaseRelation, maxHashes, { clampToLane: false })
    : Array.from({ length: maxHashes }, (_, i) => i);

  let found: BlockHeader | undefined;
  let bestHash: string | undefined;
  let bestCmp = Number.POSITIVE_INFINITY;
  let hashesTried = 0;

  for (const nonce of nonceOrder) {
    hashesTried++;
    const header = buildHeader({
      prevHash: meta.prevHash,
      merkleRoot: merkleRootHex,
      time,
      bits,
      nonce,
    });
    const hashBe = reverse(fromHex(header.hash));
    let cmp = 0;
    for (let i = 0; i < 32; i++) {
      if (hashBe[i]! !== target[i]!) {
        cmp = hashBe[i]! - target[i]!;
        break;
      }
    }
    if (cmp < bestCmp) {
      bestCmp = cmp;
      bestHash = header.hash;
    }
    if (hashMeetsTarget(hashBe, target)) {
      found = header;
      break;
    }
  }

  const attempt: MineAttempt = {
    kind: "bitcoin-block-mine-attempt",
    tip: meta.tip,
    height,
    bits,
    targetHex: toHex(target),
    dualKey,
    coinbase,
    merkleRoot: merkleRootHex,
    hashesTried: found ? hashesTried : nonceOrder.length,
    bestHash,
    found: !!found,
    submitted: false,
    honesty: {
      triedForReal: true,
      mainnetCpuOddsNearZero: true,
      rewardOnlyIfFoundAndAccepted: true,
      note: MINE_HONESTY,
    },
  };

  if (found) {
    const blockHex = toHex(concat(found.raw, u8(1), coinbase.raw));
    attempt.header = found;
    attempt.blockHex = blockHex;
    attempt.submitPayload = {
      jsonrpc: "2.0",
      id: 1,
      method: "submitblock",
      params: [blockHex],
    };
    attempt.submitted = {
      live: false,
      ok: false,
      error: "dry-run: set liveSubmit + rpcUrl on async attemptBitcoinBlock to submitblock",
    };
  }

  return attempt;
}
