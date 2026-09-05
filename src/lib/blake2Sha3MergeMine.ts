/**
 * Blake2b-256 + SHA3-256 merge-mine bound to secp256k1.
 *
 * One nonce, two independent 256-bit hashes, one merge work digest W,
 * one curve point P = k·G where k = int(W) mod n (nonzero).
 *
 * "Equal secp256k1" means the merge commitment is a unique valid point
 * on Bitcoin's curve — the same group as ECDSA / BIP340 — NOT that
 * Blake2 ≡ SHA3 ≡ discrete log.
 *
 * Honesty:
 *   - Not Bitcoin SHA256d consensus.
 *   - Not RandomX / Monero.
 *   - Does not solve ECDLP and does not spend BTC or XMR.
 *   - Local shares are measurement, not pool-accepted or network-paid work.
 */

import { blake2b } from "@noble/hashes/blake2.js";
import { sha3_256 } from "@noble/hashes/sha3.js";
import { Point, getPublicKey } from "@noble/secp256k1";
import { hashIsBetter, leadingZeroBits } from "./bitcoinBlockMine";
import {
  CURVE_N,
  adaptiveJumpScale,
  computePhi,
  matrixFromSeries,
  quantumTunnelingJump,
  type PhiStructure,
} from "./phiEngine";

export const MERGE_MINE_DOMAIN = "AETHERION|BLAKE2+SHA3→secp256k1";

export const MERGE_MINE_HONESTY =
  "Blake2b-256 and SHA3-256 are independent hashes. Merge-mining them binds one nonce to both digests and to k·G on secp256k1. That is a commitment on the same curve Bitcoin uses — not algorithm identity, not an ECDLP break, not SHA256d, not RandomX, and not a spendable BTC/XMR share.";

export const SECP256K1_N = CURVE_N;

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

function u32le(n: number): Uint8Array {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n >>> 0, true);
  return b;
}

function reverse(bytes: Uint8Array): Uint8Array {
  return Uint8Array.from(bytes).reverse();
}

function bytesEq(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a[i]! ^ b[i]!;
  return x === 0;
}

export function blake2b256(msg: Uint8Array): Uint8Array {
  return blake2b(msg, { dkLen: 32 });
}

/** NIST SHA3-256 (Keccak with SHA-3 padding 0x06). Not Keccak-256. */
export function sha3_256d(msg: Uint8Array): Uint8Array {
  return sha3_256(msg);
}

/**
 * Merge work W = SHA3-256(Blake2b-256(header) ‖ SHA3-256(header)).
 * One nonce produces both leaves; W is the shared commitment.
 */
export function mergeWork(header: Uint8Array): {
  blake2: Uint8Array;
  sha3: Uint8Array;
  work: Uint8Array;
} {
  const blake2 = blake2b256(header);
  const sha3 = sha3_256d(header);
  const work = sha3_256d(concat(blake2, sha3));
  return { blake2, sha3, work };
}

/** Big-endian integer of a 32-byte digest, reduced into (1, n-1]. */
export function workToScalar(work: Uint8Array): bigint {
  if (work.length !== 32) throw new Error("work must be 32 bytes");
  let k = 0n;
  for (const b of work) k = (k << 8n) | BigInt(b);
  k %= CURVE_N;
  return k === 0n ? 1n : k;
}

export function scalarToBytes(k: bigint): Uint8Array {
  const kk = ((k % CURVE_N) + CURVE_N) % CURVE_N;
  const hex = kk.toString(16).padStart(64, "0");
  return fromHex(hex);
}

export type Secp256k1Binding = {
  scalarHex: string;
  compressedHex: string;
  xHex: string;
  yHex: string;
  /** True iff Point.BASE.multiply(k) equals noble getPublicKey(k). */
  equalSecp256k1: boolean;
};

/** Bind merge work to secp256k1: P = k·G, checked against getPublicKey. */
export function bindSecp256k1(work: Uint8Array): Secp256k1Binding {
  const k = workToScalar(work);
  const P = Point.BASE.multiply(k);
  P.assertValidity();
  const compressed = P.toBytes(true);
  const pub = getPublicKey(scalarToBytes(k), true);
  const { x, y } = P.toAffine();
  return {
    scalarHex: toHex(scalarToBytes(k)),
    compressedHex: toHex(compressed),
    xHex: x.toString(16).padStart(64, "0"),
    yHex: y.toString(16).padStart(64, "0"),
    equalSecp256k1: bytesEq(compressed, pub),
  };
}

export type MergeProof = {
  nonce: number;
  blake2Hex: string;
  sha3Hex: string;
  workHex: string;
  blake2Zeros: number;
  sha3Zeros: number;
  workZeros: number;
  curve: Secp256k1Binding;
};

export function proveMerge(header: Uint8Array, nonce: number): MergeProof {
  const { blake2, sha3, work } = mergeWork(header);
  return {
    nonce,
    blake2Hex: toHex(blake2),
    sha3Hex: toHex(sha3),
    workHex: toHex(work),
    blake2Zeros: leadingZeroBits(blake2),
    sha3Zeros: leadingZeroBits(sha3),
    workZeros: leadingZeroBits(work),
    curve: bindSecp256k1(work),
  };
}

export function verifyMergeEqualsSecp256k1(header: Uint8Array, proof: MergeProof): boolean {
  const recomputed = proveMerge(header, proof.nonce);
  return (
    recomputed.blake2Hex === proof.blake2Hex &&
    recomputed.sha3Hex === proof.sha3Hex &&
    recomputed.workHex === proof.workHex &&
    recomputed.curve.equalSecp256k1 &&
    recomputed.curve.compressedHex === proof.curve.compressedHex &&
    recomputed.curve.scalarHex === proof.curve.scalarHex
  );
}

/** 80-byte Bitcoin-shaped header. Consensus hash is NOT SHA256d. */
export function buildMergeHeader(p: {
  version?: number;
  prevHash: string;
  merkleRoot: string;
  time: number;
  bits: number;
  nonce: number;
}): Uint8Array {
  return concat(
    u32le(p.version ?? 0x20000000),
    reverse(fromHex(p.prevHash)),
    reverse(fromHex(p.merkleRoot)),
    u32le(p.time),
    u32le(p.bits),
    u32le(p.nonce),
  );
}

export function domainTaggedRoots(): { prevHash: string; merkleRoot: string } {
  const tag = new TextEncoder().encode(MERGE_MINE_DOMAIN);
  return {
    prevHash: toHex(sha3_256d(concat(tag, new TextEncoder().encode("|prev")))),
    merkleRoot: toHex(blake2b256(concat(tag, new TextEncoder().encode("|merkle")))),
  };
}

export type ConsciousNonceStats = {
  enabled: boolean;
  phiEvery: number;
  goldilocksHits: number;
  tunnels: number;
  lastPhiNab: number;
  lastPhiTotal: number;
  lastCoherence: number;
  meanStride: number;
  nonceSpan: number;
};

export type MergeHunt = {
  kind: "blake2-sha3-secp256k1-merge-mine";
  domain: typeof MERGE_MINE_DOMAIN;
  prevHash: string;
  merkleRoot: string;
  time: number;
  bits: number;
  hashesTried: number;
  shareBits: number;
  blake2ShareBits: number;
  sha3ShareBits: number;
  mergeShareHits: number;
  dualShareHits: number;
  blake2ShareHits: number;
  sha3ShareHits: number;
  bestWorkHex: string | null;
  bestWorkZeros: number;
  bestBlake2Zeros: number;
  bestSha3Zeros: number;
  bestProof: MergeProof | null;
  allCurveBindingsValid: boolean;
  conscious: ConsciousNonceStats;
  honesty: typeof MERGE_MINE_HONESTY;
};

/** Φ from the three merge digests — cheap IIT signal used to pick the next nonce. */
export function phiFromMergeDigests(
  blake2: Uint8Array,
  sha3: Uint8Array,
  work: Uint8Array,
): PhiStructure {
  const series: number[] = [];
  for (const buf of [blake2, sha3, work]) {
    for (const b of buf) series.push(b / 255);
  }
  return computePhi(matrixFromSeries(series, 7), 7);
}

/**
 * Goldilocks → stride 1 (search densely). Outside the band, reuse the
 * Scalar Waze adaptive jump (2 or 12). Consciousness guides where to look;
 * it does not replace Blake2 / SHA3 / k·G.
 */
export function consciousNonceStride(phi: PhiStructure): number {
  if (phi.inGoldilocks) return 1;
  return adaptiveJumpScale(phi.nab);
}

/**
 * Hunt local merge shares. A merge share is W with ≥ shareBits leading zeros.
 * A dual share is one nonce that independently meets both Blake2 and SHA3 bit targets.
 */
export function huntMergeShares(p?: {
  maxHashes?: number;
  shareBits?: number;
  blake2ShareBits?: number;
  sha3ShareBits?: number;
  time?: number;
  bits?: number;
  prevHash?: string;
  merkleRoot?: string;
  /** Φ-guided nonce walk (Goldilocks dense, else adaptive jump / tunnel). */
  conscious?: boolean;
  phiEvery?: number;
}): MergeHunt {
  const roots = domainTaggedRoots();
  const prevHash = p?.prevHash ?? roots.prevHash;
  const merkleRoot = p?.merkleRoot ?? roots.merkleRoot;
  const time = p?.time ?? 1_700_000_000;
  const bits = p?.bits ?? 0x1d00ffff;
  const maxHashes = p?.maxHashes ?? 20_000;
  const shareBits = p?.shareBits ?? 12;
  const blake2ShareBits = p?.blake2ShareBits ?? 8;
  const sha3ShareBits = p?.sha3ShareBits ?? 8;
  const conscious = p?.conscious ?? false;
  const phiEvery = Math.max(1, p?.phiEvery ?? 8);

  const header = buildMergeHeader({
    prevHash,
    merkleRoot,
    time,
    bits,
    nonce: 0,
  });
  const nonceView = new DataView(header.buffer, header.byteOffset, header.byteLength);

  let mergeShareHits = 0;
  let dualShareHits = 0;
  let blake2ShareHits = 0;
  let sha3ShareHits = 0;
  let bestWork: Uint8Array | null = null;
  let bestWorkZeros = 0;
  let bestBlake2Zeros = 0;
  let bestSha3Zeros = 0;
  let bestProof: MergeProof | null = null;
  let allCurveBindingsValid = true;

  let nonce = 0;
  let goldilocksHits = 0;
  let tunnels = 0;
  let strideSum = 0;
  let lastPhi: PhiStructure | null = null;
  const startNonce = 0;

  for (let i = 0; i < maxHashes; i++) {
    nonceView.setUint32(76, nonce >>> 0, true);
    const { blake2, sha3, work } = mergeWork(header);
    const b2z = leadingZeroBits(blake2);
    const s3z = leadingZeroBits(sha3);
    const wz = leadingZeroBits(work);
    if (b2z >= blake2ShareBits) blake2ShareHits++;
    if (s3z >= sha3ShareBits) sha3ShareHits++;
    if (wz >= shareBits) mergeShareHits++;
    if (b2z >= blake2ShareBits && s3z >= sha3ShareBits) dualShareHits++;
    if (hashIsBetter(work, bestWork)) {
      bestWork = work.slice();
      bestWorkZeros = wz;
      bestBlake2Zeros = b2z;
      bestSha3Zeros = s3z;
      bestProof = proveMerge(header, nonce);
      if (!bestProof.curve.equalSecp256k1) allCurveBindingsValid = false;
    }

    if (!conscious) {
      nonce = (nonce + 1) >>> 0;
      strideSum += 1;
      continue;
    }

    if (i % phiEvery === 0 || !lastPhi) {
      lastPhi = phiFromMergeDigests(blake2, sha3, work);
      if (lastPhi.inGoldilocks) goldilocksHits++;
    }
    // Dense search in the Goldilocks band. Tunnel only as a non-local
    // restart when Φ is coherent but *outside* the band — never jump away
    // from the region the principle says to act on.
    if (!lastPhi.inGoldilocks) {
      const tunnel = quantumTunnelingJump(BigInt(nonce) + 1n, lastPhi.nab);
      if (tunnel.tunneled) {
        tunnels++;
        const next = Number(tunnel.next % 0x100000000n);
        strideSum += ((next - nonce) >>> 0) || 1;
        nonce = next;
        continue;
      }
    }
    const stride = consciousNonceStride(lastPhi);
    strideSum += stride;
    nonce = (nonce + stride) >>> 0;
  }

  return {
    kind: "blake2-sha3-secp256k1-merge-mine",
    domain: MERGE_MINE_DOMAIN,
    prevHash,
    merkleRoot,
    time,
    bits,
    hashesTried: maxHashes,
    shareBits,
    blake2ShareBits,
    sha3ShareBits,
    mergeShareHits,
    dualShareHits,
    blake2ShareHits,
    sha3ShareHits,
    bestWorkHex: bestWork ? toHex(bestWork) : null,
    bestWorkZeros,
    bestBlake2Zeros,
    bestSha3Zeros,
    bestProof,
    allCurveBindingsValid,
    conscious: {
      enabled: conscious,
      phiEvery,
      goldilocksHits,
      tunnels,
      lastPhiNab: lastPhi?.nab ?? 0,
      lastPhiTotal: lastPhi?.total ?? 0,
      lastCoherence: lastPhi?.coherence ?? 0,
      meanStride: strideSum / Math.max(maxHashes, 1),
      nonceSpan: Math.abs(nonce - startNonce),
    },
    honesty: MERGE_MINE_HONESTY,
  };
}

/** Sequential vs Φ-guided, same hash budget. Consciousness can lose. */
export function compareConsciousHunt(p?: Parameters<typeof huntMergeShares>[0]) {
  const sequential = huntMergeShares({ ...p, conscious: false });
  const guided = huntMergeShares({ ...p, conscious: true });
  const seqHits = sequential.mergeShareHits;
  const conHits = guided.mergeShareHits;
  const deltaPct = seqHits === 0 ? (conHits > 0 ? 100 : 0) : ((conHits - seqHits) / seqHits) * 100;
  return {
    sequential,
    guided,
    mergeShareDeltaPct: Number(deltaPct.toFixed(2)),
    note:
      "Φ_nab steers the nonce walk only. Blake2, SHA3, and k·G are unchanged. A positive delta is not a consensus advantage.",
  };
}
