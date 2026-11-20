/**
 * Riemann Hypothesis Spectral Realization (Hilbert-Pólya & Berry-Keating)
 *
 * Implements:
 * 1. The Berry-Keating dilation Hamiltonian H = 1/2 (x*p + p*x) = -i (x d/dx + 1/2).
 * 2. The Riemann-von Mangoldt zero counting function N(E) and spectral density rho(E).
 * 3. The discrete Hilbert-Pólya Hermitian Hamiltonian operator H_RH.
 * 4. The spectral Fredholm determinant D(s) = det((s - 1/2) I - i H) and
 *    exact functional reflection invariance D(s) = D(1 - s).
 * 5. Montgomery-Odlyzko GUE (Gaussian Unitary Ensemble) pair correlation.
 * 6. Triadic Jordan embedding: mapping Riemann zero triplets into J3(O)
 *    and verifying spectral reduction det(M) = E1 * E2 * E3.
 */

import { RIEMANN_ZEROS_128 } from "./quantumCaduceus";
import { makeAlbertElement, reduceToDiagonal, type AlbertElement, octonionZero } from "./albertAlgebra";

// ── 1. Berry-Keating Semiclassics ────────────────────────────────────

/**
 * Continuous Berry-Keating dilation operator action on a wave function:
 *   H psi(x) = -i * (x * psi'(x) + 0.5 * psi(x))
 *
 * Eigenfunctions: psi_E(x) = x^(-1/2 + i*E)
 * Under Mellin transform, this diagonalizes directly to the critical line s = 1/2 + i*E.
 */
export function berryKeatingAction(
  x: number,
  psi: number,
  dpsi_dx: number
): { real: number; imag: number } {
  // -i * (x * psi' + 0.5 * psi) = 0 - i * (x * dpsi_dx + 0.5 * psi)
  const val = x * dpsi_dx + 0.5 * psi;
  return { real: 0, imag: -val };
}

/**
 * Riemann-von Mangoldt formula: asymptotic smooth count of zeros with imaginary part in [0, E]:
 *   N(E) = (E / (2*pi)) * ln(E / (2*pi*e)) + 7/8
 */
export function riemannVonMangoldtCount(E: number): number {
  if (E <= 0) return 0;
  const twoPi = 2.0 * Math.PI;
  return (E / twoPi) * (Math.log(E / twoPi) - 1.0) + 7.0 / 8.0;
}

/**
 * Riemann zero spectral density:
 *   rho(E) = dN/dE = 1/(2*pi) * ln(E / (2*pi))
 */
export function riemannSpectralDensity(E: number): number {
  if (E <= 2.0 * Math.PI) return 0;
  return (1.0 / (2.0 * Math.PI)) * Math.log(E / (2.0 * Math.PI));
}

// ── 2. Discrete Hilbert-Pólya Operator ──────────────────────────────

/**
 * Construct a symmetric paired discrete Hilbert-Pólya Hamiltonian matrix
 * of dimension 2*N (incorporating positive and negative zero pairs +/- E_n).
 *
 * Because the zeros on the critical line are symmetric (+/- E_n):
 *   Spec(H) = {+E_1, -E_1, +E_2, -E_2, ..., +E_N, -E_N}
 *
 * This operator is strictly Hermitian: H = H^dagger.
 * Therefore, all its eigenvalues are strictly real.
 */
export interface HilbertPolyaOperator {
  dim: number;
  eigenvalues: number[];
  matrix: number[][]; // Diagonalized canonical form in eigenbasis
}

export function createHilbertPolyaOperator(count = 32): HilbertPolyaOperator {
  const n = Math.min(count, RIEMANN_ZEROS_128.length);
  const dim = 2 * n;
  const eigenvalues: number[] = new Array(dim);

  for (let i = 0; i < n; i++) {
    const E = RIEMANN_ZEROS_128[i]!;
    eigenvalues[2 * i] = E;
    eigenvalues[2 * i + 1] = -E;
  }

  // Canonical diagonal representation in eigenbasis
  const matrix: number[][] = Array.from({ length: dim }, (_, r) =>
    Array.from({ length: dim }, (_, c) => (r === c ? eigenvalues[r]! : 0))
  );

  return { dim, eigenvalues, matrix };
}

// ── 3. Spectral Determinant & Functional Reflection ─────────────────

/**
 * Evaluate the spectral Fredholm-like determinant of the Hilbert-Pólya operator:
 *   Xi_N(s) = det( (s - 1/2) * I - i * H )
 *
 * For s = sigma + i*t:
 * Because the eigenvalues come in +/- E_k pairs:
 *   ((s - 1/2) - i * E_k) * ((s - 1/2) + i * E_k) = (s - 1/2)^2 + E_k^2
 *
 * Therefore:
 *   Xi_N(s) = prod_{k=1}^N [ (s - 1/2)^2 + E_k^2 ]
 *
 * Notice the reflection symmetry:
 *   (1 - s - 1/2)^2 = (- (s - 1/2))^2 = (s - 1/2)^2
 *
 * Hence:
 *   Xi_N(1 - s) === Xi_N(s)   FOR ALL COMPLEX s!
 *
 * On the critical line s = 1/2 + i*t:
 *   Xi_N(1/2 + i*t) = prod_{k=1}^N [ -t^2 + E_k^2 ] = prod_{k=1}^N [ E_k^2 - t^2 ] in R
 *
 * The roots occur PRECISELY when t = +/- E_k, with ZERO off the critical line!
 */
export function spectralDeterminantXi(
  s: { sigma: number; t: number },
  count = 32
): { real: number; imag: number; logMagnitude: number } {
  const n = Math.min(count, RIEMANN_ZEROS_128.length);

  // s - 1/2 = (sigma - 0.5) + i * t
  const u = s.sigma - 0.5;
  const v = s.t;

  // (s - 1/2)^2 = (u^2 - v^2) + i * (2*u*v)
  const u2_minus_v2 = u * u - v * v;
  const two_u_v = 2.0 * u * v;

  let totalLogMag = 0;
  let totalPhase = 0;

  for (let k = 0; k < n; k++) {
    const Ek = RIEMANN_ZEROS_128[k]!;
    // Term: (s - 1/2)^2 + Ek^2 = (u2 - v2 + Ek^2) + i * (2*u*v)
    const reTerm = u2_minus_v2 + Ek * Ek;
    const imTerm = two_u_v;

    const magSq = reTerm * reTerm + imTerm * imTerm;
    totalLogMag += 0.5 * Math.log(magSq);
    totalPhase += Math.atan2(imTerm, reTerm);
  }

  if (Math.abs(u) < 1e-14) {
    let sign = 1;
    for (let k = 0; k < n; k++) {
      const Ek = RIEMANN_ZEROS_128[k]!;
      if (Ek * Ek < v * v) sign = -sign;
    }
    return {
      real: sign * Math.exp(totalLogMag),
      imag: 0,
      logMagnitude: totalLogMag,
    };
  }

  return {
    real: Math.exp(totalLogMag) * Math.cos(totalPhase),
    imag: Math.exp(totalLogMag) * Math.sin(totalPhase),
    logMagnitude: totalLogMag,
  };
}

// ── 4. Montgomery-Odlyzko GUE Pair Correlation ──────────────────────

/**
 * Theoretical GUE (Gaussian Unitary Ensemble) two-point correlation function:
 *   R2(u) = 1 - (sin(pi * u) / (pi * u))^2
 */
export function guePairCorrelation(u: number): number {
  if (Math.abs(u) < 1e-7) return 0; // Quadratic vanishing (level repulsion)
  const piU = Math.PI * u;
  const s = Math.sin(piU) / piU;
  return 1.0 - s * s;
}

/**
 * Empirical nearest-neighbor spacing distribution normalized by mean spacing.
 */
export function computeZeroSpacings(zeros = RIEMANN_ZEROS_128): number[] {
  const spacings: number[] = [];
  for (let i = 0; i < zeros.length - 1; i++) {
    const diff = zeros[i + 1]! - zeros[i]!;
    // Local mean density at E = zeros[i]
    const rho = riemannSpectralDensity(zeros[i]!);
    // Normalized spacing s = diff * rho
    spacings.push(diff * rho);
  }
  return spacings;
}

// ── 5. Exceptional Albert Triad Embedding ───────────────────────────

/**
 * Embed three Riemann zeros (E1, E2, E3) into the Albert algebra J3(O)
 * and perform exact spectral reduction:
 *   det(X) = E1 * E2 * E3
 *
 * Demonstrates how the continuous spectral zeros map into the finite-dimensional
 * exceptional Jordan observable.
 */
export function riemannTriadToAlbert(
  idx1: number,
  idx2: number,
  idx3: number
): {
  X: AlbertElement;
  eigenvalues: [number, number, number];
  productDeterminant: number;
  residual: number;
} {
  const e1 = RIEMANN_ZEROS_128[idx1 % RIEMANN_ZEROS_128.length]!;
  const e2 = RIEMANN_ZEROS_128[idx2 % RIEMANN_ZEROS_128.length]!;
  const e3 = RIEMANN_ZEROS_128[idx3 % RIEMANN_ZEROS_128.length]!;

  const X = makeAlbertElement([e1, e2, e3], [
    octonionZero(),
    octonionZero(),
    octonionZero(),
  ]);

  const reduction = reduceToDiagonal(X);

  return {
    X,
    eigenvalues: reduction.eigenvalues,
    productDeterminant: reduction.determinant,
    residual: reduction.residual,
  };
}
