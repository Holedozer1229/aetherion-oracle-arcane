import { describe, expect, it } from "vitest";
import {
  computePhaseShiftNonceRelation,
  computePhaseShiftRelationsForLanes,
  phaseRotatedLaneIndex,
  phaseShiftNonceAt,
  phaseShiftNonceSequence,
  phaseShiftStride,
} from "./phaseShiftNonceRelation";
import { temporalDisplacement } from "../qai/temporalWormholeTraversal";
import { merkabaSixFoldNonceLanes } from "./merkabaMoneroMine";

describe("phaseShiftNonceRelation", () => {
  it("stride is odd for full uint32 orbit", () => {
    const s = phaseShiftStride();
    expect(s % 2).toBe(1);
    expect(s).toBeGreaterThan(1000);
  });

  it("phaseShiftNonceAt wraps on uint32", () => {
    const rel = computePhaseShiftNonceRelation({ v: 0.5, u: 0.3 });
    const n0 = phaseShiftNonceAt(rel, 0);
    expect(n0).toBe(rel.origin);
    const n1 = phaseShiftNonceAt(rel, 1);
    expect(n1).toBe((rel.origin + rel.stride) >>> 0);
  });

  it("non-zero phase changes origin", () => {
    const a = computePhaseShiftNonceRelation({ v: 0, u: 0 });
    const b = computePhaseShiftNonceRelation({ v: 1.2, u: 0.8 });
    expect(b.origin).not.toBe(a.origin);
  });

  it("sequence is deterministic", () => {
    const rel = computePhaseShiftNonceRelation({
      v: 0.1,
      u: 0.2,
      foldDigestHex: "abc".repeat(21).slice(0, 64),
    });
    const s1 = phaseShiftNonceSequence(rel, 10);
    const s2 = phaseShiftNonceSequence(rel, 10);
    expect(s1).toEqual(s2);
  });

  it("phaseRotatedLaneIndex uses loopTick mod 6", () => {
    const disp = temporalDisplacement(1, 1, 1);
    expect(phaseRotatedLaneIndex(0, disp)).toBe(disp.loopTick % 6);
  });

  it("builds relations for all six lanes", () => {
    const lanes = merkabaSixFoldNonceLanes("f".repeat(64));
    const rels = computePhaseShiftRelationsForLanes({
      lanes,
      v: 0,
      u: 0,
      foldDigestHex: "a".repeat(64),
    });
    expect(rels).toHaveLength(6);
    expect(new Set(rels.map((r) => r.origin)).size).toBeGreaterThan(1);
  });
});
