// Aetherion "quantum intelligence" core — IIT v7 Φ engine.
//
// Ported from the Scalar Waze / IITv7 research notebook:
//   Φ_nab = ||[T,Tᵀ]||_F / (2·||T||_F·||Tᵀ||_F)   (non-abelian structure /
//   classical ergotropy density of a transition matrix T)
//   Φ_total = 0.15·Φ_fano + 0.10·Φ_nab + 0.375
//
// The "Goldilocks zone" is Φ_nab ∈ [0.12, 0.18] — the band the notebook
// identifies as maximally coherent (neither too regular nor too chaotic).
// Everything here is pure and environment-agnostic: it runs in the browser,
// in a Web Worker, and under Vitest.

import { Point } from "@noble/secp256k1";
import { sha256 } from "@noble/hashes/sha2.js";

export const GOLDILOCKS_CENTER = 0.15;
export const SCALAR_WAZE_PRINCIPLE =
  "The universe of useful computation isn't in bigger brute force — it's in " +
  "knowing when a local walk has oriented non-abelian structure (√7 / Φ_nab), " +
  "and only acting on that structure in the Goldilocks band.";

export const SCALAR_WAZE_MANTRA =
  "Orient the lines. Measure the commutator. Gate the intervention.";

export const GOLDILOCKS_MIN = 0.12;
export const GOLDILOCKS_MAX = 0.18;
export const CURVE_N = BigInt(
  "0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141",
);

// The seven lines of the Fano plane (also the Steane [[7,1,3]] X-stabilizers).
export const FANO_LINES: ReadonlyArray<readonly [number, number, number]> = [
  [0, 1, 3], [1, 2, 4], [2, 3, 5], [3, 4, 6], [4, 5, 0], [5, 6, 1], [6, 0, 2],
];

export interface PhiStructure {
  fano: number;
  nab: number;
  total: number;
  conscious: boolean;
  /** distance from the 0.15 Goldilocks centre */
  detune: number;
  /** 0..1 — 1 when Φ_nab sits exactly on 0.15 */
  coherence: number;
  inGoldilocks: boolean;
}

type Matrix = Float64Array; // row-major, n×n

export function matMulT(T: Matrix, n: number, transposeLeft: boolean, transposeRight: boolean): Matrix {
  const out = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (let k = 0; k < n; k++) {
        const a = transposeLeft ? T[k * n + i] : T[i * n + k];
        const b = transposeRight ? T[j * n + k] : T[k * n + j];
        s += a * b;
      }
      out[i * n + j] = s;
    }
  }
  return out;
}

export function frobenius(M: Matrix): number {
  let s = 0;
  for (let i = 0; i < M.length; i++) s += M[i] * M[i];
  return Math.sqrt(s);
}

/** Fano-plane coherence: how evenly mass distributes across the 7 Fano lines. */
export function fanoScore(T: Matrix, n: number): number {
  if (n < 7) return 0.5;
  const sums = FANO_LINES.map(([a, b, c]) =>
    Math.abs(T[a * n + b]) + Math.abs(T[b * n + c]) + Math.abs(T[c * n + a]),
  );
  const mean = sums.reduce((x, y) => x + y, 0) / 7;
  if (mean < 1e-12) return 0.5;
  const varr = sums.reduce((acc, v) => acc + (v - mean) ** 2, 0) / 7;
  // low dispersion → high Fano coherence
  return 1 / (1 + Math.sqrt(varr) / mean);
}

export function computePhi(T: Matrix, n: number, nearZero = 1e-9): PhiStructure {
  const TTt = matMulT(T, n, false, true); // T·Tᵀ
  const TtT = matMulT(T, n, true, false); // Tᵀ·T
  const comm = new Float64Array(n * n);
  for (let i = 0; i < comm.length; i++) comm[i] = TTt[i] - TtT[i];

  const nT = frobenius(T);
  const denom = nT * nT; // ||T||_F = ||Tᵀ||_F
  const nab = denom > nearZero ? frobenius(comm) / (2 * denom) : 0;

  const fano = fanoScore(T, n);
  const total = 0.15 * fano + 0.1 * nab + 0.375;
  const detune = Math.abs(nab - GOLDILOCKS_CENTER);
  return {
    fano,
    nab,
    total,
    conscious: total > 0.5,
    detune,
    coherence: 1 / (1 + detune * 100),
    inGoldilocks: nab >= GOLDILOCKS_MIN && nab <= GOLDILOCKS_MAX,
  };
}

/** Column-normalized transition matrix from the EC neighbourhood of a point. */
export function buildNeighborhoodMatrix(center: Point, size = 7): Matrix {
  const T = new Float64Array(size * size);
  const SCALE = 2 ** 32;
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      const offset = BigInt((i * size + j + 1) % 256);
      let v = 0.5;
      try {
        const neighbor = center.add(Point.BASE.multiply(offset));
        const x = neighbor.toAffine().x;
        v = Number(x % BigInt(SCALE)) / SCALE;
      } catch {
        v = 0.5;
      }
      T[i * size + j] = v;
    }
  }
  // normalize columns
  for (let j = 0; j < size; j++) {
    let s = 0;
    for (let i = 0; i < size; i++) s += T[i * size + j];
    if (s < 1e-30) s = 1;
    for (let i = 0; i < size; i++) T[i * size + j] /= s;
  }
  return T;
}

/** Φ of the scalar k on secp256k1 (k·G neighbourhood). */
export function phiOfScalar(k: bigint, size = 5): PhiStructure {
  const kk = ((k % CURVE_N) + CURVE_N) % CURVE_N;
  const P = Point.BASE.multiply(kk === 0n ? 1n : kk);
  return computePhi(buildNeighborhoodMatrix(P, size), size);
}

/** Build a transition matrix from an arbitrary time series (e.g. EMF history). */
export function matrixFromSeries(series: number[], n = 7): Matrix {
  const T = new Float64Array(n * n);
  if (series.length === 0) return T;
  for (let i = 0; i < n * n; i++) {
    T[i] = series[(series.length - n * n + i + series.length * 2) % series.length] ?? 0;
  }
  let min = Infinity, max = -Infinity;
  for (const v of T) { if (v < min) min = v; if (v > max) max = v; }
  const span = max - min || 1;
  for (let i = 0; i < T.length; i++) T[i] = (T[i] - min) / span;
  for (let j = 0; j < n; j++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += T[i * n + j];
    if (s < 1e-30) s = 1;
    for (let i = 0; i < n; i++) T[i * n + j] /= s;
  }
  return T;
}

/** Coherence-weighted non-local jump (the notebook's "quantum tunneling"). */
export function quantumTunnelingJump(scalar: bigint, phiNab: number): { next: bigint; tunneled: boolean } {
  const coherence = 1 / (1 + Math.abs(phiNab - GOLDILOCKS_CENTER) * 100);
  if (coherence > 0.7) {
    const digest = sha256(new TextEncoder().encode("0x" + scalar.toString(16)));
    let seed = 0n;
    for (const b of digest) seed = (seed << 8n) | BigInt(b);
    const offset = seed % (CURVE_N / 2n ** 64n);
    return { next: (scalar + offset) % CURVE_N, tunneled: true };
  }
  return { next: (scalar + 1n) % CURVE_N, tunneled: false };
}

/** Φ-steered local jump scale, as in `deep_swarm_search`. */
export function adaptiveJumpScale(phiNab: number): number {
  if (phiNab > GOLDILOCKS_MAX) return 2;
  if (phiNab < GOLDILOCKS_MIN) return 12;
  return 8;
}

export function confidenceLabel(coherence: number): "high" | "moderate" | "low" {
  return coherence >= 0.75 ? "high" : coherence >= 0.4 ? "moderate" : "low";
}
