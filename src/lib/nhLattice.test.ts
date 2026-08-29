import { describe, it, expect } from "vitest";
import {
  cSqrt,
  cx,
  nhSSHBands,
  nhSSHPhase,
  hatanoNelsonPBC,
  hatanoNelsonOBC,
  hnWinding,
  skinProfile,
  skinLocalization,
  ptDimer,
  encircleEP,
  eigenvaluesBraided,
} from "./nhLattice";

const maxImag = (pts: { im: number }[]) => Math.max(...pts.map((p) => Math.abs(p.im)));
const maxReal = (pts: { re: number }[]) => Math.max(...pts.map((p) => Math.abs(p.re)));

describe("complex sqrt", () => {
  it("takes the principal root", () => {
    expect(cSqrt(cx(4, 0)).re).toBeCloseTo(2, 10);
    const i = cSqrt(cx(-1, 0));
    expect(i.re).toBeCloseTo(0, 10);
    expect(Math.abs(i.im)).toBeCloseTo(1, 10);
  });
});

describe("NH-SSH bands", () => {
  it("reduce to real, symmetric bands in the Hermitian limit (γ=0)", () => {
    const bands = nhSSHBands({ t1: 1, t2: 0.5, gamma: 0 }, 200);
    for (const b of bands) {
      expect(Math.abs(b.plus.im)).toBeLessThan(1e-9);
      expect(b.plus.re).toBeCloseTo(-b.minus.re, 10);
    }
  });

  it("close the gap at the Hermitian critical point t1=t2", () => {
    const bands = nhSSHBands({ t1: 1, t2: 1, gamma: 0 }, 400);
    const minGap = Math.min(...bands.map((b) => 2 * Math.hypot(b.plus.re, b.plus.im)));
    expect(minGap).toBeLessThan(1e-2);
  });

  it("develop an imaginary part once non-reciprocity is switched on", () => {
    const bands = nhSSHBands({ t1: 1, t2: 0.5, gamma: 0.8 }, 400);
    expect(maxImag(bands.map((b) => b.plus))).toBeGreaterThan(1e-3);
  });

  it("labels topology by inter- vs intra-cell dominance", () => {
    expect(nhSSHPhase({ t1: 1, t2: 2, gamma: 0 }).phase).toContain("topological");
    expect(nhSSHPhase({ t1: 2, t2: 1, gamma: 0 }).phase).toContain("trivial");
  });
});

describe("Hatano-Nelson", () => {
  it("PBC traces an ellipse: Re half-axis 2t, Im half-axis γ", () => {
    const pts = hatanoNelsonPBC({ t: 1, gamma: 0.5 }, 400);
    expect(maxReal(pts)).toBeCloseTo(2, 2);
    expect(maxImag(pts)).toBeCloseTo(0.5, 2);
  });

  it("OBC collapses to a real line when t² > γ²/4", () => {
    const pts = hatanoNelsonOBC({ t: 1, gamma: 0.5 }, 60);
    expect(maxImag(pts)).toBeLessThan(1e-9);
    expect(maxReal(pts)).toBeGreaterThan(0);
  });

  it("has winding number 1 about an interior energy (⇒ skin effect) when γ≠0", () => {
    // Origin is inside the open ellipse (curve passes through ±2, ±0.6i).
    expect(Math.abs(hnWinding({ t: 1, gamma: 0.6 }))).toBe(1);
    // A point outside the ellipse has zero winding.
    expect(hnWinding({ t: 1, gamma: 0.6 }, { re: 5, im: 0 })).toBe(0);
    // Hermitian limit: spectrum collapses to the real segment, so a base off
    // that segment sees zero winding (no skin effect).
    expect(hnWinding({ t: 1, gamma: 0 }, { re: 0, im: 0.5 })).toBe(0);
  });

  it("skin profile is normalized and edge-localized", () => {
    const prof = skinProfile({ t: 1, gamma: 0.8 }, 50);
    expect(prof.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 8);
    // Asymmetric hopping ⇒ strongly peaked at one end.
    expect(Math.max(...prof)).toBeGreaterThan(prof[Math.floor(prof.length / 2)] * 5);
    expect(skinLocalization({ t: 1, gamma: 0.8 })).toBe("right-edge");
    expect(skinLocalization({ t: 1, gamma: 0 })).toBe("extended");
  });
});

describe("PT exceptional point", () => {
  it("is PT-unbroken (real) below the EP, broken (imaginary) above", () => {
    const below = ptDimer(0.3, 1);
    expect(below.regime).toBe("PT-unbroken");
    expect(Math.abs(below.plus.im)).toBeLessThan(1e-9);

    const above = ptDimer(1.5, 1);
    expect(above.regime).toBe("PT-broken");
    expect(Math.abs(above.plus.re)).toBeLessThan(1e-9);

    expect(ptDimer(1, 1).regime).toBe("exceptional-point");
  });
});

describe("EP encircling", () => {
  it("braids the eigenvalues after one loop (they swap)", () => {
    expect(eigenvaluesBraided(1, 400)).toBe(true);
    const path = encircleEP(1, 4);
    expect(path[0].theta).toBe(0);
    expect(path[path.length - 1].theta).toBeCloseTo(2 * Math.PI, 10);
  });
});
