import { describe, expect, it } from "vitest";
import {
  bindExtradimensionalMining,
  buildMiningFoldLedger,
  extractExtradimensionalCoordinates,
  mergeExtradimensionalPriorities,
  miningChannelMessage,
  projectToSixFoldLanes,
  EXTRADIMENSIONAL_HONESTY,
  EXTRADIMENSIONAL_INSIGHT,
} from "./extraDimensionalMine";
import { merkabaSixFoldNonceLanes } from "./merkabaMoneroMine";
import { groverPrioritizeLanes } from "./quantumMoneroBoost";

describe("extraDimensionalMine", () => {
  const tetraTip = "c".repeat(64);
  const quantumRoot = "3e0f5a207da18f8b2472eb29f1c4911b739fd696df2af312e087cd4e0e49aacf";
  const merkabaDigest = "ab".repeat(32);
  const geometryDigest = "dd".repeat(32);
  const lanes = merkabaSixFoldNonceLanes(merkabaDigest);

  it("builds mining fold ledger with 6 pipeline steps", () => {
    const { ledger, foldDigestHex, channelMessage } = buildMiningFoldLedger({
      tetraTipHash: tetraTip,
      quantumRootHex: quantumRoot,
      merkabaDigestHex: merkabaDigest,
      networkHeight: 3_754_268,
    });
    expect(ledger.steps).toHaveLength(6);
    expect(foldDigestHex).toHaveLength(64);
    expect(channelMessage).toContain("extradimensional-mine");
    expect(channelMessage).toContain("lift=6D+8D");
  });

  it("extracts 6D rhombi + 8D cube coordinates from ledger", () => {
    const { ledger } = buildMiningFoldLedger({
      tetraTipHash: tetraTip,
      quantumRootHex: quantumRoot,
      merkabaDigestHex: merkabaDigest,
      networkHeight: 100,
    });
    const coords = extractExtradimensionalCoordinates(ledger);
    expect(coords.sixFoldBands).toHaveLength(6);
    expect(coords.cubeOctants).toHaveLength(8);
    expect(coords.dimensions.lifted).toBe(14);
    expect(coords.projectionInsight).toBe(EXTRADIMENSIONAL_INSIGHT);
  });

  it("projects lifted coordinates to six nonce lanes with normalized weights", () => {
    const { ledger } = buildMiningFoldLedger({
      tetraTipHash: tetraTip,
      quantumRootHex: quantumRoot,
      merkabaDigestHex: merkabaDigest,
      networkHeight: 100,
    });
    const coords = extractExtradimensionalCoordinates(ledger);
    const projections = projectToSixFoldLanes(coords, lanes);
    expect(projections).toHaveLength(6);
    const sum = projections.reduce((s, p) => s + p.projectedWeight, 0);
    expect(sum).toBeCloseTo(1, 5);
    expect(projections.every((p) => p.sixFoldBandHex.length === 16)).toBe(true);
  });

  it("binds full extradimensional mining seal", () => {
    const binding = bindExtradimensionalMining({
      tetraTipHash: tetraTip,
      quantumRootHex: quantumRoot,
      merkabaDigestHex: merkabaDigest,
      geometryDigestHex: geometryDigest,
      networkHeight: 3_754_268,
      lanes,
    });
    expect(binding.extradimensionalSeal).toHaveLength(64);
    expect(binding.eprPairHash).toHaveLength(64);
    expect(binding.ledgerStepCount).toBe(6);
    expect(binding.honesty).toBe(EXTRADIMENSIONAL_HONESTY);
    expect(binding.unityAnchorHolds).toBe(true);
    expect(binding.laneProjections).toHaveLength(6);
    expect(binding.phaseShiftRelations).toHaveLength(6);
    expect(binding.phaseShiftRelations[0]?.stride % 2).toBe(1);
  });

  it("merges Grover priorities with extradimensional projections", () => {
    const grover = groverPrioritizeLanes(lanes, quantumRoot, merkabaDigest, 100);
    const binding = bindExtradimensionalMining({
      tetraTipHash: tetraTip,
      quantumRootHex: quantumRoot,
      merkabaDigestHex: merkabaDigest,
      geometryDigestHex: geometryDigest,
      networkHeight: 100,
      lanes,
    });
    const merged = mergeExtradimensionalPriorities(grover, binding.laneProjections, 0.5);
    expect(merged).toHaveLength(6);
    const sum = merged.reduce((s, p) => s + p.weight, 0);
    expect(sum).toBeCloseTo(1, 5);
  });

  it("mining channel message is deterministic", () => {
    const a = miningChannelMessage({
      tetraTipHash: tetraTip,
      quantumRootHex: quantumRoot,
      merkabaDigestHex: merkabaDigest,
      networkHeight: 42,
    });
    const b = miningChannelMessage({
      tetraTipHash: tetraTip,
      quantumRootHex: quantumRoot,
      merkabaDigestHex: merkabaDigest,
      networkHeight: 42,
    });
    expect(a).toBe(b);
  });
});
