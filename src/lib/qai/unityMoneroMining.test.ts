import { describe, expect, it } from "vitest";
import {
  buildUnityMoneroBoost,
  buildUnityThreadPlan,
  buildUnityXmrigConfig,
  computeUnityMiningLanes,
  estimateDailyXmr,
  unityLaneRawWeight,
  xmrigConfigForDisk,
} from "./unityMoneroMining";
import { verifyUnityField } from "./unityField";

describe("unityMoneroMining", () => {
  it("computes six normalized unity lanes at x=1", () => {
    const lanes = computeUnityMiningLanes(1, 0, 0);
    expect(lanes).toHaveLength(6);
    const sum = lanes.reduce((s, l) => s + l.weight, 0);
    expect(sum).toBeCloseTo(1, 3);
    expect(lanes.some((l) => l.marked)).toBe(true);
  });

  it("lane weights are positive at unity anchor", () => {
    for (let lane = 0; lane < 6; lane++) {
      expect(unityLaneRawWeight(lane, 1, 0, 0)).toBeGreaterThan(0);
    }
  });

  it("thread plan respects core reserve on 4-core VM", () => {
    const lanes = computeUnityMiningLanes();
    const plan = buildUnityThreadPlan({ lanes, cpuCores: 4, reserveCores: 1 });
    expect(plan.length).toBe(3);
    expect(new Set(plan.map((t) => t.affinity)).size).toBe(plan.length);
    expect(plan[0]!.weight).toBeGreaterThanOrEqual(plan.at(-1)!.weight);
  });

  it("builds valid xmrig rx config", () => {
    const lanes = computeUnityMiningLanes();
    const plan = buildUnityThreadPlan({ lanes, cpuCores: 4, reserveCores: 1 });
    const artifact = buildUnityMoneroBoost({ wallet: "4TestWallet", cpuCores: 4 });
    const cfg = buildUnityXmrigConfig({
      wallet: "4TestWallet",
      lanes,
      threadPlan: plan,
      seal: {
        digest: artifact.seal.merkabaDigestHex,
        pass: artifact.seal.workerPassField,
        agent: artifact.seal.userAgent,
      },
    });
    const disk = xmrigConfigForDisk(cfg);
    expect(disk.cpu.rx.length).toBe(3);
    expect(disk.pools[0]?.algo).toBe("rx/0");
    expect(disk.pools[0]?.pass).toContain("unity=");
  });

  it("artifact binds unity verification", () => {
    const a = buildUnityMoneroBoost({ wallet: "4Test", cpuCores: 4 });
    expect(a.unity.unityHolds).toBe(true);
    expect(a.honesty.randomXUnchanged).toBe(true);
    expect(a.honesty.unityBreaksRx0).toBe(false);
  });

  it("estimateDailyXmr scales with hashrate share", () => {
    const low = estimateDailyXmr(500, 5_000_000_000);
    const high = estimateDailyXmr(1000, 5_000_000_000);
    expect(high).toBeGreaterThan(low);
  });
});
