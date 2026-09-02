import { describe, expect, it } from "vitest";
import { EPR_WORMHOLE_KIND } from "../sacredGeometry/eprWormhole256";
import { FOUR_THIRDS } from "./unityField";
import { UNITY_TEMPORAL_SLICE } from "./temporalWormholeTraversal";
import {
  computeExoticMatterBudget,
  engineerWormhole,
  morrisThorneFormalParams,
  traverseWormhole,
  wormholeEngineeringTraceLines,
  wormholePreflight,
  wormholeVisualizationData,
} from "./wormholeEngineering";

describe("wormholeEngineering", () => {
  const seed = "vitest-wormhole-engineering";

  it("morrisThorneFormalParams satisfies traversability analog", () => {
    const mt = morrisThorneFormalParams(1);
    expect(mt.shapeFunctionAtThroat).toBe(1);
    expect(mt.throatRadius).toBe(1);
    expect(mt.flareOutSlope).toBeLessThan(1);
    expect(mt.traversable).toBe(true);
  });

  it("computeExoticMatterBudget uses 4/3 vs right-lane mismatch", () => {
    const budget = computeExoticMatterBudget(UNITY_TEMPORAL_SLICE);
    expect(budget.leftLaneFourThirds).toBeCloseTo(FOUR_THIRDS, 10);
    expect(budget.rightLaneRaw).toBeGreaterThan(0);
    expect(budget.laneMismatch).toBeGreaterThan(0);
    expect(budget.exoticProxyNormalized).toBeGreaterThan(0);
    expect(budget.label).toMatch(/metaphorical/i);
  });

  it("wormholePreflight passes at unity phase origin", () => {
    const pf = wormholePreflight({ seed, v: 0, u: 0, x: UNITY_TEMPORAL_SLICE });
    expect(pf.kind).toBe("wormhole-engineering");
    expect(pf.ready).toBe(true);
    expect(pf.eprEntangled).toBe(true);
    expect(pf.traversabilityOpen).toBe(true);
    expect(pf.noHorizon).toBe(true);
    expect(pf.mouthA.mouthIdHex).toHaveLength(64);
    expect(pf.mouthB.mouthIdHex).toHaveLength(64);
    expect(pf.mouthA.mouthIdHex).not.toBe(pf.mouthB.mouthIdHex);
  });

  it("traverseWormhole solves round-trip at unity anchor", () => {
    const result = traverseWormhole({ seed, v: 0, u: 0, x: UNITY_TEMPORAL_SLICE });
    expect(result.solved).toBe(true);
    expect(result.temporalEvidence.messageRoundTrip).toBe(true);
    expect(result.temporalEvidence.unityEmerge.unityHolds).toBe(true);
    expect(result.eprLedger.kind).toBe(EPR_WORMHOLE_KIND);
    expect(result.eprLedger.eprPairHash).toHaveLength(64);
    expect(result.checklist.every((s) => s.verified)).toBe(true);
    expect(result.evidenceRoot).toHaveLength(64);
  });

  it("traverseWormhole is reproducible from seed", () => {
    const a = traverseWormhole({ seed: `${seed}:repro`, v: 0, u: 0 });
    const b = traverseWormhole({ seed: `${seed}:repro`, v: 0, u: 0 });
    expect(a.evidenceRoot).toBe(b.evidenceRoot);
    expect(a.mouthAId).toBe(b.mouthAId);
    expect(a.solved).toBe(b.solved);
  });

  it("engineerWormhole produces full report with visualization", () => {
    const report = engineerWormhole({ seed, v: 0, u: 0 });
    expect(report.preflight.ready).toBe(true);
    expect(report.traversal?.solved).toBe(true);
    expect(report.visualization.mouths).toHaveLength(2);
    expect(report.visualization.throat.centerline.length).toBeGreaterThan(0);
    expect(report.rails.some((r) => /NOT a real spacetime wormhole/i.test(r))).toBe(true);
  });

  it("wormholeVisualizationData exports vertex/edge scaffold", () => {
    const viz = wormholeVisualizationData(1);
    expect(viz.mouths.map((m) => m.id)).toEqual(["A", "B"]);
    expect(viz.edges.some((e) => e.kind === "epr-entangle")).toBe(true);
  });

  it("wormholeEngineeringTraceLines labels honesty and reports solved", () => {
    const lines = wormholeEngineeringTraceLines(seed);
    const text = lines.join("\n");
    expect(text).toMatch(/NOT real spacetime wormhole/i);
    expect(text).toMatch(/NOT exotic matter/i);
    expect(text).toMatch(/SOLVED · yes/);
    expect(text).toMatch(/Morris-Thorne formal/i);
    expect(text).toMatch(/Honesty rails/);
  });

  it("engineerWormhole fail-closed when preflight blocked (no traversal without ready)", () => {
    const report = engineerWormhole({ seed: `${seed}:blocked`, v: 0, u: 0, x: 0.0001 });
    expect(report.preflight.ready).toBe(false);
    expect(report.traversal).toBeNull();
    expect(report.summary).toMatch(/BLOCKED/i);
  });
});
