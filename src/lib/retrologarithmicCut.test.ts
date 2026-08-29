import { describe, expect, it } from "vitest";
import {
  CAPTAINS_CUT_WORD_COUNT,
  computeRetrologDripWei,
  currentUtcDripIndex,
  planRetrologDrips,
  retrologWeightSum,
  validateCaptainsKeyWords,
  DRIPS_PER_UTC_DAY,
} from "./retrologarithmicCut";

describe("retrologarithmicCut", () => {
  const profit = 1_000_000_000_000_000_000n; // 1 ETH pure profit

  it("uses 96 drips per UTC day", () => {
    expect(DRIPS_PER_UTC_DAY).toBe(96);
  });

  it("allocates captain pool across retro-log weights", () => {
    const plans = planRetrologDrips(profit);
    const total = plans.reduce((s, p) => s + p.amountWei, 0n);
    const expectedCaptain = (profit * 333n) / 10_000n;
    expect(total).toBeLessThanOrEqual(expectedCaptain);
    expect(total).toBeGreaterThan(0n);
    expect(plans[0]!.amountWei).toBeGreaterThan(plans[plans.length - 1]!.amountWei);
  });

  it("sums weights for full day", () => {
    expect(retrologWeightSum()).toBeGreaterThan(0);
  });

  it("validates 13-word captain key", () => {
    const phrase = Array.from({ length: CAPTAINS_CUT_WORD_COUNT }, (_, i) => `word${i}`).join(" ");
    expect(validateCaptainsKeyWords(phrase).ok).toBe(true);
    expect(validateCaptainsKeyWords("only twelve words here now").ok).toBe(false);
  });

  it("returns drip index for UTC 15-min slots", () => {
    const noon = new Date("2026-08-29T12:30:00.000Z");
    expect(currentUtcDripIndex(noon)).toBe(50);
    expect(computeRetrologDripWei(profit, 50)).toBeGreaterThan(0n);
  });
});
