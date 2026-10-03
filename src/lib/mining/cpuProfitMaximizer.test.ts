import { describe, expect, it } from "vitest";
import { buildCpuProfitMaxReport, CPU_PROFIT_MAX_HONESTY } from "./cpuProfitMaximizer";

describe("cpuProfitMaximizer", () => {
  it("reports honesty string", () => {
    expect(CPU_PROFIT_MAX_HONESTY).toContain("PoS");
    expect(CPU_PROFIT_MAX_HONESTY).toContain("STX");
  });

  it("ranks Monero as best CPU asset", async () => {
    const report = await buildCpuProfitMaxReport({
      measuredXmrHps: 1400,
      extremeTargetUsd: 10,
      walletConfigured: true,
    });
    expect(report.bestCpuAsset?.asset).toBe("XMR");
    expect(report.ranked.find((a) => a.asset === "ETH")?.mineableOnCpu).toBe(false);
    expect(report.ranked.find((a) => a.asset === "STX")?.mineableOnCpu).toBe(false);
    expect(report.maxMoneroDailyUsd).toBeGreaterThan(0);
    expect(report.gapToExtremeUsd).toBeGreaterThan(0);
    expect(report.hardwareToReachTarget.moneroHashrateKHps).toBeGreaterThan(1);
  });

  it("does not mark VM Monero as extremely profitable at $10/day", async () => {
    const report = await buildCpuProfitMaxReport({
      measuredXmrHps: 1400,
      extremeTargetUsd: 10,
    });
    expect(report.bestCpuAsset?.extremelyProfitable).toBe(false);
  });
});
