import { describe, expect, it } from "vitest";
import {
  LOG_DUST_BASE,
  LOG_DUST_FLOOR_WEI,
  LOG_DUST_MARGINAL_THRESHOLD,
  buildLogExtractionPlan,
  buildLogRecoveryCurve,
  buildLogScaleSection,
  logExpectedValueScore,
  logPassYieldWei,
  marginalLogGain,
  log1pRatio,
} from "./logDustScale";
import { CANONICAL_BOOTY_ETH } from "./pirateTreasureFunding";
import { LAST_VACUUM_NET_WEI } from "./engineSelfFund";

describe("logDustScale", () => {
  const stockWei = BigInt(LAST_VACUUM_NET_WEI); // ~0.007123 ETH
  const gasWei = 21_000n * 45_183_004n; // one L1 transfer

  it("computes log1p ratio for micro dust", () => {
    expect(log1pRatio(stockWei)).toBeGreaterThan(0);
    expect(log1pRatio(0n)).toBe(0);
  });

  it("yields diminishing per-pass amounts", () => {
    const y1 = logPassYieldWei(stockWei, 1);
    const y2 = logPassYieldWei(stockWei, 2);
    expect(y1).toBeGreaterThan(0n);
    expect(y2).toBeLessThan(y1);
  });

  it("never exceeds remaining dust on a single pass", () => {
    const y = logPassYieldWei(stockWei, 1);
    expect(y).toBeLessThanOrEqual(stockWei);
  });

  it("ranks paths by log expected value", () => {
    const zk = logExpectedValueScore(0.006);
    const skynt = logExpectedValueScore(0.00015);
    expect(zk).toBeGreaterThan(skynt);
  });

  it("builds multi-pass plan capped at initial stock", () => {
    const plan = buildLogExtractionPlan({
      initialDustWei: stockWei,
      gasPerPassWei: gasWei,
    });
    expect(plan.passes.length).toBeGreaterThan(0);
    expect(plan.totalYieldEth).toBeLessThanOrEqual(plan.initialDustEth);
    expect(plan.honesty.doesNotMint137Eth).toBe(true);
    expect(plan.honesty.proofLedgerExcludedEth).toBe(CANONICAL_BOOTY_ETH);
  });

  it("stops when marginal log gain falls below threshold", () => {
    const plan = buildLogExtractionPlan({
      initialDustWei: stockWei,
      gasPerPassWei: gasWei,
      marginalThreshold: LOG_DUST_MARGINAL_THRESHOLD,
    });
    const last = plan.passes[plan.passes.length - 1];
    if (plan.stoppedBecause === "marginal_below_threshold" && last) {
      expect(last.marginalLogGain).toBeLessThan(LOG_DUST_MARGINAL_THRESHOLD);
    }
    expect(["marginal_below_threshold", "dust_exhausted", "max_passes"]).toContain(plan.stoppedBecause);
  });

  it("returns empty plan for zero dust", () => {
    const plan = buildLogExtractionPlan({ initialDustWei: 0n });
    expect(plan.passes).toHaveLength(0);
    expect(plan.stoppedBecause).toBe("no_dust");
  });

  it("marginal log gain decreases across passes", () => {
    const y1 = 1_000_000_000_000n;
    const y2 = 500_000_000_000n;
    expect(marginalLogGain(y2, y1)).toBeLessThan(marginalLogGain(y1, 0n));
  });

  it("builds recovery curve with honest projection", () => {
    const curve = buildLogRecoveryCurve({
      paths: [
        { id: "zksync-vault-withdraw", netEth: 0.0066, recoverableToday: true, category: "l2_eth" },
        { id: "vacuum-one-shot", netEth: 0.0071, recoverableToday: true, category: "l1_eth" },
        { id: "proof-ledger-137", netEth: 0, category: "evidence_only" },
      ],
      aggregateDustWei: stockWei,
      gasPerPassWei: gasWei,
      ethUsd: 2500,
    });
    expect(curve.pathScores.length).toBe(2);
    expect(curve.honesty.doesNotUnlock137Eth).toBe(true);
    expect(curve.projectedTotalEth).toBeLessThanOrEqual(curve.aggregateInitialEth);
    expect(curve.projectedTotalUsd).toBeLessThan(200);
  });

  it("builds logScale section with documented formula", () => {
    const section = buildLogScaleSection({
      paths: [{ id: "vacuum-one-shot", netEth: 0.007, recoverableToday: true, category: "l1_eth" }],
      aggregateDustWei: stockWei,
      gasPerPassWei: gasWei,
    });
    expect(section.version).toBe("1.0.0");
    expect(section.constants.base).toBe(LOG_DUST_BASE);
    expect(section.formula).toMatch(/ln\(1\+R\/f\)/);
    expect(section.recoveryCurve.multiPassPlan.passes.length).toBeGreaterThan(0);
  });

  it("does not project anywhere near 137 ETH", () => {
    const plan = buildLogExtractionPlan({
      initialDustWei: stockWei,
      gasPerPassWei: gasWei,
    });
    expect(plan.totalYieldEth).toBeLessThan(0.1);
    expect(plan.totalYieldEth).toBeLessThan(CANONICAL_BOOTY_ETH);
  });
});
