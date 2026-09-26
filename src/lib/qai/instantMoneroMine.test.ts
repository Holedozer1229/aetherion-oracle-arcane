import { describe, expect, it } from "vitest";
import {
  buildInstantMineArtifact,
  buildInstantMinePlan,
  estimateFirstShareMinutes,
  isValidMoneroWallet,
  validateInstantMineWallet,
} from "./instantMoneroMine";

const SAMPLE =
  "47CWEnVq9pXMVaeq2Hig8aTFhkwfKsQi3UsnoEA8g2TdTSgLovCG9PJF8bWmuyab8E321p8YjsUkFPYRN5SW6jiD54W6g6y";

describe("instantMoneroMine", () => {
  it("rejects placeholder wallet", () => {
    const r = validateInstantMineWallet("4YourMoneroPrimaryAddressHere");
    expect(r.ok).toBe(false);
  });

  it("accepts valid monero address format", () => {
    expect(isValidMoneroWallet(SAMPLE)).toBe(true);
    expect(validateInstantMineWallet(SAMPLE).ok).toBe(true);
  });

  it("estimates first share time from hashrate", () => {
    const m = estimateFirstShareMinutes(500);
    expect(m).not.toBeNull();
    expect(m!).toBeGreaterThan(0);
  });

  it("builds instant mine artifact with honesty rails", () => {
    const a = buildInstantMineArtifact({ wallet: SAMPLE });
    expect(a.honesty.notInstant.length).toBeGreaterThan(0);
    expect(a.commands.dashboard).toContain("moneroocean.stream");
  });

  it("plan includes thread count below full cores", () => {
    const p = buildInstantMinePlan({ wallet: SAMPLE, cpuCores: 4, reserveCores: 1 });
    expect(p.threadCount).toBe(3);
  });
});
