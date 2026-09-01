import { describe, expect, it } from "vitest";
import { buildWindfallHunt } from "./windfallHunt";
import {
  buildMicroDustCertificate,
  buildRouletteSegments,
  projectCompoundEth,
  spinWindfallRoulette,
} from "./windfallSurprise";

describe("windfallSurprise", () => {
  const hunt = buildWindfallHunt({
    vaultL1Wei: 4_799_693_119_737n,
    vaultZkWei: 6_664_630_444_351_097n,
    operatorL1Wei: 0n,
    skyntPortfolioL1Wei: 155_757_356_182_537n,
    vacuumStockWei: 7_123_148_111_589_634n,
    tetraSupply: 100,
    operatorAddress: "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6",
    signerPresent: false,
    signerIsVault: false,
  });

  it("excludes 137 ETH from roulette segments", () => {
    const segments = buildRouletteSegments(hunt.paths);
    expect(segments.every((s) => s.pathId !== "proof-ledger-137")).toBe(true);
    expect(segments.length).toBeGreaterThan(0);
    const totalOdds = segments.reduce((s, seg) => s + seg.oddsPercent, 0);
    expect(totalOdds).toBeGreaterThan(99);
    expect(totalOdds).toBeLessThanOrEqual(100.1);
  });

  it("spins deterministically with fixed seed", () => {
    const a = spinWindfallRoulette(hunt, "test-spin-seed-42");
    const b = spinWindfallRoulette(hunt, "test-spin-seed-42");
    expect(a.path.id).toBe(b.path.id);
    expect(a.path.id).not.toBe("proof-ledger-137");
  });

  it("generates honest certificate without 137 ETH claim", () => {
    const path = hunt.paths.find((p) => p.id === "vacuum-one-shot")!;
    const html = buildMicroDustCertificate(hunt, path);
    expect(html).toMatch(/Micro-Dust Recovery Certificate/);
    expect(html).toMatch(/137 ETH proof-ledger EXCLUDED/);
    expect(html).not.toMatch(/137\.190325 ETH recovered/);
  });

  it("projects compound from honest micro amounts", () => {
    const projected = projectCompoundEth(hunt, 7);
    expect(projected).toBeLessThan(1);
    expect(projected).toBeGreaterThan(0);
  });
});
