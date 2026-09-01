import { describe, expect, it } from "vitest";
import {
  buildWindfallHunt,
  buildWindfallOracle,
  buildWindfallPaths,
  buildDailyWindfallOracle,
  buildWindfallStatus,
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

  it("builds deterministic daily oracle from date + tetra tip", () => {
    const hunt = buildWindfallHunt(baseProbe);
    const a = buildDailyWindfallOracle("2026-09-01", "abc123", hunt.paths);
    const b = buildDailyWindfallOracle("2026-09-01", "abc123", hunt.paths);
    expect(a.seal).toBe(b.seal);
    expect(a.recommendedPathId).toBe(b.recommendedPathId);
    expect(a.recommendedTitle).toBeTruthy();
  });

  it("builds windfall status summary", () => {
    const hunt = buildWindfallHunt(baseProbe);
    const status = buildWindfallStatus(hunt, 3);
    expect(status.kind).toBe("windfall-status");
    expect(status.netRecoverableUsd).toBeGreaterThan(0);
    expect(status.proofLedgerExcludedEth).toBe(CANONICAL_BOOTY_ETH);
    expect(status.refreshCount).toBe(3);
  });

  it("includes cross-refs to founder-bootstrap and chronoloan", () => {
    const hunt = buildWindfallHunt(baseProbe);
    expect(hunt.crossRefs.founderBootstrap).toBe("/founder-bootstrap");
    expect(hunt.crossRefs.chronoloanBtc500).toBe("/caduceus/speculative/chronoloan-btc500");
  });

  it("builds deterministic oracle reading", () => {
    const a = buildWindfallOracle("windfall");
    const b = buildWindfallOracle("windfall");
    expect(a.seal).toBe(b.seal);
    expect(a.card).toBe(b.card);
  });

  it("emits trace without fake unlock language", () => {
    const hunt = buildWindfallHunt({ ...baseProbe, spendabilityVerdict: "NOT_SPENDABLE" });
    const text = windfallTraceLines(hunt).join("\n");
    expect(text).toMatch(/EXCLUDED/i);
    expect(text).not.toMatch(/unlocked 137/i);
  });

  it("includes honesty note", () => {
    expect(WINDFALL_HONESTY).toMatch(/137 ETH/);
    expect(TREASURE_VAULT.toLowerCase()).toContain("0xc5a47");
  });
});
