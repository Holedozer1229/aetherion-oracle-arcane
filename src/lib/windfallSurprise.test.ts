import { describe, expect, it } from "vitest";
import { buildWindfallHunt } from "./windfallHunt";
import {
  buildMicroDustCertificate,
  buildMineRouletteSegments,
  buildRouletteSegments,
  projectCompoundEth,
  spinNetworkMine,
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

  it("includes 137 ETH in roulette segments as PROOF_LEDGER_CLAIM", () => {
    const segments = buildRouletteSegments(hunt.paths);
    const proof = segments.find((s) => s.pathId === "proof-ledger-137");
    expect(proof).toBeTruthy();
    expect(proof!.tier).toBe("PROOF_LEDGER_CLAIM");
    expect(proof!.oddsPercent).toBeGreaterThan(0);
    const totalOdds = segments.reduce((s, seg) => s + seg.oddsPercent, 0);
    expect(totalOdds).toBeCloseTo(100, 0);
  });

  it("spins deterministically with fixed seed", () => {
    const a = spinWindfallRoulette(hunt, "test-spin-seed-42");
    const b = spinWindfallRoulette(hunt, "test-spin-seed-42");
    expect(a.path.id).toBe(b.path.id);
  });

  it("builds mine roulette segments for cross-chain networks", () => {
    const segments = buildMineRouletteSegments(null);
    expect(segments.length).toBeGreaterThanOrEqual(9);
    expect(segments.some((s) => s.networkId === "tetra-pow-excal")).toBe(true);
  });

  it("spins network mine deterministically", () => {
    const a = spinNetworkMine(null, "mine-seed-99");
    const b = spinNetworkMine(null, "mine-seed-99");
    expect(a.network.id).toBe(b.network.id);
  });

  it("generates proof-ledger certificate with honest tier label", () => {
    const path = hunt.paths.find((p) => p.id === "proof-ledger-137")!;
    const html = buildMicroDustCertificate(hunt, path);
    expect(html).toMatch(/Proof-Ledger Claim Certificate/);
    expect(html).toMatch(/PROOF_LEDGER_CLAIM/);
    expect(html).toMatch(/137\.190325 ETH/);
    expect(html).not.toMatch(/137\.190325 ETH recovered/);
    expect(html).toMatch(/tx proof required/i);
  });

  it("generates micro-dust certificate for spendable paths", () => {
    const path = hunt.paths.find((p) => p.id === "vacuum-one-shot")!;
    const html = buildMicroDustCertificate(hunt, path);
    expect(html).toMatch(/Micro-Dust Recovery Certificate/);
    expect(html).toMatch(/MICRO_DUST/);
  });

  it("projects compound from honest micro amounts only", () => {
    const projected = projectCompoundEth(hunt, 7);
    expect(projected).toBeLessThan(1);
    expect(projected).toBeGreaterThan(0);
  });
});
