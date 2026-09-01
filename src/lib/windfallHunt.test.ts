import { describe, expect, it } from "vitest";
import {
  buildWindfallHunt,
  buildWindfallOracle,
  buildWindfallPaths,
  windfallTraceLines,
  WINDFALL_HONESTY,
} from "./windfallHunt";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "./pirateTreasureFunding";

describe("windfallHunt", () => {
  const baseProbe = {
    vaultL1Wei: 4_799_693_119_737n,
    vaultZkWei: 6_664_630_444_351_097n,
    operatorL1Wei: 0n,
    skyntPortfolioL1Wei: 155_757_356_182_537n,
    vacuumStockWei: 7_123_148_111_589_634n,
    tetraSupply: 100,
    tetraTipHash: "000df8343b0990ac",
    operatorAddress: "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6",
    signerPresent: false,
    signerIsVault: false,
  };

  it("never counts 137 ETH as recoverable today", () => {
    const hunt = buildWindfallHunt(baseProbe);
    expect(hunt.totals.proofLedgerExcludedEth).toBe(CANONICAL_BOOTY_ETH);
    expect(hunt.totals.recoverableTodayEth).toBeLessThan(1);
    expect(hunt.honesty.doesNotMint137Eth).toBe(true);
    expect(hunt.honesty.notSpendableL1Eth).toBe(true);
    const proof = hunt.paths.find((p) => p.id === "proof-ledger-137");
    expect(proof?.recoverableToday).toBe(false);
    expect(proof?.netEth).toBe(0);
  });

  it("ranks zkSync vault withdraw above proof ledger", () => {
    const paths = buildWindfallPaths({ ...baseProbe, signerIsVault: true, signerPresent: true });
    const zk = paths.find((p) => p.id === "zksync-vault-withdraw");
    const proof = paths.find((p) => p.id === "proof-ledger-137");
    expect(zk!.rank).toBeLessThan(proof!.rank);
    expect(zk!.netEth).toBeGreaterThan(0);
  });

  it("marks recoverable today when vault key present", () => {
    const hunt = buildWindfallHunt({
      ...baseProbe,
      signerPresent: true,
      signerIsVault: true,
      operatorL1Wei: 200_000_000_000_000n,
    });
    const zk = hunt.paths.find((p) => p.id === "zksync-vault-withdraw");
    expect(zk?.recoverableToday).toBe(true);
    expect(hunt.totals.recoverableTodayEth).toBeGreaterThan(0);
  });

  it("builds deterministic oracle reading", () => {
    const a = buildWindfallOracle("windfall");
    const b = buildWindfallOracle("windfall");
    expect(a.seal).toBe(b.seal);
    expect(a.card).toBe(b.card);
    expect(a.caduceus.hexagram).toBeTruthy();
  });

  it("includes grant hooks in playbook", () => {
    const hunt = buildWindfallHunt(baseProbe);
    expect(hunt.playbook.grantHooks.length).toBeGreaterThan(0);
    expect(hunt.playbook.founderEmail).toContain("@");
    expect(hunt.playbook.pitchDeck).toBe("/chipset/pitch-deck.html");
  });

  it("emits trace without fake unlock language", () => {
    const hunt = buildWindfallHunt({
      ...baseProbe,
      spendabilityVerdict: "NOT_SPENDABLE",
    });
    const text = windfallTraceLines(hunt).join("\n");
    expect(text).toMatch(/EXCLUDED/i);
    expect(text).not.toMatch(/unlocked 137/i);
    expect(text).toMatch(/WINDFALL HUNT/i);
  });

  it("includes honesty note", () => {
    expect(WINDFALL_HONESTY).toMatch(/137 ETH/);
    expect(WINDFALL_HONESTY).toMatch(/proof-ledger/i);
  });

  it("references treasure vault in oracle seal inputs", () => {
    const oracle = buildWindfallOracle("test");
    expect(oracle.seal).toMatch(/^[0-9a-f]{64}$/);
    expect(TREASURE_VAULT.toLowerCase()).toContain("0xc5a47");
  });

  it("cross-refs spendability when provided", () => {
    const hunt = buildWindfallHunt({
      ...baseProbe,
      spendabilityVerdict: "NOT_SPENDABLE",
    });
    const proof = hunt.paths.find((p) => p.id === "proof-ledger-137");
    expect(proof?.blockers.some((b) => b.includes("NOT_SPENDABLE"))).toBe(true);
  });

  it("includes logScale section with honest projection", () => {
    const hunt = buildWindfallHunt(baseProbe);
    expect(hunt.logScale.version).toBe("1.0.0");
    expect(hunt.logScale.formula).toMatch(/ln\(1\+R\/f\)/);
    expect(hunt.logScale.recoveryCurve.projectedTotalEth).toBeLessThan(0.1);
    expect(hunt.logScale.recoveryCurve.honesty.doesNotUnlock137Eth).toBe(true);
    expect(hunt.logScale.recoveryCurve.multiPassPlan.passes.length).toBeGreaterThan(0);
  });

  it("ranks paths using log expected value", () => {
    const paths = buildWindfallPaths({ ...baseProbe, signerIsVault: true, signerPresent: true });
    const vacuum = paths.find((p) => p.id === "vacuum-one-shot");
    const zk = paths.find((p) => p.id === "zksync-vault-withdraw");
    expect(vacuum!.rank).toBeLessThanOrEqual(3);
    expect(zk!.rank).toBeLessThanOrEqual(3);
  });
});
