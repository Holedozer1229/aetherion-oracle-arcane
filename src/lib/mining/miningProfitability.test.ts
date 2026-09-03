import { describe, expect, it } from "vitest";
import {
  rankPoolsByProfitability,
  buildPoolFailoverList,
  estimateProfitability,
  breakEvenHashrate,
  buildMiningProfitabilityDashboard,
  shouldFailoverPool,
  rotatePoolFailover,
  MONERO_POOL_CATALOG,
  MINING_PROFITABILITY_HONESTY,
} from "./miningProfitability";

describe("miningProfitability", () => {
  it("catalog includes MoneroOcean, SupportXMR, and 2miners", () => {
    const ids = MONERO_POOL_CATALOG.map((p) => p.id);
    expect(ids).toContain("moneroocean");
    expect(ids).toContain("supportxmr");
    expect(ids).toContain("2miners");
  });

  it("ranks MoneroOcean first on high network hash (0% fee)", () => {
    const ranked = rankPoolsByProfitability({ networkHashRate: 6e9 });
    expect(ranked[0]!.id).toBe("moneroocean");
    expect(ranked[0]!.feePct).toBe(0);
  });

  it("respects MONERO_POOL override", () => {
    const ranked = rankPoolsByProfitability({ override: "xmr.2miners.com:443" });
    expect(ranked[0]!.id).toBe("2miners");
    expect(ranked).toHaveLength(1);
  });

  it("builds failover list with max pools", () => {
    const list = buildPoolFailoverList({ networkHashRate: 1e9, maxPools: 3 });
    expect(list.length).toBe(3);
    expect(list[0]!.rank).toBe(1);
    expect(list[1]!.rank).toBe(2);
  });

  it("estimates daily/weekly/monthly XMR honestly", () => {
    const est = estimateProfitability({
      hashrateHps: 1600,
      networkHashRate: 6e9,
      poolFeePct: 0,
      poolId: "moneroocean",
    });
    expect(est.netDailyXmr).toBeGreaterThan(0);
    expect(est.netWeeklyXmr).toBeCloseTo(est.netDailyXmr * 7, 10);
    expect(est.netMonthlyXmr).toBeCloseTo(est.netDailyXmr * 30, 10);
    expect(est.networkSharePct).toBeGreaterThan(0);
  });

  it("applies pool fee to net estimate", () => {
    const zeroFee = estimateProfitability({
      hashrateHps: 1600,
      networkHashRate: 6e9,
      poolFeePct: 0,
    });
    const onePct = estimateProfitability({
      hashrateHps: 1600,
      networkHashRate: 6e9,
      poolFeePct: 1,
    });
    expect(onePct.netDailyXmr).toBeLessThan(zeroFee.netDailyXmr);
  });

  it("computes break-even hashrate from electricity cost", () => {
    const be = breakEvenHashrate({
      networkHashRate: 6e9,
      dailyElectricityUsd: 0.5,
      xmrUsdPrice: 160,
      poolFeePct: 0,
    });
    expect(be).toBeGreaterThan(1000);
    expect(be).toBeLessThan(1e9);
  });

  it("builds profitability dashboard artifact", () => {
    const dash = buildMiningProfitabilityDashboard({
      hashrateHps: 1640,
      networkHashRate: 6e9,
      cpuThreads: 4,
      cpuCores: 4,
      sharesAccepted: 5,
      poolConnected: true,
      activePoolId: "moneroocean",
      dailyElectricityUsd: 0.3,
      xmrUsdPrice: 160,
    });
    expect(dash.kind).toBe("mining-profitability");
    expect(dash.honesty).toBe(MINING_PROFITABILITY_HONESTY);
    expect(dash.estimate?.netDailyXmr).toBeGreaterThan(0);
    expect(dash.pools.length).toBeGreaterThanOrEqual(3);
    expect(dash.breakEven.breakEvenHashrateHps).toBeGreaterThan(0);
  });

  it("detects pool disconnect from log lines", () => {
    expect(shouldFailoverPool(["connection refused by pool"])).toBe(true);
    expect(shouldFailoverPool(["cpu accepted (1/0) diff 1000"])).toBe(false);
  });

  it("rotates pool failover order", () => {
    const ranked = buildPoolFailoverList({ networkHashRate: 1e9, maxPools: 3 });
    const rotated = rotatePoolFailover(ranked[0]!.id, ranked);
    expect(rotated[0]!.id).toBe(ranked[1]!.id);
    expect(rotated[rotated.length - 1]!.id).toBe(ranked[0]!.id);
  });
});
