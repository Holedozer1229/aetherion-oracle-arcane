import { describe, it, expect } from "vitest";
import {
  PROTOCOL_FEE_BPS,
  BPS_DENOM,
  PROTOCOL_FEE_PERCENT,
  MAX_PROTOCOL_FEE_BPS,
  MAX_PROTOCOL_FEE_PERCENT,
  INTENDED_FEE_BPS,
  DEFAULT_SOL_RESERVE,
  DEFAULT_WURUU_RESERVE,
  splitFee,
  clampFeeBps,
  quoteBuy,
  quoteSell,
  roundTrip,
  midPrice,
} from "./fairLattice";

const pool = { sol: DEFAULT_SOL_RESERVE, wuruu: DEFAULT_WURUU_RESERVE };

describe("fairLattice", () => {
  it("quotes at the 1% maximum allowable extraction", () => {
    expect(PROTOCOL_FEE_BPS).toBe(MAX_PROTOCOL_FEE_BPS);
    expect(PROTOCOL_FEE_PERCENT).toBeCloseTo(1, 6);
    expect(MAX_PROTOCOL_FEE_PERCENT).toBe(1);
    const { fee, net } = splitFee(1_000_000);
    expect(fee).toBe(10_000);
    expect(net).toBe(990_000);
  });

  it("clamps any fee above 1% and keeps the aesthetic 0.3058% below the cap", () => {
    expect(INTENDED_FEE_BPS).toBe(3058);
    expect(INTENDED_FEE_BPS).toBeLessThan(MAX_PROTOCOL_FEE_BPS);
    expect(clampFeeBps(50_000)).toBe(MAX_PROTOCOL_FEE_BPS);
    expect(splitFee(1_000_000, 50_000).fee).toBe(10_000);
  });

  it("quotes a two-way buy that moves the mid price up", () => {
    const before = midPrice(pool);
    const q = quoteBuy(10, pool);
    expect(q.wuruuOut).toBeGreaterThan(0);
    expect(q.feeSol).toBeCloseTo(10 * PROTOCOL_FEE_BPS / BPS_DENOM);
    expect(q.priceAfter).toBeGreaterThan(before);
    expect(q.priceImpactPct).toBeGreaterThan(0);
  });

  it("lets the user sell back (exit is open)", () => {
    const q = quoteSell(100_000, pool);
    expect(q.solOut).toBeGreaterThan(0);
    expect(q.feeWuruu).toBeGreaterThan(0);
    expect(q.priceAfter).toBeLessThan(midPrice(pool));
  });

  it("round-trip leaks about two fees plus impact, never the full input", () => {
    const { recovered, leaked, leakedPct, buy } = roundTrip(5, pool);
    expect(buy.wuruuOut).toBeGreaterThan(0);
    expect(recovered).toBeGreaterThan(0);
    expect(recovered).toBeLessThan(5);
    expect(leaked).toBeGreaterThan(0);
    // Two 1% fees ≈ 2%, plus tiny impact on 5 SOL vs 1000 reserve.
    expect(leakedPct).toBeGreaterThan(1.9);
    expect(leakedPct).toBeLessThan(4);
  });

  it("returns zeros for non-positive input", () => {
    expect(quoteBuy(0, pool).wuruuOut).toBe(0);
    expect(quoteSell(-1, pool).solOut).toBe(0);
    expect(splitFee(0).fee).toBe(0);
  });
});
