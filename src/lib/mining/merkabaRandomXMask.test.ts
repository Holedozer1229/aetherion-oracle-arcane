import { describe, expect, it } from "vitest";
import {
  attemptMerkabaAsRandomXMask,
  CRYPTOGRAPHIC_IMPOSSIBILITY,
  labStubRandomXHash,
  merkabaHashForBlobNonce,
  merkabaRandomXMaskTraceLines,
  MERKABA_RANDOMX_MASK_HONESTY,
  simulatePoolShareVerification,
} from "./merkabaRandomXMask";
import { buildMerkabaRandomXMaskStatus } from "./merkabaMoneroMine";

describe("merkabaRandomXMask", () => {
  const blobHex = "a".repeat(152);
  const nonce = 0x12345678;
  const targetHex = "f".repeat(64);

  it("merkaba hash differs from lab RandomX stub for same blob+nonce", () => {
    const merkaba = merkabaHashForBlobNonce(blobHex, nonce);
    const randomX = labStubRandomXHash(blobHex, nonce);
    expect(merkaba).not.toBe(randomX);
    expect(merkaba).toHaveLength(64);
    expect(randomX).toHaveLength(64);
  });

  it("pool simulator rejects Merkaba share, documents RandomX path", () => {
    const sim = simulatePoolShareVerification({ blobHex, nonce, targetHex });
    expect(sim.merkabaShare.accepted).toBe(false);
    expect(sim.merkabaShare.reason).toMatch(/REJECTED/);
    expect(sim.merkabaHashHex).not.toBe(sim.randomXHashHex);
  });

  it("attemptMerkabaAsRandomXMask returns CANNOT_MINE_MAINNET verdict", () => {
    const attempt = attemptMerkabaAsRandomXMask({ blobHex, nonce, targetHex });
    expect(attempt.verdict).toBe("CANNOT_MINE_MAINNET_WITH_MERKABA_HASH");
    expect(attempt.maskedAttempt.wouldPassPoolVerification).toBe(false);
    expect(attempt.maskedAttempt.actualAlgorithm).toBe("merkaba-bitcoin-isomorph");
    expect(attempt.delegation.algorithm).toBe("rx/0");
    expect(attempt.delegation.xmrigRequired).toBe(true);
    expect(attempt.honesty).toBe(MERKABA_RANDOMX_MASK_HONESTY);
  });

  it("delegation path includes orchestration seal and worker pass", () => {
    const attempt = attemptMerkabaAsRandomXMask();
    expect(attempt.delegation.orchestrationSeal).toHaveLength(64);
    expect(attempt.delegation.workerPassField).toMatch(/quantum=/);
  });

  it("buildMerkabaRandomXMaskStatus produces artifact shape", () => {
    const status = buildMerkabaRandomXMaskStatus();
    expect(status.kind).toBe("merkaba-randomx-mask");
    expect(status.cryptographicImpossibility.reasons.length).toBeGreaterThanOrEqual(5);
    expect(CRYPTOGRAPHIC_IMPOSSIBILITY.layers.consensus).toMatch(/RandomX/);
  });

  it("trace lines document fail-closed honesty", () => {
    const attempt = attemptMerkabaAsRandomXMask();
    const lines = merkabaRandomXMaskTraceLines(attempt);
    expect(lines.some((l) => l.includes("CANNOT_MINE_MAINNET"))).toBe(true);
    expect(lines.some((l) => l.includes("xmrig required"))).toBe(true);
  });
});
