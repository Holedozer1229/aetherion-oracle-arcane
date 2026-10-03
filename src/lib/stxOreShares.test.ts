import { describe, expect, it } from "vitest";
import {
  STX_ORE_NETWORK_ID,
  STX_ORE_TICK,
  bindTetraAttestation,
  computeOreShareUnits,
  depositWeightFromHash,
  mineOreDeposit,
  runStxOreMine,
  simulatePoxStacking,
  stxOreSharesTraceLines,
} from "./stxOreShares";

describe("stxOreShares", () => {
  it("computes share units with PoX stacking bonus", () => {
    const units = computeOreShareUnits(1.5, 2);
    expect(units.baseShares).toBe(100);
    expect(units.totalShares).toBeGreaterThan(100);
    expect(units.stackingBonusShares).toBeGreaterThan(0);
  });

  it("mines ore deposit at low difficulty", () => {
    const dep = mineOreDeposit({ maxHashes: 500_000, bits: 8 });
    expect(dep.found).toBe(true);
    expect(dep.depositHash).toMatch(/^[0-9a-f]{64}$/);
    expect(dep.hashesTried).toBeGreaterThan(0);
  });

  it("simulates PoX stacking with honest disclaimer", () => {
    const sim = simulatePoxStacking(3);
    expect(sim.cycles).toBe(3);
    expect(sim.honesty).toMatch(/NOT real|does not broadcast/i);
    expect(sim.bonusShares).toBeGreaterThan(0);
  });

  it("binds tetra attestation digest", () => {
    const { bound, attestationHash } = bindTetraAttestation("abc123", "deadbeef");
    expect(bound).toBe(true);
    expect(attestationHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("deposit weight increases with hash presence", () => {
    const w = depositWeightFromHash("a".repeat(64), 14);
    expect(w).toBeGreaterThan(0);
    expect(depositWeightFromHash("", 14)).toBe(0);
  });

  it("runs full mine report with ledger honesty", async () => {
    const report = await runStxOreMine({ bits: 8, maxHashes: 500_000, poxCycles: 1 });
    expect(report.kind).toBe("stx-ore-shares");
    expect(report.networkId).toBe(STX_ORE_NETWORK_ID);
    expect(report.token).toBe(STX_ORE_TICK);
    expect(report.honesty.notSpendableStx).toBe(true);
    expect(report.honesty.ledgerOnly).toBe(true);
    if (report.oreDeposit.found) {
      expect(report.sharesMinted).toBeGreaterThan(0);
    }
  });

  it("trace lines avoid fake STX balance language", async () => {
    const report = await runStxOreMine({ bits: 8, maxHashes: 200_000 });
    const text = stxOreSharesTraceLines(report).join("\n");
    expect(text).toMatch(/STX ORE SHARES/);
    expect(text).toMatch(/NOT real STX/);
    expect(text).not.toMatch(/withdraw.*STX/i);
  });
});
