import { describe, expect, it } from "vitest";
import {
  bindQuantumMerkabaSeal,
  groverPrioritizeLanes,
  laneMarkedByQuantumRoot,
  loadTetraQuantumRoot,
  selectProfitablePool,
  allocateThreadsByGroverWeights,
  buildQuantumRxProfiles,
  estimateDailyXmr,
  QUANTUM_MONERO_BOOST_HONESTY,
} from "./quantumMoneroBoost";
import { merkabaSixFoldNonceLanes } from "./merkabaMoneroMine";

describe("quantumMoneroBoost", () => {
  const digest = "ab".repeat(32);
  const lanes = merkabaSixFoldNonceLanes(digest);
  const quantumRootHex = "3e0f5a207da18f8b2472eb29f1c4911b739fd696df2af312e087cd4e0e49aacf";

  it("loads tetra quantum root from ledger", () => {
    const t = loadTetraQuantumRoot();
    expect(t.tipHash).toHaveLength(64);
    expect(t.quantumRoot).toHaveLength(64);
  });

  it("marks lanes via quantum root oracle predicate", () => {
    const results = [0, 1, 2, 3, 4, 5].map((l) =>
      laneMarkedByQuantumRoot(quantumRootHex, digest, l, 3_000_000),
    );
    expect(results.every((r) => typeof r === "boolean")).toBe(true);
    expect(results.filter(Boolean).length).toBeLessThanOrEqual(6);
  });

  it("Grover-prioritizes six lanes with normalized weights", () => {
    const priorities = groverPrioritizeLanes(lanes, quantumRootHex, digest, 3_000_000);
    expect(priorities).toHaveLength(6);
    const sum = priorities.reduce((s, p) => s + p.weight, 0);
    expect(sum).toBeCloseTo(1, 5);
    expect(priorities.some((p) => p.amplitude > 0)).toBe(true);
  });

  it("binds quantum merkaba seal with grover tip", () => {
    const binding = bindQuantumMerkabaSeal({
      tetraTipHash: "c".repeat(64),
      quantumRootHex,
      merkabaDigestHex: digest,
      geometryDigestHex: "dd".repeat(32),
      networkHeight: 100,
      lanes,
    });
    expect(binding.merkabaSeal).toHaveLength(64);
    expect(binding.groverTipHash).toHaveLength(64);
    expect(binding.honesty).toBe(QUANTUM_MONERO_BOOST_HONESTY);
    expect(binding.groverHonestyRails.length).toBeGreaterThan(2);
  });

  it("allocates thread budget across lanes", () => {
    const priorities = groverPrioritizeLanes(lanes, quantumRootHex, digest, 100);
    const allocated = allocateThreadsByGroverWeights(priorities, 4);
    const total = allocated.reduce((s, p) => s + p.threadHint, 0);
    expect(total).toBe(4);
  });

  it("builds xmrig rx profiles from priorities", () => {
    const priorities = groverPrioritizeLanes(lanes, quantumRootHex, digest, 100);
    const rx = buildQuantumRxProfiles(priorities, 4);
    expect(rx.length).toBeGreaterThan(0);
    expect(rx.reduce((s, r) => s + r.threads, 0)).toBe(4);
  });

  it("selects profitable pool with env override", () => {
    const pool = selectProfitablePool({ networkHashRate: 1e9 });
    expect(pool.url).toMatch(/:/);
    expect(pool.score).toBeGreaterThan(0);
  });

  it("estimates daily XMR from hashrate share", () => {
    const xmr = estimateDailyXmr({ hashrateHps: 400, networkHashRate: 4e11 });
    expect(xmr).toBeGreaterThan(0);
    expect(xmr).toBeLessThan(0.001);
  });
});
