import { describe, it, expect } from "vitest";
import {
  albertIdentity,
  albertZero,
  albertTrace,
  albertQuadraticInvariant,
  albertDeterminant,
  albertAdjoint,
  albertTraceInnerProduct,
  albertJordanProduct,
  reduceToDiagonal,
  cartanQuarticInvariant,
  blackHoleEntropy,
  caduceusToAlbert,
  octonionReTriple,
  octonionZero,
  type AlbertElement,
} from "./albertAlgebra";
import {
  octonionMul,
  octonionNormalize,
  type Octonion,
} from "./quantumCaduceus";

const e = (i: number): Octonion => {
  const v = new Array(8).fill(0);
  v[i] = 1;
  return v;
};

describe("Albert Algebra J3(O) & Freudenthal Systems", () => {
  describe("Octonionic alternativity & triple product", () => {
    it("satisfies cyclic invariance of Re(x1 * (x2 * x3)) despite non-associativity", () => {
      // Pick 3 non-associative imaginary units e1, e2, e3
      const x1 = e(1);
      const x2 = e(2);
      const x3 = e(4); // e1, e2, e4 are in different Fano lines

      const left = octonionReTriple(x1, x2, x3);
      const right1 = octonionReTriple(x2, x3, x1);
      const right2 = octonionReTriple(x3, x1, x2);

      // Also compare with (x1 * x2) * x3
      const x1x2 = octonionMul(x1, x2);
      const leftAssoc = octonionMul(x1x2, x3)[0];

      expect(left).toBeCloseTo(right1, 10);
      expect(left).toBeCloseTo(right2, 10);
      expect(left).toBeCloseTo(leftAssoc, 10);
    });

    it("verifies non-associativity while preserving real-part alternativity", () => {
      const a = octonionNormalize([1, 2, 3, 0, 5, 0, 7, 0]);
      const b = octonionNormalize([0, 1, 0, 4, 0, 6, 0, 8]);
      const c = octonionNormalize([2, 0, 1, 3, 0, 2, 0, 1]);

      // Full products differ
      const prod1 = octonionMul(a, octonionMul(b, c));
      const prod2 = octonionMul(octonionMul(a, b), c);
      expect(prod1).not.toEqual(prod2);

      // But real parts are identical
      expect(prod1[0]).toBeCloseTo(prod2[0], 10);
    });
  });

  describe("Diagonal reduction & Invariants", () => {
    it("diagonal matrix det(M) = a * b * c", () => {
      const a = 3.5;
      const b = -2.0;
      const c = 4.0;
      const M: AlbertElement = {
        xi: [a, b, c],
        x: [octonionZero(), octonionZero(), octonionZero()],
      };

      expect(albertTrace(M)).toBeCloseTo(a + b + c, 12);
      expect(albertQuadraticInvariant(M)).toBeCloseTo(a * b + b * c + c * a, 12);
      expect(albertDeterminant(M)).toBeCloseTo(a * b * c, 12);

      const spectral = reduceToDiagonal(M);
      expect(spectral.residual).toBeLessThan(1e-10);
      expect(spectral.determinant).toBeCloseTo(a * b * c, 10);
      expect(spectral.eigenvalues[0]).toBeCloseTo(4.0, 10);
      expect(spectral.eigenvalues[1]).toBeCloseTo(3.5, 10);
      expect(spectral.eigenvalues[2]).toBeCloseTo(-2.0, 10);
    });

    it("reduces full non-diagonal octonionic matrix to diagonal eigenvalues satisfying det(X) = a * b * c", () => {
      // Construct a general element in J3(O)
      const X: AlbertElement = {
        xi: [2.5, -1.0, 3.0],
        x: [
          [0.1, 0.2, -0.3, 0.4, 0.0, -0.1, 0.2, 0.0],
          [-0.2, 0.1, 0.0, 0.3, 0.2, -0.1, 0.0, 0.4],
          [0.3, -0.2, 0.1, 0.0, -0.4, 0.1, 0.2, -0.1],
        ],
      };

      const tr = albertTrace(X);
      const S = albertQuadraticInvariant(X);
      const det = albertDeterminant(X);

      const spectral = reduceToDiagonal(X);
      const [a, b, c] = spectral.eigenvalues;

      // 1. Trace invariance: a + b + c = Tr(X)
      expect(a + b + c).toBeCloseTo(tr, 9);

      // 2. Quadratic form invariance: ab + bc + ca = S(X)
      expect(a * b + b * c + c * a).toBeCloseTo(S, 9);

      // 3. Freudenthal cubic norm invariance: a * b * c = det(X)
      expect(a * b * c).toBeCloseTo(det, 9);
      expect(spectral.residual).toBeLessThan(1e-9);
    });

    it("handles degenerate case (scalar identity multiple)", () => {
      const X: AlbertElement = {
        xi: [5.0, 5.0, 5.0],
        x: [octonionZero(), octonionZero(), octonionZero()],
      };
      const spectral = reduceToDiagonal(X);
      expect(spectral.eigenvalues[0]).toBeCloseTo(5.0, 10);
      expect(spectral.eigenvalues[1]).toBeCloseTo(5.0, 10);
      expect(spectral.eigenvalues[2]).toBeCloseTo(5.0, 10);
      expect(spectral.determinant).toBeCloseTo(125.0, 10);
    });
  });

  describe("Freudenthal Adjoint X# and Jordan product", () => {
    it("satisfies the adjoint trace identity: Tr(X o X#) = 3 * det(X)", () => {
      const X: AlbertElement = {
        xi: [1.2, 2.4, -0.8],
        x: [
          [0.3, -0.1, 0.2, 0.0, 0.1, 0.0, -0.2, 0.1],
          [-0.1, 0.4, 0.0, 0.2, -0.1, 0.3, 0.0, 0.0],
          [0.2, 0.0, -0.3, 0.1, 0.2, -0.1, 0.1, -0.2],
        ],
      };

      const det = albertDeterminant(X);
      const Xsharp = albertAdjoint(X);
      const X_o_Xsharp = albertJordanProduct(X, Xsharp);
      const trProduct = albertTrace(X_o_Xsharp);

      expect(trProduct).toBeCloseTo(3 * det, 8);
    });

    it("satisfies the Hamilton-Cayley identity: X^3 - Tr(X)X^2 + S(X)X - det(X)I = 0", () => {
      const X: AlbertElement = {
        xi: [1.5, -0.5, 2.0],
        x: [
          [0.2, 0.1, 0.0, -0.1, 0.2, 0.0, 0.1, 0.0],
          [-0.1, 0.0, 0.3, 0.1, 0.0, -0.2, 0.1, 0.0],
          [0.0, 0.2, -0.1, 0.0, 0.1, 0.1, -0.2, 0.1],
        ],
      };

      const tr = albertTrace(X);
      const S = albertQuadraticInvariant(X);
      const det = albertDeterminant(X);

      const X2 = albertJordanProduct(X, X);
      const X3 = albertJordanProduct(X2, X);

      // Check diagonal components of Cayley-Hamilton
      for (let i = 0; i < 3; i++) {
        const val =
          X3.xi[i]! - tr * X2.xi[i]! + S * X.xi[i]! - det * 1.0;
        expect(val).toBeCloseTo(0, 7);
      }
    });
  });

  describe("Freudenthal Triple System (E7) & Cartan Quartic Invariant", () => {
    it("reduces I4(Psi) to 4 * beta * det(X) for a pure electric charge (alpha=0, Y=0)", () => {
      const X: AlbertElement = {
        xi: [2.0, 1.5, -1.0],
        x: [
          [0.1, -0.2, 0.3, 0.0, 0.1, 0.0, -0.1, 0.2],
          [0.0, 0.1, -0.2, 0.1, 0.0, 0.2, 0.1, -0.1],
          [-0.1, 0.0, 0.1, -0.2, 0.3, 0.0, 0.1, 0.0],
        ],
      };
      const beta = 3.2;
      const psi = {
        alpha: 0,
        beta,
        X,
        Y: albertZero(),
      };

      const I4 = cartanQuarticInvariant(psi);
      const detX = albertDeterminant(X);

      expect(I4).toBeCloseTo(4.0 * beta * detX, 8);
      const entropy = blackHoleEntropy(psi);
      expect(entropy).toBeCloseTo(Math.PI * Math.sqrt(Math.abs(I4)), 10);
    });
  });

  describe("Caduceus Reflection Oracle Integration", () => {
    it("successfully creates and diagonalizes a Caduceus Albert element", () => {
      const higherMeet: Octonion = octonionNormalize([1, 0, 0, 1, 0, 1, 0, 0]);
      const lowerMeet: Octonion = octonionNormalize([0, 1, 1, 0, 1, 0, 0, 1]);
      const holonomy: Octonion = octonionMul(higherMeet, lowerMeet);

      const caduceusAlbert = caduceusToAlbert({
        higherEnergy: 1.618,
        axisHarmonics: 2.718,
        lowerEnergy: 3.1415,
        higherMeet,
        lowerMeet,
        holonomy,
      });

      const spectral = reduceToDiagonal(caduceusAlbert);

      expect(spectral.residual).toBeLessThan(1e-9);
      expect(spectral.eigenvalues[0]).toBeGreaterThanOrEqual(spectral.eigenvalues[1]);
      expect(spectral.eigenvalues[1]).toBeGreaterThanOrEqual(spectral.eigenvalues[2]);
      expect(spectral.trace).toBeCloseTo(1.618 + 2.718 + 3.1415, 8);
    });
  });
});
