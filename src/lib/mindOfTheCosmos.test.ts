import { describe, expect, it } from "vitest";
import {
  LIQUIDITY_BERTH,
  MIND_PATH,
  compoundIntoLiquidity,
  readVacuumProfit,
  weiStringToEth,
} from "./mindOfTheCosmos";

describe("mindOfTheCosmos", () => {
  it("routes at /mind-of-the-cosmos and docks liquidity at the berth", () => {
    expect(MIND_PATH).toBe("/mind-of-the-cosmos");
    expect(LIQUIDITY_BERTH).toMatch(/^0xc1FDAd/i);
  });

  it("compounds 100% of extracted net into liquidity and excludes 137 ETH", () => {
    const c = compoundIntoLiquidity({ netWei: "7123148111589634", intervalMs: 60_000 });
    expect(c.reinvestEth).toBeCloseTo(c.extractedEth);
    expect(c.reinvestBps).toBe(10_000);
    expect(c.ghostGalleonExcludedEth).toBeGreaterThan(100);
    expect(c.ifRecurringUsdPerDay).toBeGreaterThan(c.reinvestUsd);
  });

  it("reads vacuum profit without inventing balances", () => {
    const p = readVacuumProfit({
      intervalMs: 60_000,
      cycle: 3,
      mode: "dry-run",
      profit: { netWei: "0", netEth: 0, verdict: "UNPROFITABLE" },
    });
    expect(p.netEth).toBe(0);
    expect(p.verdict).toBe("UNPROFITABLE");
    expect(weiStringToEth("0")).toBe(0);
  });
});
