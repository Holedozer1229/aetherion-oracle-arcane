import { describe, it, expect } from "vitest";
import {
  DEFAULT_CURVE,
  DEFAULT_P0,
  DEFAULT_N,
  MIN_N,
  MAX_N,
  PROTOCOL_FEE_BPS,
  INTENDED_FEE_BPS,
  BPS_DENOM,
  clampN,
  spotPrice,
  integralSol,
  tokensForSol,
  quoteBuy,
  quoteSell,
  roundTrip,
  effectiveBuyPrice,
  effectiveSellPrice,
  CURVE_PRESETS,
  sampleCurve,
} from "./customBondingCurve";

const curve = { ...DEFAULT_CURVE };

describe("customBondingCurve", () => {
  it("spots P(s) = P0 (1 + s/S)^n at the default position", () => {
    const expected = DEFAULT_P0 * Math.pow(1 + curve.sold / curve.scale, DEFAULT_N);
    expect(spotPrice(curve)).toBeCloseTo(expected, 12);
  });

  it("clamps curvature into [0, 3]", () => {
    expect(clampN(-2)).toBe(MIN_N);
    expect(clampN(99)).toBe(MAX_N);
    expect(clampN(1.5)).toBe(1.5);
  });

  it("n = 0 is a flat price: integral is P0 · Δs and buy has no impact", () => {
    const flat = { ...curve, n: 0 };
    expect(spotPrice(flat)).toBeCloseTo(DEFAULT_P0, 12);
    expect(integralSol(0, 1000, flat)).toBeCloseTo(DEFAULT_P0 * 1000, 12);
    const buy = quoteBuy(10, flat, 0);
    expect(buy.priceImpactPct).toBeCloseTo(0, 8);
    expect(buy.tokensOut).toBeCloseTo(10 / DEFAULT_P0, 6);
  });

  it("inverts the integral: tokensForSol then integralSol recovers the SOL", () => {
    const sol = 7.5;
    const tokens = tokensForSol(sol, curve);
    const paid = integralSol(curve.sold, curve.sold + tokens, curve);
    expect(paid).toBeCloseTo(sol, 8);
  });

  it("buy without a fee then sell recovers the input (closed two-way)", () => {
    const { recovered, leakedPct, buy } = roundTrip(5, curve, 0);
    expect(buy.tokensOut).toBeGreaterThan(0);
    expect(recovered).toBeCloseTo(5, 6);
    expect(Math.abs(leakedPct)).toBeLessThan(0.01);
  });

  it("quotes a two-way buy that moves the spot up", () => {
    const before = spotPrice(curve);
    const q = quoteBuy(10, curve);
    expect(q.tokensOut).toBeGreaterThan(0);
    expect(q.feeSol).toBeCloseTo((10 * PROTOCOL_FEE_BPS) / BPS_DENOM);
    expect(q.priceAfter).toBeGreaterThan(before);
    expect(q.priceImpactPct).toBeGreaterThan(0);
  });

  it("lets the user sell back; exit is open", () => {
    const q = quoteSell(100_000, curve);
    expect(q.solOut).toBeGreaterThan(0);
    expect(q.feeTokens).toBeGreaterThan(0);
    expect(q.priceAfter).toBeLessThan(spotPrice(curve));
  });

  it("will not sell more tokens than are on the curve", () => {
    const thin = { ...curve, sold: 50 };
    const q = quoteSell(10_000, thin, 0);
    expect(q.netTokens).toBeLessThanOrEqual(50);
    expect(q.curve.sold).toBe(0);
  });

  it("round-trip at the 1% cap leaks about two fees plus impact, never the full input", () => {
    const { recovered, leaked, leakedPct, buy } = roundTrip(5, curve);
    expect(buy.tokensOut).toBeGreaterThan(0);
    expect(recovered).toBeGreaterThan(0);
    expect(recovered).toBeLessThan(5);
    expect(leaked).toBeGreaterThan(0);
    expect(leakedPct).toBeGreaterThan(1.9);
    expect(leakedPct).toBeLessThan(5);
  });

  it("steeper n buys fewer tokens for the same SOL", () => {
    const mild = quoteBuy(10, { ...curve, n: 0.5 }, 0);
    const steep = quoteBuy(10, { ...curve, n: 2 }, 0);
    expect(steep.tokensOut).toBeLessThan(mild.tokensOut);
    expect(steep.priceAfter).toBeGreaterThan(mild.priceAfter);
  });

  it("returns zeros for non-positive input", () => {
    expect(quoteBuy(0, curve).tokensOut).toBe(0);
    expect(quoteSell(-1, curve).solOut).toBe(0);
  });

  it("samples a monotone increasing price path", () => {
    const pts = sampleCurve(curve, 32);
    expect(pts.length).toBe(33);
    for (let i = 1; i < pts.length; i++) {
      expect(pts[i].p).toBeGreaterThanOrEqual(pts[i - 1].p);
      expect(pts[i].s).toBeGreaterThan(pts[i - 1].s);
    }
  });

  it("computes average execution prices", () => {
    const buy = quoteBuy(10, curve, 0);
    expect(effectiveBuyPrice(buy.netSol, buy.tokensOut)).toBeCloseTo(buy.netSol / buy.tokensOut, 8);
    const sell = quoteSell(buy.tokensOut, buy.curve, 0);
    expect(effectiveSellPrice(sell.solOut, sell.netTokens)).toBeCloseTo(sell.solOut / sell.netTokens, 8);
  });

  it("exposes three curvature presets", () => {
    expect(CURVE_PRESETS).toHaveLength(3);
    expect(CURVE_PRESETS.map((p) => p.n)).toEqual([0, 1, 2.5]);
  });

  it("intended fee round-trip leaks less than the 1% cap", () => {
    const capped = roundTrip(5, curve, PROTOCOL_FEE_BPS);
    const intended = roundTrip(5, curve, INTENDED_FEE_BPS);
    expect(intended.leakedPct).toBeLessThan(capped.leakedPct);
  });
});
