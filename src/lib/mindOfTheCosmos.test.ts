import { describe, expect, it } from "vitest";
import { ETH_USD_ORACLE } from "./pirateTreasureFunding";
import {
  GAS_TANK_BPS,
  LIQUIDITY_BERTH,
  MIND_FLYWHEEL_PATH,
  MIND_PATH,
  MIND_SELF_FUND_PATH,
  compoundIntoLiquidity,
  MIND_ARTIFICIAL_PATH,
  cosmosArtificialDust,
  cosmosFlywheel,
  cosmosSelfFund,
  engineSelfFundPerDay,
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

  it("self-funds $17.81 once then $0/day — cycles do not multiply the well", () => {
    expect(ETH_USD_ORACLE).toBe(2500);
    expect(MIND_SELF_FUND_PATH).toBe("/treasure/engine-self-fund-day.json");
    const a = cosmosSelfFund();
    const b = engineSelfFundPerDay({ netWei: a.pileWei, dryRunCycles: 8 });
    expect(a.usdPerDryRun).toBe(17.81);
    expect(b.usdPerDryRun).toBe(a.usdPerDryRun);
    expect(a.honest.usdPerDayAfterSweep).toBe(0);
    expect(a.hypotheticalIfRecurring.labeled).toBe("hypothetical");
    expect(a.sameWell).toBe(true);
  });

  it("wires the uncharted flywheel: gas tank then berth, honest $0/day", () => {
    expect(MIND_FLYWHEEL_PATH).toBe("/treasure/uncharted-dust-flywheel.json");
    expect(GAS_TANK_BPS).toBe(1_500);
    const fly = cosmosFlywheel();
    expect(fly.usdPerDryRun).toBe(17.81);
    expect(fly.honest.usdPerDayAfterSweep).toBe(0);
    expect(fly.split.destination).toBe(LIQUIDITY_BERTH);
    expect(Number(fly.split.tankWei) + Number(fly.split.berthWei)).toBe(Number(fly.extractableWei));
    expect(fly.split.gasTankBps).toBe(1_500);
  });

  it("forges artificial crumbs from the same well and never counts phantoms", () => {
    expect(MIND_ARTIFICIAL_PATH).toBe("/treasure/artificial-dust.json");
    const mill = cosmosArtificialDust();
    expect(mill.maybe).toBe(true);
    expect(mill.extractableUsd).toBe(17.81);
    expect(mill.honesty.usdPerDayAfterSweep).toBe(0);
    expect(mill.honesty.phantomNeverExtractable).toBe(true);
    expect(mill.phantom.every((c) => !c.countsAsProfit)).toBe(true);
  });
});
