import { describe, expect, it } from "vitest";
import {
  MILLIONAIRE_TARGET_USD,
  WINDOW_HOURS,
  autoscalePlan,
  buildAutoBootstrap,
  millionaireGap,
} from "./autoBootstrap";

describe("autoBootstrap", () => {
  it("refuses the 72h millionaire from $17.81 stock", () => {
    const gap = millionaireGap(17.81);
    expect(gap.reachableIn72h).toBe(false);
    expect(gap.usdPerHourHonest).toBe(0);
    expect(gap.targetUsd).toBe(MILLIONAIRE_TARGET_USD);
    expect(gap.windowHours).toBe(WINDOW_HOURS);
    expect(gap.multipleNeeded).toBeGreaterThan(50_000);
    expect(gap.usdPerHourNeeded).toBe(roundish(1_000_000 / 72));
    expect(gap.window.remainingMs).toBeGreaterThanOrEqual(0);
    expect(gap.reachableIn72h).toBe(false);
  });

  it("keeps one replica when the operator is empty or the well is the same", () => {
    expect(autoscalePlan({ operatorWei: 0n }).replicas).toBe(1);
    expect(autoscalePlan({ operatorWei: 0n }).scalesYield).toBe(false);
    expect(autoscalePlan({ operatorWei: 10n ** 16n, newLeftoverUsd: 0 }).reason).toBe(
      "same_well_no_new_leftover",
    );
    expect(autoscalePlan({ operatorWei: 10n ** 16n, alreadySwept: true }).reason).toBe("already_swept");
    const scaled = autoscalePlan({ operatorWei: 10n ** 16n, newLeftoverUsd: 12 });
    expect(scaled.replicas).toBeGreaterThan(1);
    expect(scaled.scalesYield).toBe(false);
  });

  it("bootstraps fail-closed and does not mint 137 ETH", () => {
    const report = buildAutoBootstrap({ operatorWei: 0n, live: false });
    expect(report.broadcast).toBe("FAIL_CLOSED");
    expect(report.millionaire.reachableIn72h).toBe(false);
    expect(report.honesty.doesNotMintMillion).toBe(true);
    expect(report.honesty.ghostGalleonNotSpendable).toBe(true);
    expect(report.pipelines).toContain("excal");
    expect(report.pipelines).toContain("vacuum");
    expect(report.pipelines).toContain("skynt-btc");
    expect(report.pipelines).toContain("tetra");
    expect(report.pipelines).toContain("wrap");
  });
});

function roundish(n: number) {
  return Math.round(n * 100) / 100;
}
