import { describe, expect, it } from "vitest";
import {
  BITCOIN_GENESIS_EPOCH_MS,
  PHI_DRIVE_HZ,
  SCHUMANN_MODES_HZ,
  reflectAt,
  schumannPhases,
} from "./schumannCaduceus";

describe("schumannCaduceus", () => {
  it("carries the canonical modes and the Time Machine OS φ-drive", () => {
    expect(SCHUMANN_MODES_HZ[0]).toBe(7.83);
    expect(PHI_DRIVE_HZ).toEqual([2.991, 7.83, 20.499]);
  });

  it("computes deterministic phases in [0, 2π) for any instant", () => {
    const a = schumannPhases(BITCOIN_GENESIS_EPOCH_MS);
    const b = schumannPhases(BITCOIN_GENESIS_EPOCH_MS);
    expect(a).toEqual(b);
    expect(a).toHaveLength(SCHUMANN_MODES_HZ.length);
    for (const p of a) {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThan(2 * Math.PI);
    }
  });

  it("displaces to genesis by default and to the future on request", () => {
    const genesis = reflectAt("genesis");
    expect(genesis.epochMs).toBe(BITCOIN_GENESIS_EPOCH_MS);
    expect(genesis.iso).toBe("2009-01-03T18:15:05.000Z");
    expect(genesis.displacedFromGenesisDays).toBe(0);

    const future = reflectAt("genesis", Date.UTC(2140, 0, 3, 18, 15, 5));
    expect(future.displacedFromGenesisDays).toBeGreaterThan(47000);
    expect(future.reading.axis).not.toBe(genesis.reading.axis);
  });

  it("is deterministic per (word, moment) — revisiting a moment gives the same reading", () => {
    const t = Date.UTC(1969, 6, 20, 20, 17, 40);
    const a = reflectAt("moon", t);
    const b = reflectAt("moon", t);
    expect(a.reading.axis).toBe(b.reading.axis);
    expect(a.reading.combinedHarmony).toBe(b.reading.combinedHarmony);
    expect(a.schumann.phases).toEqual(b.schumann.phases);
  });

  it("keeps the causality honesty lock", () => {
    const t = reflectAt("time");
    expect(t.honesty.seedNotCausality).toBe(true);
    expect(t.honesty.note).toMatch(/not causality/i);
    expect(t.honesty.note).toMatch(/does not retrieve information from the future/i);
    expect(t.honesty.feedNote).toMatch(/K-index/);
  });
});
