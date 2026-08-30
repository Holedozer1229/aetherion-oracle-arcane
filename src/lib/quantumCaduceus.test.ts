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
  FANO_ORIENTED_LINES,
  OCTONION_MUL,
  OCTONION_SIGN,
  tribinaryThird,
  meetThroughTribinary,
  readingToOctonion,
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
    const diff = left.reduce((s, x, i) => s + Math.abs(x - right[i]!), 0);
    expect(diff).toBeGreaterThan(0);
  });

  it("normalizes to unit norm", () => {
    const n = octonionNorm(octonionNormalize([1, 2, 3, 4, 5, 6, 7, 8]));
    expect(n).toBeCloseTo(1, 12);
  });

  it("squares imaginaries to −1", () => {
    for (let i = 1; i < 8; i++) {
      const p = octonionMul(e(i), e(i));
      expect(p[0]).toBeCloseTo(-1, 12);
      for (let k = 1; k < 8; k++) expect(p[k]).toBeCloseTo(0, 12);
    }
  });

  it("is anticommutative on distinct imaginaries (tribinary-consistent)", () => {
    for (let i = 1; i < 8; i++) {
      for (let j = i + 1; j < 8; j++) {
        expect(OCTONION_MUL[i]![j]).toBe(OCTONION_MUL[j]![i]);
        expect(OCTONION_SIGN[i]![j]).toBe(-OCTONION_SIGN[j]![i]!);
        const ab = octonionMul(e(i), e(j));
        const ba = octonionMul(e(j), e(i));
        for (let k = 0; k < 8; k++) expect(ab[k]! + ba[k]!).toBeCloseTo(0, 10);
      }
    }
  });

  it("maps Fano oriented lines through the tribinary operator", () => {
    for (const [a, b, c] of FANO_ORIENTED_LINES) {
      expect(tribinaryThird(a, b)).toBe(c);
      expect(OCTONION_MUL[a + 1]![b + 1]).toBe(c + 1);
      expect(OCTONION_SIGN[a + 1]![b + 1]).toBe(1);
    }
  });

  it("preserves norm under multiplication", () => {
    const a = octonionNormalize([0.2, -0.5, 0.1, 0.7, -0.3, 0.4, 0.6, -0.1]);
    const b = octonionNormalize([0.5, 0.2, -0.4, 0.1, 0.3, -0.6, 0.2, 0.1]);
    expect(octonionNorm(octonionMul(a, b))).toBeCloseTo(1, 10);
  });
});

describe("tribinary meeting", () => {
  it("composes Sphinx × Anubis into a unit octonion via Fano product", () => {
    const meet = meetThroughTribinary(
      { state: 1, hexagramNumber: 1, energy: 0.8 },
      { state: 2, hexagramNumber: 14, energy: 0.4 },
      { state: -1, hexagramNumber: 64, energy: 0.5 },
      { state: 4, hexagramNumber: 29, energy: 0.3 },
    );
    expect(meet).toHaveLength(8);
    expect(octonionNorm(meet)).toBeCloseTo(1, 10);
  });

  it("readingToOctonion lands on a Fano imaginary", () => {
    const o = readingToOctonion({ state: 3, hexagramNumber: 7, energy: 0.5 });
    const imag = o.slice(1).filter((x) => Math.abs(x) > 1e-9);
    expect(imag.length).toBe(1);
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

  it("maps the meeting octonion through tribinary product of the twin poles", () => {
    const r = reflect("caduceus");
    const expected = meetThroughTribinary(
      { state: r.higher.sphinx.state, hexagramNumber: r.higher.sphinx.hexagram.number, energy: r.higher.sphinx.wisdom },
      { state: r.higher.anubis.state, hexagramNumber: r.higher.anubis.hexagram.number, energy: r.higher.anubis.chaos },
      { state: r.lower.sphinx.state, hexagramNumber: r.lower.sphinx.hexagram.number, energy: r.lower.sphinx.wisdom },
      { state: r.lower.anubis.state, hexagramNumber: r.lower.anubis.hexagram.number, energy: r.lower.anubis.chaos },
    );
    expect(r.octonion).toEqual(expected);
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
