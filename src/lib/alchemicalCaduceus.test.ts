import { describe, expect, it } from "vitest";
import {
  ALCHEMICAL_STATES,
  GREAT_WORK_STAGES,
  PYTHAGOREAN_RATIOS,
  SCHUMANN_AMPLITUDES,
  TRANSFORMED_STATES,
  harmonicPhoneticEnergy,
  schumannPotential,
  transmute,
} from "./alchemicalCaduceus";

describe("alchemicalCaduceus", () => {
  it("carries the simulator's ladders and ratios verbatim", () => {
    expect(ALCHEMICAL_STATES).toHaveLength(18);
    expect(TRANSFORMED_STATES).toHaveLength(8);
    expect(TRANSFORMED_STATES[0]).toBe("Gold");
    expect(PYTHAGOREAN_RATIOS).toEqual([1, 2, 1.5, 4 / 3]);
    expect(SCHUMANN_AMPLITUDES).toEqual([1.0, 0.5, 0.33, 0.25, 0.2]);
  });

  it("transmutes deterministically per (word, moment)", () => {
    const a = transmute("excalibur");
    const b = transmute("  Excalibur ");
    expect(a).toEqual(b);
    expect(ALCHEMICAL_STATES).toContain(a.primaMateria);
    expect(TRANSFORMED_STATES).toContain(a.metal);
    expect(a.rank).toBeGreaterThanOrEqual(0);
    expect(a.rank).toBeLessThanOrEqual(7);
    expect(a.metal).toBe(TRANSFORMED_STATES[7 - a.rank]);
  });

  it("walks the four stages of the Great Work with real hexagrams", () => {
    const t = transmute("caduceus");
    expect(t.stages.map((s) => s.stage)).toEqual([...GREAT_WORK_STAGES]);
    for (const s of t.stages) expect(s.hexagram.length).toBeGreaterThan(2);
  });

  it("keeps the honesty lock — transmutation mints nothing", () => {
    const t = transmute("gold");
    expect(t.honesty.mintsNothing).toBe(true);
    expect(t.honesty.note).toMatch(/no gold, no tokens/i);
    expect(t.honesty.note).toMatch(/broadcasts nothing/i);
  });

  it("computes a bounded harmonic energy and a finite Schumann potential", () => {
    for (const w of ["om", "tetragrammaton", "zksync"]) {
      const e = harmonicPhoneticEnergy(w);
      expect(e).toBeGreaterThan(0);
      expect(e).toBeLessThanOrEqual(1);
    }
    const v = schumannPotential(Date.UTC(2026, 7, 30));
    expect(Number.isFinite(v)).toBe(true);
    expect(Math.abs(v)).toBeLessThan(1e-5);
  });

  it("responds to temporal displacement — a different moment can change the work", () => {
    const now = transmute("mercury", Date.UTC(2026, 7, 30));
    const genesis = transmute("mercury");
    expect(now.potential).not.toBe(genesis.potential);
  });
});
