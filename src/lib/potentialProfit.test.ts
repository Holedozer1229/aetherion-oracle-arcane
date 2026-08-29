import { describe, expect, it } from "vitest";
import {
  calculatePotentialProfit,
  LATTICE_MOON_PRESET,
  OVERNIGHT_CARD_DEFAULTS,
} from "./potentialProfit";
import { founderMrrProjection, bountySignupProjection } from "./overnightVelocity";

describe("calculatePotentialProfit", () => {
  it("matches overnight velocity card math", () => {
    const p = calculatePotentialProfit({
      founderSeats: OVERNIGHT_CARD_DEFAULTS.foundersTen,
      bountyClicks: OVERNIGHT_CARD_DEFAULTS.bountyClicks,
    });

    expect(p.founderMrrMonthly).toBe(founderMrrProjection(10));
    expect(p.founderMrrMonthly).toBe(59.9);
    expect(p.bountyMrrMonthly).toBe(bountySignupProjection(100));
    expect(p.bountyMrrMonthly).toBe(47.92);
    expect(p.recurringMonthly).toBe(107.82);
  });

  it("stacks founder MRR with lattice moon preset year-one fees", () => {
    const p = calculatePotentialProfit({
      founderSeats: OVERNIGHT_CARD_DEFAULTS.foundersFifty,
      bountyClicks: 0,
      moonshot: LATTICE_MOON_PRESET,
    });

    expect(p.founderMrrMonthly).toBe(299.5);
    expect(p.latticeFeesYearlySol).toBeCloseTo(273_750, 0);
    expect(p.latticeFeesYearlyUsd).toBeCloseTo(41_062_500, 0);
    expect(p.yearOneUsdIllustrative).toBeCloseTo(41_066_094, 0);
  });

  it("full stack: 500 founders + moon lattice + bounty", () => {
    const p = calculatePotentialProfit({
      founderSeats: 500,
      bountyClicks: 1_000,
      bountyConvertRate: 0.1,
      moonshot: LATTICE_MOON_PRESET,
    });

    expect(p.founderMrrMonthly).toBe(2995);
    expect(p.bountyMrrMonthly).toBe(599);
    expect(p.recurringMonthly).toBe(3594);
    expect(p.yearOneUsdIllustrative).toBeGreaterThan(41_000_000);
  });
});
