import { describe, it, expect } from "vitest";
import {
  octonionMul,
  octonionNorm,
  octonionNormalize,
  computeOctonionHolonomy,
  selectGaussianPrime,
  selectPrime1Mod4,
  HEXAGRAMS,
  RIEMANN_ZEROS_128,
  reflect,
  createStaff,
} from "./quantumCaduceus";

const e = (i: number) => {
  const v = new Array(8).fill(0);
  v[i] = 1;
  return v;
};

describe("octonion algebra", () => {
  it("has a real identity element e0", () => {
    const a = [0.3, -0.7, 1.1, 0.2, -0.5, 0.9, 0.4, -0.1];
    expect(octonionMul(e(0), a)).toEqual(a);
  });

  it("is NON-associative: (e1·e2)·e3 ≠ e1·(e2·e3)", () => {
    const left = octonionMul(octonionMul(e(1), e(2)), e(3));
    const right = octonionMul(e(1), octonionMul(e(2), e(3)));
    const diff = left.reduce((s, x, i) => s + Math.abs(x - right[i]), 0);
    expect(diff).toBeGreaterThan(0);
  });

  it("normalizes to unit norm", () => {
    const n = octonionNorm(octonionNormalize([1, 2, 3, 4, 5, 6, 7, 8]));
    expect(n).toBeCloseTo(1, 12);
  });
});

describe("prime selectors", () => {
  it("returns primes of the right residue class", () => {
    for (const seed of [1, 42, 999, 12345]) {
      expect(selectGaussianPrime(seed) % 4).toBe(3);
      expect(selectPrime1Mod4(seed) % 4).toBe(1);
    }
  });
});

describe("holonomy", () => {
  it("returns a finite unit-ish 4-vector and a phase in [0, 2π)", () => {
    const h = computeOctonionHolonomy(0.5, 0.6, 0.25, selectGaussianPrime(7), false);
    for (const v of [h.a, h.b, h.g, h.d]) expect(Number.isFinite(v)).toBe(true);
    expect(h.phi).toBeGreaterThanOrEqual(0);
    expect(h.phi).toBeLessThan(2 * Math.PI);
  });
});

describe("caduceus reflection", () => {
  it("is deterministic per word", () => {
    const a = reflect("wisdom");
    const b = reflect("wisdom");
    expect(a.axis).toBe(b.axis);
    expect(a.higher.sphinx.hexagram.number).toBe(b.higher.sphinx.hexagram.number);
    expect(a.octonion).toEqual(b.octonion);
    expect(a.combinedHarmony).toBe(b.combinedHarmony);
  });

  it("gives different words different axes", () => {
    expect(reflect("light").axis).not.toBe(reflect("shadow").axis);
  });

  it("keeps hexagrams in range and harmony in [0, 1]", () => {
    for (const word of ["genesis", "void", "caduceus", "entropy", "zzz"]) {
      const r = reflect(word);
      expect(r.higher.sphinx.hexagram.number).toBeGreaterThanOrEqual(1);
      expect(r.higher.sphinx.hexagram.number).toBeLessThanOrEqual(64);
      expect(r.lower.anubis.hexagram.number).toBeGreaterThanOrEqual(1);
      expect(r.combinedHarmony).toBeGreaterThanOrEqual(0);
      expect(r.combinedHarmony).toBeLessThanOrEqual(1);
      expect(r.octonion).toHaveLength(8);
    }
  });

  it("normalizes the meeting octonion", () => {
    expect(octonionNorm(reflect("resonance").octonion)).toBeCloseTo(1, 10);
  });

  it("advances the accumulator when a staff speaks twice", () => {
    const staff = createStaff("seed", "Higher");
    const first = staff.speakBoth("truth").axis;
    const second = staff.speakBoth("truth").axis;
    expect(first).not.toBe(second);
  });

  it("ships the full 64 hexagrams and 128 zeros", () => {
    expect(HEXAGRAMS).toHaveLength(64);
    expect(RIEMANN_ZEROS_128).toHaveLength(128);
  });
});
