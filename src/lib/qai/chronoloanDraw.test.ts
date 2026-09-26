import { describe, expect, it } from "vitest";
import {
  assessChronoloanDraw,
  bindChronoloanWallet,
  CHRONOLOAN_DAILY_FULL_DRAWS,
  CHRONOLOAN_DAILY_MICRO_DRAWS,
  CHRONOLOAN_DAILY_REGAL_DRAWS,
  chronoloanDailyLimitsLines,
  chronoloanDailyPolicy,
  executeChronoloanDraw,
  type ChronoloanDrawReceipt,
} from "./chronoloanDraw";
import { CANONICAL_BOOTY_ETH } from "../pirateTreasureFunding";
import { computeChronoloanDraw } from "./outerRealm137Collateral";

describe("chronoloanDraw", () => {
  it("binds SKYNT wallet matching user export", () => {
    const w = bindChronoloanWallet();
    expect(w.skyntLedger).toBe("skynt:262067626b978d9ae83188315005847b6b8546b6");
    expect(w.evmPortfolio).toBe("0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A");
    expect(w.balanceEth).toBe(CANONICAL_BOOTY_ETH);
    expect(w.verifiedAgainstExport).toBe(true);
  });

  it("allows 1 full max draw per UTC day", () => {
    const policy = chronoloanDailyPolicy("full");
    expect(policy.maxDrawsPerDay).toBe(CHRONOLOAN_DAILY_FULL_DRAWS);
    expect(policy.amountPerDrawEth).toBeCloseTo(computeChronoloanDraw().maxDrawEth, 6);

    const now = new Date("2026-09-03T22:00:00.000Z");
    const first = executeChronoloanDraw([], { mode: "full", apply: true, now });
    expect(first.applied).toBe(true);

    const second = executeChronoloanDraw(first.status.receipts, { mode: "full", apply: true, now });
    expect(second.applied).toBe(false);
    expect(second.status.blockReason).toMatch(/limit reached/i);
  });

  it("allows 137 micro draws per UTC day", () => {
    const policy = chronoloanDailyPolicy("micro");
    expect(policy.maxDrawsPerDay).toBe(CHRONOLOAN_DAILY_MICRO_DRAWS);

    const now = new Date("2026-09-03T12:00:00.000Z");
    let receipts: ChronoloanDrawReceipt[] = [];

    for (let i = 0; i < 137; i++) {
      const r = executeChronoloanDraw(receipts, { mode: "micro", apply: true, now });
      expect(r.applied).toBe(true);
      receipts = r.status.receipts;
    }

    const blocked = executeChronoloanDraw(receipts, { mode: "micro", apply: true, now });
    expect(blocked.applied).toBe(false);
  });

  it("allows 12 regal draws per UTC day", () => {
    expect(chronoloanDailyPolicy("regal").maxDrawsPerDay).toBe(CHRONOLOAN_DAILY_REGAL_DRAWS);
  });

  it("resets limits on new UTC day", () => {
    const day1 = new Date("2026-09-03T23:00:00.000Z");
    const day2 = new Date("2026-09-04T01:00:00.000Z");
    const first = executeChronoloanDraw([], { mode: "full", apply: true, now: day1 });
    const nextDay = executeChronoloanDraw(first.status.receipts, { mode: "full", apply: true, now: day2 });
    expect(nextDay.applied).toBe(true);
  });

  it("dry-run does not mutate receipt list", () => {
    const dry = executeChronoloanDraw([], { mode: "full", apply: false });
    expect(dry.applied).toBe(false);
    expect(dry.receipt).not.toBeNull();
    expect(dry.status.receipts).toHaveLength(0);
  });

  it("limits lines mention daily counts", () => {
    const text = chronoloanDailyLimitsLines().join("\n");
    expect(text).toMatch(/1×\/day/);
    expect(text).toMatch(/137×\/day/);
    expect(text).toMatch(/12×\/day/);
  });
});
