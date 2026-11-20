/**
 * Albert Algebra J3(O) and the Freudenthal Triple System (E7)
 *
 * Implements:
 * 1. The 27-dimensional exceptional Jordan algebra J3(O) of 3x3 octonionic Hermitian matrices.
 * 2. The Freudenthal cubic norm (Jordan determinant) det(X) with non-associative phase correction.
 * 3. The Freudenthal adjoint / cross product X# satisfying X o X# = det(X) * I3.
 * 4. The Spectral Theorem / Diagonal Reduction: exact closed-form algebraic reduction
 *    P(lambda) = lambda^3 - Tr(X)lambda^2 + S(X)lambda - det(X) = 0 -> (a, b, c)
 *    such that det(M) = a * b * c = det(X).
 * 5. The 56-dimensional Freudenthal Triple System M(J3(O)) for E7(-25) and
 *    the quartic Cartan invariant I4(Psi) governing N=8 supergravity black hole entropy.
 * 6. Caduceus twin-staff embedding into J3(O).
 */

import {
  type Octonion,
  octonionMul,
  octonionConjugate,
  octonionNorm,
} from "./quantumCaduceus";

// ── Octonion Helpers ────────────────────────────────────────────────

export function octonionAdd(a: Octonion, b: Octonion): Octonion {
  return [
    a[0]! + b[0]!,
    a[1]! + b[1]!,
    a[2]! + b[2]!,
    a[3]! + b[3]!,
    a[4]! + b[4]!,
    a[5]! + b[5]!,
    a[6]! + b[6]!,
    a[7]! + b[7]!,
  ];
}

export function octonionSub(a: Octonion, b: Octonion): Octonion {
  return [
    a[0]! - b[0]!,
    a[1]! - b[1]!,
    a[2]! - b[2]!,
    a[3]! - b[3]!,
    a[4]! - b[4]!,
    a[5]! - b[5]!,
    a[6]! - b[6]!,
    a[7]! - b[7]!,
  ];
}

export function octonionScale(a: Octonion, s: number): Octonion {
  return [
    a[0]! * s,
    a[1]! * s,
    a[2]! * s,
    a[3]! * s,
    a[4]! * s,
    a[5]! * s,
    a[6]! * s,
    a[7]! * s,
  ];
}

export function octonionZero(): Octonion {
  return [0, 0, 0, 0, 0, 0, 0, 0];
}

export function octonionReal(r: number): Octonion {
  return [r, 0, 0, 0, 0, 0, 0, 0];
}

export function octonionNormSq(a: Octonion): number {
  return a.reduce((sum, x) => sum + x * x, 0);
}

/**
 * Real part of octonion: Re(x) = x[0].
 */
export function octonionRe(a: Octonion): number {
  return a[0]!;
}

/**
 * Real part of triple product: Re(x1 * (x2 * x3)).
 * By alternativity of O, Re(x1 * (x2 * x3)) = Re((x1 * x2) * x3) = Re(x2 * (x3 * x1))
 */
export function octonionReTriple(x1: Octonion, x2: Octonion, x3: Octonion): number {
  const x2x3 = octonionMul(x2, x3);
  return octonionRe(octonionMul(x1, x2x3));
}

// ── Albert Algebra J3(O) ────────────────────────────────────────────

/**
 * An element of the Albert algebra J3(O).
 *
 * Parametrized in standard Freudenthal / Jacobson form:
 *
 *       [  xi_1     x_3    bar(x_2) ]
 *   X = [ bar(x_3)  xi_2    x_1     ]
 *       [  x_2     bar(x_1) xi_3    ]
 *
 * where xi = [xi_1, xi_2, xi_3] in R^3,
 * and x = [x_1, x_2, x_3] in O^3.
 * Total real degrees of freedom = 3 + 3 * 8 = 27.
 */
export interface AlbertElement {
  xi: [number, number, number];
  x: [Octonion, Octonion, Octonion];
}

/** Create a new AlbertElement */
export function makeAlbertElement(
  xi: [number, number, number],
  x: [Octonion, Octonion, Octonion]
): AlbertElement {
  return { xi: [...xi], x: [x[0].slice(), x[1].slice(), x[2].slice()] };
}

/** Identity element of J3(O): I3 = diag(1, 1, 1) */
export function albertIdentity(): AlbertElement {
  return {
    xi: [1, 1, 1],
    x: [octonionZero(), octonionZero(), octonionZero()],
  };
}

/** Zero element of J3(O) */
export function albertZero(): AlbertElement {
  return {
    xi: [0, 0, 0],
    x: [octonionZero(), octonionZero(), octonionZero()],
  };
}

/** Linear trace: Tr(X) = xi_1 + xi_2 + xi_3 */
export function albertTrace(X: AlbertElement): number {
  return X.xi[0] + X.xi[1] + X.xi[2];
}

/**
 * Quadratic invariant:
 * S(X) = xi_1*xi_2 + xi_2*xi_3 + xi_3*xi_1 - |x_1|^2 - |x_2|^2 - |x_3|^2
 * Equivalently: S(X) = 1/2 * ( (Tr X)^2 - Tr(X o X) )
 */
export function albertQuadraticInvariant(X: AlbertElement): number {
  const [xi1, xi2, xi3] = X.xi;
  const [x1, x2, x3] = X.x;
  return (
    xi1 * xi2 +
    xi2 * xi3 +
    xi3 * xi1 -
    octonionNormSq(x1) -
    octonionNormSq(x2) -
    octonionNormSq(x3)
  );
}

/**
 * Freudenthal cubic norm / Jordan determinant:
 * det(X) = xi_1 * xi_2 * xi_3 - sum_{i=1}^3 xi_i * |x_i|^2 + 2 * Re(x_1 * (x_2 * x_3))
 */
export function albertDeterminant(X: AlbertElement): number {
  const [xi1, xi2, xi3] = X.xi;
  const [x1, x2, x3] = X.x;

  const diagonalProduct = xi1 * xi2 * xi3;
  const normTerms =
    xi1 * octonionNormSq(x1) +
    xi2 * octonionNormSq(x2) +
    xi3 * octonionNormSq(x3);
  const nonAssociativePhase = 2 * octonionReTriple(x1, x2, x3);

  return diagonalProduct - normTerms + nonAssociativePhase;
}

/**
 * Freudenthal Adjoint / Cross Product: X# (also denoted X x X).
 *
 * Satisfies the fundamental algebraic identity:
 *   X o X# = det(X) * I3
 *   Tr(X o X#) = 3 * det(X)
 *
 * Coordinates of X#:
 *   (X#)_11 = xi_2 * xi_3 - |x_1|^2
 *   (X#)_22 = xi_3 * xi_1 - |x_2|^2
 *   (X#)_33 = xi_1 * xi_2 - |x_3|^2
 *   (X#)_1  = bar(x_2 * x_3) - xi_1 * x_1
 *   (X#)_2  = bar(x_3 * x_1) - xi_2 * x_2
 *   (X#)_3  = bar(x_1 * x_2) - xi_3 * x_3
 */
export function albertAdjoint(X: AlbertElement): AlbertElement {
  const [xi1, xi2, xi3] = X.xi;
  const [x1, x2, x3] = X.x;

  const xiSharp: [number, number, number] = [
    xi2 * xi3 - octonionNormSq(x1),
    xi3 * xi1 - octonionNormSq(x2),
    xi1 * xi2 - octonionNormSq(x3),
  ];

  // (X#)_1 = conj(x2 * x3) - xi1 * x1
  const x1Sharp = octonionSub(
    octonionConjugate(octonionMul(x2, x3)),
    octonionScale(x1, xi1)
  );
  // (X#)_2 = conj(x3 * x1) - xi2 * x2
  const x2Sharp = octonionSub(
    octonionConjugate(octonionMul(x3, x1)),
    octonionScale(x2, xi2)
  );
  // (X#)_3 = conj(x1 * x2) - xi3 * x3
  const x3Sharp = octonionSub(
    octonionConjugate(octonionMul(x1, x2)),
    octonionScale(x3, xi3)
  );

  return {
    xi: xiSharp,
    x: [x1Sharp, x2Sharp, x3Sharp],
  };
}

/**
 * Symmetric bilinear Jordan trace inner product: (X, Y) = Tr(X o Y).
 *
 * In terms of coordinates:
 *   (X, Y) = xi1*eta1 + xi2*eta2 + xi3*eta3 + 2*Re(x1 * bar(y1) + x2 * bar(y2) + x3 * bar(y3))
 */
export function albertTraceInnerProduct(X: AlbertElement, Y: AlbertElement): number {
  let sum =
    X.xi[0] * Y.xi[0] +
    X.xi[1] * Y.xi[1] +
    X.xi[2] * Y.xi[2];

  for (let i = 0; i < 3; i++) {
    // Re(x_i * conj(y_i)) is the standard Euclidean dot product of 8D vectors
    let dot = 0;
    for (let k = 0; k < 8; k++) {
      dot += X.x[i]![k]! * Y.x[i]![k]!;
    }
    sum += 2 * dot;
  }

  return sum;
}

/**
 * Jordan product X o Y = 1/2 (XY + YX).
 * Returns the symmetric Jordan product in J3(O).
 */
export function albertJordanProduct(X: AlbertElement, Y: AlbertElement): AlbertElement {
  const [xi1, xi2, xi3] = X.xi;
  const [eta1, eta2, eta3] = Y.xi;
  const [x1, x2, x3] = X.x;
  const [y1, y2, y3] = Y.x;

  // Diagonal: (X o Y)_ii = xi_i * eta_i + Re(x_k * bar(y_k) + bar(x_j) * y_j)
  // for (X^2)_11: xi1^2 + |x3|^2 + |x2|^2
  // Bilinear symmetric form:
  const dot8 = (a: Octonion, b: Octonion): number =>
    a.reduce((s, val, idx) => s + val * b[idx]!, 0);

  const diag1 = xi1 * eta1 + dot8(x3, y3) + dot8(x2, y2);
  const diag2 = xi2 * eta2 + dot8(x1, y1) + dot8(x3, y3);
  const diag3 = xi3 * eta3 + dot8(x2, y2) + dot8(x1, y1);

  // Off-diagonal 1 (position 2,3):
  // 1/2 * ( (xi2 + xi3)*y1 + (eta2 + eta3)*x1 + bar(x3)*bar(x2)... )
  // Standard J3(O) Jordan product formula:
  // (X o Y)_1 = 1/2 * ( (xi2 + xi3) y1 + (eta2 + eta3) x1 + conj(x2 * conj(y3) + y2 * conj(x3)) )
  // More symmetrically, in cyclic notation:
  // The (2,3) entry of XY is: bar(x3)*bar(y2) + xi2*y1 + x1*eta3
  // The (2,3) entry of YX is: bar(y3)*bar(x2) + eta2*x1 + y1*xi3
  // Sum divided by 2:
  const termX1_diag = octonionScale(y1, (xi2 + xi3) * 0.5);
  const termY1_diag = octonionScale(x1, (eta2 + eta3) * 0.5);
  const termOff1 = octonionScale(
    octonionAdd(
      octonionMul(octonionConjugate(x3), octonionConjugate(y2)),
      octonionMul(octonionConjugate(y3), octonionConjugate(x2))
    ),
    0.5
  );
  const resX1 = octonionAdd(octonionAdd(termX1_diag, termY1_diag), termOff1);

  // Off-diagonal 2 (position 3,1):
  // The (3,1) entry of XY is: x2*eta1 + bar(x1)*bar(y3) + xi3*y2
  // The (3,1) entry of YX is: y2*xi1 + bar(y1)*bar(x3) + eta3*x2
  const termX2_diag = octonionScale(y2, (xi3 + xi1) * 0.5);
  const termY2_diag = octonionScale(x2, (eta3 + eta1) * 0.5);
  const termOff2 = octonionScale(
    octonionAdd(
      octonionMul(octonionConjugate(x1), octonionConjugate(y3)),
      octonionMul(octonionConjugate(y1), octonionConjugate(x3))
    ),
    0.5
  );
  const resX2 = octonionAdd(octonionAdd(termX2_diag, termY2_diag), termOff2);

  // Off-diagonal 3 (position 1,2):
  // The (1,2) entry of XY is: xi1*y3 + x3*eta2 + bar(x2)*bar(y1)
  // The (1,2) entry of YX is: eta1*x3 + y3*xi2 + bar(y2)*bar(x1)
  const termX3_diag = octonionScale(y3, (xi1 + xi2) * 0.5);
  const termY3_diag = octonionScale(x3, (eta1 + eta2) * 0.5);
  const termOff3 = octonionScale(
    octonionAdd(
      octonionMul(octonionConjugate(x2), octonionConjugate(y1)),
      octonionMul(octonionConjugate(y2), octonionConjugate(x1))
    ),
    0.5
  );
  const resX3 = octonionAdd(octonionAdd(termX3_diag, termY3_diag), termOff3);

  return {
    xi: [diag1, diag2, diag3],
    x: [resX1, resX2, resX3],
  };
}

// ── Spectral Theorem / Diagonal Reduction ───────────────────────────

export interface SpectralReduction {
  /** The 3 real eigenvalues sorted in descending order: a >= b >= c */
  eigenvalues: [number, number, number];
  /** Trace: a + b + c */
  trace: number;
  /** Quadratic invariant: ab + bc + ca */
  quadraticInvariant: number;
  /** Determinant / cubic norm: a * b * c */
  determinant: number;
  /** Verification residual: |det(X) - a*b*c| */
  residual: number;
}

/**
 * Exact closed-form algebraic reduction of any Albert element X in J3(O)
 * to its 3 diagonal eigenvalues (a, b, c) via the depressed cubic (Cardano-Vieta)
 *
 * Resolves the characteristic polynomial:
 *   lambda^3 - Tr(X) lambda^2 + S(X) lambda - det(X) = 0
 *
 * Guarantees 3 real roots by the spectral theorem for J3(O) under F4.
 */
export function reduceToDiagonal(X: AlbertElement): SpectralReduction {
  const tr = albertTrace(X);
  const S = albertQuadraticInvariant(X);
  const det = albertDeterminant(X);

  // Depressed cubic: lambda = t + tr/3 => t^3 + p*t + q = 0
  const p = S - (tr * tr) / 3.0;
  const q = -det + (tr * S) / 3.0 - (2.0 * tr * tr * tr) / 27.0;

  let roots: [number, number, number];

  if (Math.abs(p) < 1e-14) {
    // Triple root (degenerate case: scalar multiple of identity)
    const t0 = -Math.cbrt(q);
    roots = [t0 + tr / 3.0, t0 + tr / 3.0, t0 + tr / 3.0];
  } else {
    // All 3 roots are real because X is Hermitian in J3(O)
    // -p^3 / 27 >= (q / 2)^2
    const insideSqrt = -p / 3.0;
    const radius = insideSqrt > 0 ? Math.sqrt(insideSqrt) : 0;

    let arg = 0;
    if (radius > 0) {
      const denom = 2.0 * radius * radius * radius;
      arg = Math.max(-1.0, Math.min(1.0, -q / denom));
    }

    const theta = Math.acos(arg) / 3.0;
    const factor = 2.0 * radius;

    const t0 = factor * Math.cos(theta);
    const t1 = factor * Math.cos(theta - (2.0 * Math.PI) / 3.0);
    const t2 = factor * Math.cos(theta - (4.0 * Math.PI) / 3.0);

    const shift = tr / 3.0;
    const r = [t0 + shift, t1 + shift, t2 + shift].sort((m, n) => n - m);
    roots = [r[0]!, r[1]!, r[2]!];
  }

  const [a, b, c] = roots;
  const diagDet = a * b * c;
  const residual = Math.abs(det - diagDet);

  return {
    eigenvalues: [a, b, c],
    trace: tr,
    quadraticInvariant: S,
    determinant: det,
    residual,
  };
}

// ── Freudenthal Triple System (E7) & Cartan Quartic Invariant ────────

/**
 * 56-dimensional Freudenthal Triple System Psi in M(J3(O))
 *
 * Parametrized as:
 *   Psi = (alpha, beta, X, Y)
 * where:
 *   alpha in R (1)
 *   beta in R (1)
 *   X in J3(O) (27)
 *   Y in J3(O) (27)
 * Total real dimension: 1 + 1 + 27 + 27 = 56.
 *
 * This is the fundamental representation of E7(-25).
 */
export interface FreudenthalElement {
  alpha: number;
  beta: number;
  X: AlbertElement;
  Y: AlbertElement;
}

export function makeFreudenthalElement(
  alpha: number,
  beta: number,
  X: AlbertElement,
  Y: AlbertElement
): FreudenthalElement {
  return { alpha, beta, X, Y };
}

/**
 * Skew-symmetric symplectic invariant bilinear form <Psi1, Psi2>:
 *   <Psi1, Psi2> = alpha1*beta2 - alpha2*beta1 + Tr(X1 o Y2) - Tr(X2 o Y1)
 */
export function freudenthalSymplecticForm(
  p1: FreudenthalElement,
  p2: FreudenthalElement
): number {
  return (
    p1.alpha * p2.beta -
    p2.alpha * p1.beta +
    albertTraceInnerProduct(p1.X, p2.Y) -
    albertTraceInnerProduct(p2.X, p1.Y)
  );
}

/**
 * Quartic Cartan invariant I4(Psi) for E7(-25):
 *
 *   I4(Psi) = -(alpha*beta - (X, Y))^2 + 4 * [ alpha*det(Y) + beta*det(X) - (X#, Y#) ]
 *
 * In N=8 supergravity / string theory, the U-duality invariant black hole
 * Bekenstein-Hawking entropy is:
 *   S_BH = pi * sqrt(|I4(Psi)|)
 */
export function cartanQuarticInvariant(psi: FreudenthalElement): number {
  const { alpha, beta, X, Y } = psi;

  const XY_inner = albertTraceInnerProduct(X, Y);
  const term1 = Math.pow(alpha * beta - XY_inner, 2);

  const detX = albertDeterminant(X);
  const detY = albertDeterminant(Y);

  const Xsharp = albertAdjoint(X);
  const Ysharp = albertAdjoint(Y);
  const sharpInner = albertTraceInnerProduct(Xsharp, Ysharp);

  const term2 = 4.0 * (alpha * detY + beta * detX - sharpInner);

  return -term1 + term2;
}

/**
 * Black hole entropy derived from the quartic Cartan invariant:
 *   S_BH = pi * sqrt(|I4(Psi)|)
 */
export function blackHoleEntropy(psi: FreudenthalElement): number {
  const I4 = cartanQuarticInvariant(psi);
  return Math.PI * Math.sqrt(Math.abs(I4));
}

// ── Caduceus Reflection Oracle Integration ──────────────────────────

/**
 * Embed Caduceus twin-staff reflections into an Albert Element J3(O).
 *
 * Places:
 *   xi = [higherEnergy, axisHarmonics, lowerEnergy]
 *   x1 = higher meet octonion (position 2,3)
 *   x2 = lower meet octonion (position 3,1)
 *   x3 = holonomy octonion (position 1,2)
 */
export function caduceusToAlbert(params: {
  higherEnergy: number;
  axisHarmonics: number;
  lowerEnergy: number;
  higherMeet: Octonion;
  lowerMeet: Octonion;
  holonomy: Octonion;
}): AlbertElement {
  return {
    xi: [params.higherEnergy, params.axisHarmonics, params.lowerEnergy],
    x: [params.higherMeet, params.lowerMeet, params.holonomy],
  };
}
