import { describe, expect, it } from "vitest";
import { captainsCutFromProfit, planSelfCompound } from "./selfCompound";

describe("selfCompound", () => {
  it("takes 333 bps of real period profit only", () => {
    expect(captainsCutFromProfit(0n)).toBe(0n);
    expect(captainsCutFromProfit(10_000n)).toBe(333n);
    expect(captainsCutFromProfit(137_190_325_000_000_000_000n)).toBeGreaterThan(0n);
  });

  it("reinvests leftover minus one transfer reserve", () => {
    const plan = planSelfCompound({
      extractableWei: 7_000_000_000_000_000n,
      sweepFeeWei: 1_000_000_000_000n,
      l1WeiPerGas: 50_000_000n,
    });
    expect(plan.netExtractedWei).toBe(6_999_000_000_000_000n);
    expect(plan.reinvestWei).toBeGreaterThan(0n);
    expect(plan.reinvestWei).toBeLessThan(plan.netExtractedWei);
    expect(plan.selfFunding).toBe(true);
    expect(plan.nextPhase).toBe("deploy_empty");
  });

  it("blocks when nothing extractable", () => {
    const plan = planSelfCompound({
      extractableWei: 0n,
      sweepFeeWei: 1n,
      l1WeiPerGas: 1_000_000_000n,
    });
    expect(plan.selfFunding).toBe(false);
    expect(plan.nextPhase).toBe("blocked");
  });

  it("does not treat 137 ETH title as extractable input", () => {
    const plan = planSelfCompound({
      extractableWei: 6_825_187_493_653_371n,
      sweepFeeWei: 943_024_131_000n,
      l1WeiPerGas: 44_905_911n,
    });
    expect(plan.extractableWei).toBeLessThan(1_000_000_000_000_000_000n);
    expect(plan.selfFunding).toBe(true);
  });
});
