import { describe, it, expect } from "vitest";
import {
  protocolTakeSol,
  roundTripProtocolTake,
  minRoundTripFeePct,
  MAX_EXTRACTION,
} from "./maxExtraction";

describe("maxExtraction", () => {
  it("takes 1% of volume at the cap", () => {
    expect(protocolTakeSol(1_000)).toBe(10);
    expect(protocolTakeSol(0)).toBe(0);
  });

  it("round-trip take is two fees at the same cap", () => {
    expect(roundTripProtocolTake(1_000)).toBe(20);
  });

  it("reports minimum two-swap fee leakage just under 2%", () => {
    expect(minRoundTripFeePct()).toBeGreaterThan(1.98);
    expect(minRoundTripFeePct()).toBeLessThan(2.01);
    expect(MAX_EXTRACTION.feePercent).toBe(1);
  });
});
