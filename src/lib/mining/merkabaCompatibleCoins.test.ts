import { describe, expect, it } from "vitest";
import {
  MERKABA_COIN_REGISTRY,
  MERKABA_COMPATIBLE_COINS_HONESTY,
  merkabaCompatibleCoinsTraceLines,
  scanMerkabaCompatibleCoins,
  verifyMerkabaDualSha256Identity,
} from "./merkabaCompatibleCoins";

describe("merkabaCompatibleCoins", () => {
  it("verifyMerkabaDualSha256Identity returns true", () => {
    expect(verifyMerkabaDualSha256Identity()).toBe(true);
  });

  it("scan ranks CPU learning testnets above mainnet SHA256d", () => {
    const scan = scanMerkabaCompatibleCoins();
    const top = scan.ranked[0];
    expect(top?.recommendedForCpu).toBe(true);
    expect(["cpu_learning_testnet", "lab_ledger"]).toContain(top?.profitabilityTier);
    expect(top!.rank).toBe(1);
  });

  it("Monero is incompatible with Merkaba mask", () => {
    const scan = scanMerkabaCompatibleCoins();
    const xmr = scan.ranked.find((c) => c.id === "monero");
    expect(xmr?.merkabaCompatible).toBe(false);
    expect(xmr?.maskVerdict).toBe("CANNOT_MASK_DIFFERENT_ALGO");
    expect(scan.recommendations.doNotMask).toContain("monero");
  });

  it("BTC mainnet is Merkaba-compatible but not CPU recommended", () => {
    const scan = scanMerkabaCompatibleCoins();
    const btc = scan.ranked.find((c) => c.id === "bitcoin-mainnet");
    expect(btc?.merkabaCompatible).toBe(true);
    expect(btc?.maskVerdict).toBe("MERKABA_IS_SHA256D");
    expect(btc?.recommendedForCpu).toBe(false);
    expect(btc?.profitabilityTier).toBe("asic_mainnet_zero_cpu");
  });

  it("compatibleOnly excludes RandomX and Scrypt coins", () => {
    const scan = scanMerkabaCompatibleCoins();
    expect(scan.compatibleOnly.every((c) => c.merkabaCompatible)).toBe(true);
    expect(scan.compatibleOnly.some((c) => c.id === "monero")).toBe(false);
    expect(scan.compatibleOnly.some((c) => c.id === "litecoin")).toBe(false);
  });

  it("Tetra-PoW is Merkaba-adjacent but not compatible", () => {
    const tetra = MERKABA_COIN_REGISTRY.find((c) => c.id === "excal-tetra-pow");
    expect(tetra?.merkabaCompatible).toBe(false);
    expect(tetra?.maskVerdict).toBe("MERKABA_ADJACENT_NOT_IDENTICAL");
    expect(tetra?.npmScript).toBe("tetra:mine");
  });

  it("scan produces artifact shape", () => {
    const scan = scanMerkabaCompatibleCoins();
    expect(scan.kind).toBe("merkaba-compatible-coins");
    expect(scan.merkabaIsDualSha256).toBe(true);
    expect(scan.honesty).toBe(MERKABA_COMPATIBLE_COINS_HONESTY);
    expect(scan.summary.merkabaCompatibleCount).toBeGreaterThanOrEqual(8);
    expect(scan.algorithmFamilies.sha256d.merkabaCompatible).toBe(true);
    expect(scan.algorithmFamilies.randomX.merkabaCompatible).toBe(false);
  });

  it("trace lines document honesty and top candidates", () => {
    const scan = scanMerkabaCompatibleCoins();
    const lines = merkabaCompatibleCoinsTraceLines(scan);
    expect(lines.some((l) => l.includes("MATCH"))).toBe(true);
    expect(lines.some((l) => l.includes("do NOT Merkaba-mask"))).toBe(true);
    expect(lines.some((l) => l.includes("monero") || l.includes("XMR"))).toBe(true);
  });
});
