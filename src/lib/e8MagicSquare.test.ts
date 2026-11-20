import { describe, it, expect } from "vitest";
import {
  FREUDENTHAL_TITS_MAGIC_SQUARE,
  generateE8Roots,
  sigma3,
  e8ThetaSeries,
  computeE8CaduceusState,
} from "./e8MagicSquare";
import { makeAlbertElement, octonionZero } from "./albertAlgebra";

describe("E8 Exceptional Lie Algebra & Magic Square", () => {
  describe("Freudenthal-Tits Magic Square", () => {
    it("has exact dimensions for exceptional simple Lie algebras", () => {
      // Row 4 (Octonions): F4, E6, E7, E8
      const rowO = FREUDENTHAL_TITS_MAGIC_SQUARE[3]!;
      expect(rowO[0]!.dimension).toBe(52);  // F4
      expect(rowO[1]!.dimension).toBe(78);  // E6
      expect(rowO[2]!.dimension).toBe(133); // E7
      expect(rowO[3]!.dimension).toBe(248); // E8
    });

    it("satisfies Freudenthal symmetry L(A, B) = L(B, A)", () => {
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const d1 = FREUDENTHAL_TITS_MAGIC_SQUARE[r]![c]!.dimension;
          const d2 = FREUDENTHAL_TITS_MAGIC_SQUARE[c]![r]!.dimension;
          expect(d1).toBe(d2);
        }
      }
    });
  });

  describe("The 240 Roots of E8", () => {
    it("generates exactly 240 roots of length squared 2", () => {
      const roots = generateE8Roots();
      expect(roots.length).toBe(240);

      // Verify every root has norm^2 = 2
      for (const r of roots) {
        const normSq = r.reduce((s, x) => s + x * x, 0);
        expect(normSq).toBeCloseTo(2.0, 10);
      }
    });

    it("consists of exactly 112 integer roots and 128 half-integer roots", () => {
      const roots = generateE8Roots();
      let integerCount = 0;
      let halfIntegerCount = 0;

      for (const r of roots) {
        const isHalf = r.every((x) => Math.abs(Math.abs(x) - 0.5) < 1e-10);
        if (isHalf) halfIntegerCount++;
        else integerCount++;
      }

      expect(integerCount).toBe(112);
      expect(halfIntegerCount).toBe(128);
    });
  });

  describe("Eisenstein Series E4(q) and Divisor Sums", () => {
    it("computes exact sigma_3(n) values", () => {
      expect(sigma3(1)).toBe(1);
      expect(sigma3(2)).toBe(9);       // 1^3 + 2^3 = 9
      expect(sigma3(3)).toBe(28);      // 1^3 + 3^3 = 28
      expect(sigma3(4)).toBe(73);      // 1 + 8 + 64 = 73
    });

    it("expands E4(q) = 1 + 240q + 2160q^2 + 6720q^3", () => {
      const q = 0.01;
      const val = e8ThetaSeries(q, 3);
      const expected =
        1.0 +
        240.0 * 1 * q +
        240.0 * 9 * (q * q) +
        240.0 * 28 * (q * q * q);
      expect(val).toBeCloseTo(expected, 10);
    });
  });

  describe("E8 Graded Decomposition & Caduceus State", () => {
    it("verifies the 248-dim decomposition e8 = 133 + 3 + 112", () => {
      const X = makeAlbertElement([3.0, 2.0, 1.0], [
        octonionZero(),
        octonionZero(),
        octonionZero(),
      ]);

      const state = computeE8CaduceusState(X, 1.5);
      expect(state.dimension).toBe(248);
      expect(state.e7Dimension + state.sl2Dimension + state.ftsBivectorDimension).toBe(248);
      expect(state.jordanDeterminant).toBeCloseTo(6.0, 10);
      expect(state.eigenvalues[0]).toBeCloseTo(3.0, 10);
      expect(state.eigenvalues[1]).toBeCloseTo(2.0, 10);
      expect(state.eigenvalues[2]).toBeCloseTo(1.0, 10);
      expect(state.holographicEntropy).toBeGreaterThan(0);
    });
  });
});
