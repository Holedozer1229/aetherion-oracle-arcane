/**
 * Spectral Eratosthenes Sieve & Cos(0) Identity Verification.
 *
 * Mathematical model:
 *   δₚ(n) = (1 / p) * Σ_{k=0}^{p-1} exp(2πi k n / p)
 *         = 1 if p | n, and 0 for all other residues.
 *
 * With periodic phase-comb masking starting at p² (so δₚ^(p²)(n) = 1 iff n ≥ p² and p | n):
 *   survives(n) = ∏_{prime p ≤ √N} (1 − δₚ^(p²)(n))
 *
 * For 2 ≤ n ≤ N, survives(n) = 1 exactly when n is prime. A zero marks a composite;
 * 1 is excluded separately.
 *
 * Implementation note:
 *   Production sieving uses exact bitset marking (not floating-point complex sums)
 *   to avoid numerical rounding drift while preserving exact phase-comb equivalence.
 *   This is a spectral reformulation of the Sieve of Eratosthenes, not a demonstrated
 *   faster asymptotic sieve or a cryptographic attack.
 */

import { RIEMANN_ZEROS_128 } from "./quantumCaduceus";
import { computeRiemannWave } from "./riemannWave";

export interface CosZeroIdentityReport {
  cosZero: number;
  phiZero: number;
  zeroCount: number;
  valid: boolean;
  formattedReport: string;
}

export interface SpectralSieveResult {
  limit: number;
  primes: number[];
  primeCount: number;
  basePrimesUsed: number[];
  bitsetBytes: number;
  note: string;
}

/**
 * Verifies the [Cos(0) Identity] invariants:
 *   - cos(0) = 1.0 (identity operator eigenvalue)
 *   - φ(0) = Σ 1/γₖ ≈ 0.602113 > 0 (using the first 30 Riemann zeros by default)
 */
export function verifyCosZeroIdentity(
  zeros: readonly number[] = RIEMANN_ZEROS_128.slice(0, 30),
): CosZeroIdentityReport {
  const cosZero = Math.cos(0);
  const phiZero = computeRiemannWave(zeros, 0);
  const valid = cosZero === 1.0 && phiZero > 0 && Number.isFinite(phiZero);

  const formattedReport = [
    "  [Cos(0) Identity]",
    `  ${cosZero === 1.0 ? "✓" : "✗"} cos(0) = ${cosZero.toFixed(1)} (identity operator eigenvalue)`,
    `  ${phiZero > 0 ? "✓" : "✗"} φ(0) = Σ 1/γₖ = ${phiZero.toFixed(6)} > 0`,
  ].join("\n");

  return {
    cosZero,
    phiZero,
    zeroCount: zeros.length,
    valid,
    formattedReport,
  };
}

/**
 * Direct trigonometric roots-of-unity divisibility indicator δₚ(n).
 * Provided for small-N spectral verification and pedagogical inspection;
 * production sieving uses exact bitset marking.
 */
export function rootsOfUnityDelta(p: number, n: number): number {
  if (!Number.isInteger(p) || p <= 0) {
    throw new RangeError("Modulus p must be a positive integer.");
  }
  let sumReal = 0;
  for (let k = 0; k < p; k++) {
    sumReal += Math.cos((2 * Math.PI * k * n) / p);
  }
  return sumReal / p;
}

/**
 * Spectral Eratosthenes sieve using an exact bit-packed alive mask.
 *
 * Procedure:
 *   1. Exclude 0 and 1 separately; initialize every integer from 2..N as alive (bit = 1).
 *   2. For each alive p ≤ √N, apply its periodic phase-comb mask starting at p²
 *      (clearing bit m for m = p², p² + p, p² + 2p, ... ≤ N).
 *   3. Output the surviving indices.
 */
export function spectralSievePrimes(limit: number): SpectralSieveResult {
  if (!Number.isInteger(limit) || limit < 0) {
    throw new RangeError("Sieve limit N must be a non-negative integer.");
  }

  const note =
    "Spectral reformulation of Eratosthenes using roots-of-unity phase-comb masks starting at p² " +
    "(implemented via exact bitset marking to prevent floating-point rounding drift).";

  if (limit < 2) {
    return {
      limit,
      primes: [],
      primeCount: 0,
      basePrimesUsed: [],
      bitsetBytes: 0,
      note,
    };
  }

  const byteLen = (limit >> 3) + 1;
  // Initialize all bits to 1 (alive), then clear 0 and 1 separately.
  const alive = new Uint8Array(byteLen);
  alive.fill(0xff);
  // Clear 0 (bit 0) and 1 (bit 1)
  alive[0] &= ~0b00000011;

  const isAlive = (n: number): boolean => (alive[n >> 3]! & (1 << (n & 7))) !== 0;
  const clearBit = (n: number): void => {
    alive[n >> 3] &= ~(1 << (n & 7));
  };

  const sqrtLimit = Math.floor(Math.sqrt(limit));
  const basePrimesUsed: number[] = [];

  for (let p = 2; p <= sqrtLimit; p++) {
    if (isAlive(p)) {
      basePrimesUsed.push(p);
      // Periodic phase-comb mask starting at p²
      for (let m = p * p; m <= limit; m += p) {
        clearBit(m);
      }
    }
  }

  const primes: number[] = [];
  for (let n = 2; n <= limit; n++) {
    if (isAlive(n)) {
      primes.push(n);
    }
  }

  return {
    limit,
    primes,
    primeCount: primes.length,
    basePrimesUsed,
    bitsetBytes: byteLen,
    note,
  };
}

/**
 * Evaluates survives(n) = ∏_{prime p ≤ √N} (1 − δₚ^(p²)(n)) exactly using integer residues
 * (avoiding floating-point error). Returns 1 if n is prime in [2, N], 0 otherwise.
 */
export function spectralSurvives(n: number, limit: number, basePrimes?: readonly number[]): 0 | 1 {
  if (!Number.isInteger(n) || n < 2 || n > limit) {
    return 0;
  }
  const sqrtLimit = Math.floor(Math.sqrt(limit));
  const primes =
    basePrimes ?? spectralSievePrimes(sqrtLimit).primes;

  let product: 0 | 1 = 1;
  for (const p of primes) {
    if (p > sqrtLimit) break;
    // Periodic phase-comb mask δₚ^(p²)(n): 1 if n >= p² and p | n, else 0
    const delta = n >= p * p && n % p === 0 ? 1 : 0;
    if (1 - delta === 0) {
      product = 0;
      break;
    }
  }
  return product;
}
