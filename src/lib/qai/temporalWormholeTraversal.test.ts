import { describe, expect, it } from "vitest";
import { LOOP_HOURS } from "../quantumTimeLoop";
import {
  temporalDisplacement,
  temporalWormholeTraceLines,
  traverseTemporalWormhole,
  traversalChannelMessage,
  UNITY_TEMPORAL_SLICE,
} from "./temporalWormholeTraversal";

describe("temporalWormholeTraversal", () => {
  const seed = "vitest-temporal-wormhole";

  it("temporalDisplacement maps phase origin to zero offset at v=u=0", () => {
    const d = temporalDisplacement(0, 0, 1);
    expect(d.deltaTRad).toBeCloseTo(0, 10);
    expect(d.loopTick).toBe(0);
    expect(d.fieldScalar).toBeCloseTo(1, 10);
    expect(d.balanceAtX).toBeGreaterThan(0);
  });

  it("temporalDisplacement produces finite loop tick for non-zero phase", () => {
    const d = temporalDisplacement(Math.PI / 6, Math.PI / 6, 1);
    expect(d.deltaTRad).toBeGreaterThan(0);
    expect(d.loopTick).toBeGreaterThanOrEqual(0);
    expect(d.loopTick).toBeLessThanOrEqual(LOOP_HOURS);
    expect(d.phaseOriginDistance).toBeGreaterThan(0);
  });

  it("traversalChannelMessage is deterministic for fixed inputs", () => {
    const d = temporalDisplacement(0, 0, 1);
    const a = traversalChannelMessage({ v: 0, u: 0, x: 1, seed, displacement: d });
    const b = traversalChannelMessage({ v: 0, u: 0, x: 1, seed, displacement: d });
    expect(a).toBe(b);
    expect(a).toMatch(/anchor=C=1=x/);
  });

  it("traverseTemporalWormhole solves at unity phase origin x=1", () => {
    const result = traverseTemporalWormhole({ seed, v: 0, u: 0, x: UNITY_TEMPORAL_SLICE });
    expect(result.kind).toBe("temporal-wormhole-traversal");
    expect(result.solved).toBe(true);
    expect(result.messageRoundTrip).toBe(true);
    expect(result.unfoldVerified).toBe(true);
    expect(result.unityEntry.unityHolds).toBe(true);
    expect(result.unityEmerge.unityHolds).toBe(true);
    expect(result.phases).toHaveLength(5);
    expect(result.phases.every((p) => p.verified)).toBe(true);
    expect(result.loopFidelityClose).toBeCloseTo(1, 5);
    expect(result.eprPairHash).toHaveLength(64);
    expect(result.attestationRoot).toHaveLength(64);
  });

  it("traverseTemporalWormhole is reproducible from seed", () => {
    const a = traverseTemporalWormhole({ seed: `${seed}:repro`, v: 0, u: 0 });
    const b = traverseTemporalWormhole({ seed: `${seed}:repro`, v: 0, u: 0 });
    expect(a.foldDigestHex).toBe(b.foldDigestHex);
    expect(a.attestationRoot).toBe(b.attestationRoot);
    expect(a.solved).toBe(b.solved);
  });

  it("temporalWormholeTraceLines labels honesty and reports solved", () => {
    const lines = temporalWormholeTraceLines(seed);
    const text = lines.join("\n");
    expect(text).toMatch(/NOT real spacetime wormhole/i);
    expect(text).toMatch(/SOLVED · yes/);
    expect(text).toMatch(/C=1=x/);
    expect(text).toMatch(/Honesty rails/);
  });
});
