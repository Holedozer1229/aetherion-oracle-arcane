import { describe, expect, it } from "vitest";
import {
  buildSteadyIncomePlan,
  estimateExcalBlocksPerDay,
  defaultSteadyIncomeThresholdUsd,
  TYPICAL_XMR_POOL_MIN_PAYOUT,
} from "./steadyIncomeMining";

describe("steadyIncomeMining", () => {
  it("default threshold is small income friendly", () => {
    expect(defaultSteadyIncomeThresholdUsd()).toBeLessThanOrEqual(0.05);
  });

  it("estimateExcalBlocksPerDay is positive", () => {
    expect(estimateExcalBlocksPerDay(50_000)).toBeGreaterThan(0);
  });

  it("buildSteadyIncomePlan returns ranked tokens", async () => {
    const plan = await buildSteadyIncomePlan({
      moneroHashrateHps: 1400,
      minDailyUsd: 0.03,
      walletConfigured: true,
    });
    expect(plan.ranked.length).toBeGreaterThan(0);
    expect(plan.bestRealMoney?.id).toBe("monero-randomx");
    expect(plan.projections.dailyUsd).toBeGreaterThan(0);
    expect(plan.projections.daysToFirstXmrPayout).toBeGreaterThan(0);
  });

  it("pool min payout constant is reasonable", () => {
    expect(TYPICAL_XMR_POOL_MIN_PAYOUT).toBeGreaterThan(0);
    expect(TYPICAL_XMR_POOL_MIN_PAYOUT).toBeLessThan(0.1);
  });
});
