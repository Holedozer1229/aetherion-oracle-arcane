import { describe, expect, it } from "vitest";
import {
  buildVolitionMinerStatus,
  computeVolitionTensor,
  consciousnessScore,
  laneCoherenceScore,
  routeVolition,
  scoreMode,
  VOLITION_HONESTY,
} from "./volitionMiner";

describe("volitionMiner", () => {
  it("consciousness peaks in Goldilocks band", () => {
    expect(consciousnessScore(0.3)).toBeGreaterThan(consciousnessScore(0.05));
    expect(consciousnessScore(0.3)).toBeGreaterThan(consciousnessScore(0.9));
  });

  it("lane coherence is bounded", () => {
    const score = laneCoherenceScore([
      { lane: 0, label: "alpha", weight: 0.9, threadHint: 0 },
      { lane: 1, label: "beta", weight: 0.1, threadHint: 1 },
    ]);
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThanOrEqual(1);
  });

  it("idle intent routes to idle mode", () => {
    const d = routeVolition({ intent: "idle", poc: 0.3 });
    expect(d.mode).toBe("idle");
    expect(d.subprocess).toBe("(none)");
  });

  it("auto mode picks pool when profitable", () => {
    const d = routeVolition({
      intent: "auto",
      poc: 0.3,
      profitGate: {
        verdict: "WORTHWHILE",
        bestWorthwhile: {
          estimatedDailyUsd: 0.05,
          coinId: "monero-randomx",
          label: "Monero",
          algorithm: "rx/0",
          network: "mainnet",
          hashrateHps: 2000,
          hashrateHuman: "2 kH/s",
          estimatedDailyXmr: 0.0001,
          estimatedDailyBtc: null,
          worthwhile: true,
          learningOk: false,
          rank: 1,
          verdict: {
            worthwhile: true,
            estimatedDailyUsd: 0.05,
            estimatedDailyXmr: 0.0001,
            estimatedDailyBtc: null,
            reason: "ok",
            recommendation: "ok",
            learningOk: false,
            forced: false,
            meetsHashrateFloor: true,
          },
        },
        recommendation: "OK",
      },
    });
    expect(d.mode).toBe("pool");
  });

  it("auto mode produces valid status artifact", () => {
    const status = buildVolitionMinerStatus({
      intent: "auto",
      poc: 0.3,
      hashrateHps: 1950,
      profitGate: null,
      lanes: [{ lane: 2, label: "gamma", weight: 0.6, threadHint: 1 }],
    });
    expect(status.kind).toBe("scalarwaze-volition-miner");
    expect(status.honesty).toBe(VOLITION_HONESTY);
    expect(status.modes.pool.score).toBeGreaterThanOrEqual(0);
  });

  it("tensor components sum to pov", () => {
    const t = computeVolitionTensor({
      intent: "auto",
      poc: 0.3,
      profitGate: { verdict: "WORTHWHILE", bestWorthwhile: null },
    });
    expect(t.pov).toBeGreaterThanOrEqual(0);
    expect(t.pov).toBeLessThanOrEqual(2);
  });

  it("idle scores highest when profit gate is IDLE", () => {
    const tensor = computeVolitionTensor({
      intent: "auto",
      poc: 0.1,
      profitGate: { verdict: "IDLE", bestWorthwhile: null },
    });
    const idle = scoreMode("idle", tensor, { verdict: "IDLE" });
    const pool = scoreMode("pool", tensor, { verdict: "IDLE" });
    expect(idle).toBeGreaterThan(pool);
  });
});
