import { describe, expect, it } from "vitest";
import { effectiveFeePct, projectMoonshot } from "./volumeMoonshot";

describe("volumeMoonshot", () => {
  it("takes 1% on one-way flow", () => {
    const p = projectMoonshot({ dailySolVolume: 10_000, roundTripShare: 0, solUsd: 100 });
    expect(p.dailySol).toBeCloseTo(100);
    expect(p.yearlySol).toBeCloseTo(36_500);
    expect(p.effectiveFeePct).toBeCloseTo(1);
  });

  it("doubles fee events on full round-trip share", () => {
    const p = projectMoonshot({ dailySolVolume: 1_000, roundTripShare: 1, solUsd: 1 });
    expect(p.dailySol).toBeCloseTo(20);
    expect(effectiveFeePct(1)).toBeCloseTo(2);
  });

  it("blends one-way and round-trip", () => {
    const p = projectMoonshot({ dailySolVolume: 1_000, roundTripShare: 0.5, solUsd: 1 });
    expect(p.dailySol).toBeCloseTo(15);
    expect(effectiveFeePct(0.5)).toBeCloseTo(1.5);
  });
});
