import { describe, expect, it } from "vitest";
import { cpus } from "node:os";
import {
  buildScaledRxProfiles,
  detectOptimalThreadBudget,
  buildHorizontalScalePlan,
  workerPassSuffix,
} from "./miningScale";
import { groverPrioritizeLanes, loadTetraQuantumRoot } from "./quantumMoneroBoost";
import { merkabaSixFoldNonceLanes } from "./merkabaMoneroMine";

describe("miningScale", () => {
  const digest = "ab".repeat(32);
  const lanes = merkabaSixFoldNonceLanes(digest);
  const { quantumRoot } = loadTetraQuantumRoot();
  const priorities = groverPrioritizeLanes(lanes, quantumRoot, digest, 3_000_000);

  it("detects optimal thread budget from CPU count", () => {
    const budget = detectOptimalThreadBudget();
    expect(budget).toBeGreaterThanOrEqual(1);
    expect(budget).toBeLessThanOrEqual(cpus().length);
  });

  it("builds scaled rx profiles with affinity", () => {
    const rx = buildScaledRxProfiles(priorities, 4);
    const totalThreads = rx.reduce((s, r) => s + r.threads, 0);
    expect(totalThreads).toBe(4);
    expect(rx.some((r) => r.affinity >= 0)).toBe(true);
  });

  it("builds horizontal scale plan", () => {
    const plan = buildHorizontalScalePlan({ cpuCores: 4, workerCount: 1 });
    expect(plan.totalThreads).toBe(4);
    expect(plan.deployment).toBe("single-vm");
  });

  it("multi-worker plan uses docker-compose deployment", () => {
    const plan = buildHorizontalScalePlan({ cpuCores: 8, workerCount: 2, reserveCores: 0 });
    expect(plan.workers).toBe(2);
    expect(plan.deployment).toBe("docker-compose");
    expect(plan.totalThreads).toBe(8);
  });

  it("worker pass suffix includes worker index", () => {
    const pass = workerPassSuffix({
      merkabaSeal: "a".repeat(64),
      groverTipHash: "b".repeat(64),
      extradimensionalSeal: "c".repeat(64),
      workerIndex: 2,
    });
    expect(pass).toContain("worker=2");
    expect(pass).toContain("mask=orchestration-only");
  });
});
