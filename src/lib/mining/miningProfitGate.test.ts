import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  loadMiningProfitGateConfig,
  shouldMine,
  estimateBtcDaily,
  formatHashrate,
  breakEvenMoneroHashrateForUsd,
  assessMiningProfitGate,
  MINING_PROFIT_GATE_HONESTY,
} from "./miningProfitGate";

describe("miningProfitGate", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("loads config defaults", () => {
    const cfg = loadMiningProfitGateConfig({});
    expect(cfg.minDailyUsd).toBe(1.0);
    expect(cfg.autoStop).toBe(false);
    expect(cfg.force).toBe(false);
  });

  it("respects env overrides", () => {
    const cfg = loadMiningProfitGateConfig({
      MINING_MIN_DAILY_USD: "0.50",
      MINING_AUTO_STOP: "1",
      MINING_FORCE: "1",
      MINING_MIN_HASHRATE_HPS: "1000",
      XMR_USD_PRICE: "200",
    });
    expect(cfg.minDailyUsd).toBe(0.5);
    expect(cfg.autoStop).toBe(true);
    expect(cfg.force).toBe(true);
    expect(cfg.minHashrateHps).toBe(1000);
    expect(cfg.xmrUsdPrice).toBe(200);
  });

  it("shouldMine rejects below threshold", () => {
    const config = loadMiningProfitGateConfig({ MINING_MIN_DAILY_USD: "1.00" });
    const v = shouldMine("monero-randomx", {
      config,
      estimatedDailyUsd: 0.016,
      estimatedDailyXmr: 0.0001,
      hashrateHps: 1600,
    });
    expect(v.worthwhile).toBe(false);
    expect(v.reason).toContain("0.0160");
    expect(v.recommendation).toContain("hobby");
  });

  it("shouldMine accepts above threshold", () => {
    const config = loadMiningProfitGateConfig({ MINING_MIN_DAILY_USD: "0.01" });
    const v = shouldMine("monero-randomx", {
      config,
      estimatedDailyUsd: 0.016,
      hashrateHps: 1600,
    });
    expect(v.worthwhile).toBe(true);
  });

  it("MINING_FORCE overrides unprofitable", () => {
    const config = loadMiningProfitGateConfig({
      MINING_MIN_DAILY_USD: "1.00",
      MINING_FORCE: "1",
    });
    const v = shouldMine("monero-randomx", {
      config,
      estimatedDailyUsd: 0.001,
      hashrateHps: 100,
    });
    expect(v.worthwhile).toBe(true);
    expect(v.forced).toBe(true);
  });

  it("learning networks flagged but not worthwhile", () => {
    const config = loadMiningProfitGateConfig({ MINING_MIN_DAILY_USD: "1.00" });
    const v = shouldMine("bitcoin-signet", {
      config,
      estimatedDailyUsd: 0,
      hashrateHps: 500_000,
      learningOk: true,
    });
    expect(v.worthwhile).toBe(false);
    expect(v.learningOk).toBe(true);
    expect(v.recommendation).toContain("learning");
  });

  it("mainnet BTC CPU ≈ $0", () => {
    const dailyBtc = estimateBtcDaily({
      hashrateHps: 500_000,
      networkHashRateHps: 600e18,
    });
    expect(dailyBtc).toBeLessThan(1e-12);
    const dailyUsd = dailyBtc * 95000;
    expect(dailyUsd).toBeLessThan(0.0001);
  });

  it("formatHashrate handles EH and kH", () => {
    expect(formatHashrate(600e18)).toContain("EH/s");
    expect(formatHashrate(1573)).toContain("kH/s");
  });

  it("breakEvenMoneroHashrateForUsd scales with target", () => {
    const hps = breakEvenMoneroHashrateForUsd({
      targetDailyUsd: 1,
      networkHashRate: 6e9,
      xmrUsdPrice: 160,
    });
    expect(hps).toBeGreaterThan(50_000);
    expect(Number.isFinite(hps)).toBe(true);
  });

  it("assessMiningProfitGate returns IDLE on low VM hashrate", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes("xmrchain.net")) {
        return {
          ok: true,
          json: async () => ({ data: { height: 3750000, difficulty: 1, hash_rate: 6e9 } }),
        } as Response;
      }
      if (u.includes("coingecko") && u.includes("monero")) {
        return { ok: true, json: async () => ({ monero: { usd: 160 } }) } as Response;
      }
      if (u.includes("coingecko") && u.includes("bitcoin")) {
        return { ok: true, json: async () => ({ bitcoin: { usd: 95000 } }) } as Response;
      }
      if (u.includes("mempool.space")) {
        return {
          ok: true,
          json: async () => ({ currentHashrate: 600e18 }),
        } as Response;
      }
      return { ok: false } as Response;
    });

    const status = await assessMiningProfitGate({
      config: loadMiningProfitGateConfig({ MINING_MIN_DAILY_USD: "1.00" }),
      moneroHashrateHps: 1600,
      btcHashrateHps: 500_000,
    });

    expect(status.kind).toBe("mining-profit-gate");
    expect(status.honesty).toBe(MINING_PROFIT_GATE_HONESTY);
    expect(status.verdict).toBe("IDLE");
    expect(status.activeMiner).toBe("IDLE");
    expect(status.bestWorthwhile).toBeNull();
    expect(status.ranked[0]!.coinId).toBe("monero-randomx");
    expect(status.ranked.find((c) => c.coinId === "monero-randomx")!.worthwhile).toBe(false);
    expect(status.actions.moneroDaemon).toBe("SKIP_UNPROFITABLE");
  });

  it("assessMiningProfitGate picks monero when threshold lowered", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      const u = String(url);
      if (u.includes("xmrchain.net")) {
        return {
          ok: true,
          json: async () => ({ data: { height: 3750000, difficulty: 1, hash_rate: 6e9 } }),
        } as Response;
      }
      if (u.includes("coingecko") && u.includes("monero")) {
        return { ok: true, json: async () => ({ monero: { usd: 160 } }) } as Response;
      }
      if (u.includes("coingecko") && u.includes("bitcoin")) {
        return { ok: true, json: async () => ({ bitcoin: { usd: 95000 } }) } as Response;
      }
      if (u.includes("mempool.space")) {
        return { ok: true, json: async () => ({ currentHashrate: 600e18 }) } as Response;
      }
      return { ok: false } as Response;
    });

    const status = await assessMiningProfitGate({
      config: loadMiningProfitGateConfig({ MINING_MIN_DAILY_USD: "0.01" }),
      moneroHashrateHps: 1600,
      btcHashrateHps: 500_000,
    });

    expect(status.verdict).toBe("WORTHWHILE");
    expect(status.activeMiner).toBe("monero-randomx");
    expect(status.bestWorthwhile?.coinId).toBe("monero-randomx");
  });
});
