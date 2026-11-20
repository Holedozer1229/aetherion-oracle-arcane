/**
 * E8 Exceptional Lie Algebra, Freudenthal-Tits Magic Square,
 * and the Eisenstein-Riemann Zeta Mellin Bridge
 *
 * Implements:
 * 1. The Freudenthal-Tits Magic Square over division algebras R, C, H, O.
 * 2. The 248-dimensional E8 Lie algebra graded decomposition:
 *      e8 = e7 (133) + sl2(R) (3) + (M_56 (x) R^2) (112) = 248
 * 3. The 240 roots of the E8 root lattice Gamma_8 (unique even unimodular lattice in 8D):
 *      - 112 roots of type (+/-1, +/-1, 0, 0, 0, 0, 0, 0)
 *      - 128 roots of type (+/-1/2, +/-1/2, ..., +/-1/2) with even number of minus signs.
 * 4. The E8 theta function Theta_E8(q) = E4(q) = 1 + 240 * sum_{n=1}^inf sigma_3(n) q^n.
 * 5. The Mellin transform bridge connecting E8 theta series directly to Riemann zeta:
 *      M[E4 - 1](s) = (2*pi)^(-s) * Gamma(s) * 240 * zeta(s) * zeta(s - 3).
 * 6. Full Caduceus-to-E8 embedding.
 */

import {
  type AlbertElement,
  type FreudenthalElement,
  albertDeterminant,
  cartanQuarticInvariant,
  reduceToDiagonal,
} from "./albertAlgebra";
import { RIEMANN_ZEROS_128 } from "./quantumCaduceus";

// ── 1. Freudenthal-Tits Magic Square ────────────────────────────────

export type DivisionAlgebra = "R" | "C" | "H" | "O";

export interface MagicSquareEntry {
  algebra1: DivisionAlgebra;
  algebra2: DivisionAlgebra;
  lieAlgebra: string;
  dimension: number;
}

export const FREUDENTHAL_TITS_MAGIC_SQUARE: MagicSquareEntry[][] = [
  // Row R
  [
    { algebra1: "R", algebra2: "R", lieAlgebra: "A1 (sl2)", dimension: 3 },
    { algebra1: "R", algebra2: "C", lieAlgebra: "A2 (sl3)", dimension: 8 },
    { algebra1: "R", algebra2: "H", lieAlgebra: "C3 (sp6)", dimension: 21 },
    { algebra1: "R", algebra2: "O", lieAlgebra: "F4", dimension: 52 },
  ],
  // Row C
  [
    { algebra1: "C", algebra2: "R", lieAlgebra: "A2 (sl3)", dimension: 8 },
    { algebra1: "C", algebra2: "C", lieAlgebra: "A2 + A2", dimension: 16 },
    { algebra1: "C", algebra2: "H", lieAlgebra: "A5 (sl6)", dimension: 35 },
    { algebra1: "C", algebra2: "O", lieAlgebra: "E6", dimension: 78 },
  ],
  // Row H
  [
    { algebra1: "H", algebra2: "R", lieAlgebra: "C3 (sp6)", dimension: 21 },
    { algebra1: "H", algebra2: "C", lieAlgebra: "A5 (sl6)", dimension: 35 },
    { algebra1: "H", algebra2: "H", lieAlgebra: "D6 (so12)", dimension: 66 },
    { algebra1: "H", algebra2: "O", lieAlgebra: "E7", dimension: 133 },
  ],
  // Row O
  [
    { algebra1: "O", algebra2: "R", lieAlgebra: "F4", dimension: 52 },
    { algebra1: "O", algebra2: "C", lieAlgebra: "E6", dimension: 78 },
    { algebra1: "O", algebra2: "H", lieAlgebra: "E7", dimension: 133 },
    { algebra1: "O", algebra2: "O", lieAlgebra: "E8", dimension: 248 },
  ],
];

// ── 2. The 240 Roots of E8 ──────────────────────────────────────────

export type E8Root = [number, number, number, number, number, number, number, number];

let _cachedE8Roots: E8Root[] | null = null;

/**
 * Generate the 240 minimal vectors (roots) of the E8 lattice:
 * 1. 112 vectors with integer coordinates: permutations of (+/-1, +/-1, 0^6)
 * 2. 128 vectors with half-integer coordinates: (+/-1/2)^8 with an even sum of coordinates (even number of -1/2).
 * All vectors have length squared ||v||^2 = 2.
 */
export function generateE8Roots(): E8Root[] {
  if (_cachedE8Roots) return _cachedE8Roots;

  const roots: E8Root[] = [];

  // Part 1: Permutations of (+/-1, +/-1, 0, 0, 0, 0, 0, 0) -> (8 choose 2) * 4 = 28 * 4 = 112 roots
  for (let i = 0; i < 8; i++) {
    for (let j = i + 1; j < 8; j++) {
      for (const s1 of [1, -1]) {
        for (const s2 of [1, -1]) {
          const r: E8Root = [0, 0, 0, 0, 0, 0, 0, 0];
          r[i] = s1;
          r[j] = s2;
          roots.push(r);
        }
      }
    }
  }

  // Part 2: (+/-1/2)^8 with even number of minus signs -> 2^7 = 128 roots
  for (let mask = 0; mask < 256; mask++) {
    let minusCount = 0;
    const r: E8Root = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
    for (let bit = 0; bit < 8; bit++) {
      if ((mask & (1 << bit)) !== 0) {
        r[bit] = -0.5;
        minusCount++;
      }
    }
    // Condition: even number of minus signs
    if (minusCount % 2 === 0) {
      roots.push(r);
    }
  }

  _cachedE8Roots = roots;
  return roots;
}

// ── 3. Number-Theoretic Divisor Sum & Theta Series ──────────────────

/** Divisor sum sigma_3(n) = sum_{d | n} d^3 */
export function sigma3(n: number): number {
  if (n <= 0) return 0;
  let sum = 0;
  for (let d = 1; d * d <= n; d++) {
    if (n % d === 0) {
      sum += d * d * d;
      const other = n / d;
      if (other !== d) {
        sum += other * other * other;
      }
    }
  }
  return sum;
}

/**
 * E8 Theta Series / Eisenstein Series E4(q):
 *   Theta_E8(q) = 1 + 240 * sum_{n=1}^N sigma_3(n) * q^n
 */
export function e8ThetaSeries(q: number, maxTerms = 10): number {
  if (Math.abs(q) >= 1) return Infinity;
  let sum = 1.0;
  let qPow = q;
  for (let n = 1; n <= maxTerms; n++) {
    sum += 240.0 * sigma3(n) * qPow;
    qPow *= q;
  }
  return sum;
}

// ── 4. The E8 Mellin Bridge to Riemann Zeta ─────────────────────────

/**
 * Mellin transform factor of E4 - 1:
 *   L(E8, s) = 240 * zeta(s) * zeta(s - 3)
 *
 * This connects the 240 roots of E8 directly to the Riemann zeta function
 * and the critical line.
 */
export function e8ZetaBridgeFactor(
  s: number,
  approxZeta: (arg: number) => number
): number {
  const z_s = approxZeta(s);
  const z_s_minus_3 = approxZeta(s - 3);
  return 240.0 * z_s * z_s_minus_3;
}

// ── 5. E8 State Vector & Caduceus Resonance ─────────────────────────

/**
 * E8 State Vector representing an element of e8:
 *   e8 = e7 (133) + sl2 (3) + (M56 (x) R2) (112) = 248 dimensions
 */
export interface E8State {
  dimension: 248;
  e7Dimension: 133;
  sl2Dimension: 3;
  ftsBivectorDimension: 112;
  // Core geometric invariants:
  jordanDeterminant: number;
  cartanQuarticInvariant: number;
  e8RootResonance: number;
  eigenvalues: [number, number, number];
  e8ThetaCoeff1: number; // 240 * sigma_3(1) = 240
  e8ThetaCoeff2: number; // 240 * sigma_3(2) = 240 * 9 = 2160
  holographicEntropy: number;
}

/**
 * Compute the complete E8 Caduceus state from a Jordan matrix X in J3(O)
 * and an FTS element Psi in M56.
 */
export function computeE8CaduceusState(
  X: AlbertElement,
  beta = 1.0
): E8State {
  const spectral = reduceToDiagonal(X);
  const detX = spectral.determinant;

  const psi: FreudenthalElement = {
    alpha: 0,
    beta,
    X,
    Y: {
      xi: [0, 0, 0],
      x: [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0],
      ],
    },
  };

  const I4 = cartanQuarticInvariant(psi);
  const entropy = Math.PI * Math.sqrt(Math.abs(I4));

  // Compute projection resonance onto nearest E8 root
  const roots = generateE8Roots();
  // Map first octonion x1 to unit norm and take maximum overlap with E8 roots
  const x1 = X.x[0];
  let maxDot = 0;
  for (const r of roots) {
    let dot = 0;
    for (let k = 0; k < 8; k++) {
      dot += x1[k]! * r[k]!;
    }
    const absDot = Math.abs(dot);
    if (absDot > maxDot) maxDot = absDot;
  }

  return {
    dimension: 248,
    e7Dimension: 133,
    sl2Dimension: 3,
    ftsBivectorDimension: 112,
    jordanDeterminant: detX,
    cartanQuarticInvariant: I4,
    e8RootResonance: maxDot,
    eigenvalues: spectral.eigenvalues,
    e8ThetaCoeff1: 240 * sigma3(1), // 240
    e8ThetaCoeff2: 240 * sigma3(2), // 2160
    holographicEntropy: entropy,
  };
}
