import { describe, expect, it } from "vitest";
import {
  buildEprWormholeArtifact,
  experimentWormhole256,
  generateDeterministicWormholeKeypair,
  generateEprWormholeKeypair,
  recoverScalarViaWormhole,
  simulateGrover256Progress,
  WORMHOLE_SCALAR_BITS,
  wormholeAttestationRoot,
} from "./eprWormhole256";
import { deriveSchnorrKeypair } from "../qai/caduceusSchnorr";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

describe("eprWormhole256", () => {
  const seed = "vitest-epr-wormhole-256";

  it("generateEprWormholeKeypair produces 256-bit scalar and ledger", () => {
    const kp = generateEprWormholeKeypair(seed);
    expect(kp.scalarHex).toHaveLength(64);
    expect(kp.publicKeyHex).toHaveLength(64);
    expect(kp.wormholeLedger.scalarBits).toBe(WORMHOLE_SCALAR_BITS);
    expect(kp.wormholeLedger.aliceFoldLedger.steps.length).toBeGreaterThan(0);
    expect(kp.wormholeLedger.eprPairHash).toHaveLength(64);
    expect(kp.attestationRoot).toHaveLength(64);
  });

  it("recoverScalarViaWormhole round-trips full 256-bit scalar via ledger", () => {
    const kp = generateDeterministicWormholeKeypair(seed);
    const result = recoverScalarViaWormhole(kp.publicKeyHex, kp.wormholeLedger);
    expect(result.status).toBe("RECOVERED");
    expect(result.scalarRecoveredHex).toBe(kp.scalarHex);
    expect(result.method).toBe("wormhole-ledger");
    expect(result.scalarBits).toBe(256);
  });

  it("recoverScalarViaWormhole fail-closed on pubkey mismatch", () => {
    const kp = generateDeterministicWormholeKeypair(seed);
    const { publicKey } = deriveSchnorrKeypair(`${seed}:other`);
    const result = recoverScalarViaWormhole(toHex(publicKey), kp.wormholeLedger);
    expect(result.status).toBe("FAIL_CLOSED");
    expect(result.scalarRecovered).toBeNull();
  });

  it("experimentWormhole256 with ledger recovers scalar", () => {
    const kp = generateDeterministicWormholeKeypair(`${seed}:experiment`);
    const result = experimentWormhole256(kp.publicKeyHex, {
      wormholeLedger: kp.wormholeLedger,
      maxIterations: 1000,
    });
    expect(result.status).toBe("RECOVERED");
    expect(result.scalarRecoveredHex).toBe(kp.scalarHex);
  });

  it("experimentWormhole256 pubkey-only reports IN_PROGRESS with iteration count", () => {
    const kp = generateDeterministicWormholeKeypair(`${seed}:pubkey-only`);
    const result = experimentWormhole256(kp.publicKeyHex, { maxIterations: 5000 });
    expect(result.status).toBe("IN_PROGRESS");
    expect(result.scalarRecovered).toBeNull();
    expect(result.phases).toHaveLength(3);
    expect(result.phases[0]?.grover256?.iterationsExecuted).toBe(5000);
    expect(result.phases[0]?.status).toBe("IN_PROGRESS");
    expect(result.phases[2]?.status).toBe("FAIL_CLOSED");
  });

  it("simulateGrover256Progress reports honest tiny progress", () => {
    const progress = simulateGrover256Progress({ maxIterations: 10_000 });
    expect(progress.searchSpaceBits).toBe(256);
    expect(progress.iterationsExecuted).toBe(10_000);
    expect(progress.progressPercent).toBeGreaterThan(0);
    expect(progress.progressPercent).toBeLessThan(0.001);
    expect(progress.complexityNote).toMatch(/256-bit/);
  });

  it("wormholeAttestationRoot is deterministic for fixed inputs", () => {
    const a = wormholeAttestationRoot("abc".padEnd(64, "0"), "def".padEnd(64, "0"), "1".repeat(64));
    const b = wormholeAttestationRoot("abc".padEnd(64, "0"), "def".padEnd(64, "0"), "1".repeat(64));
    expect(a).toBe(b);
    expect(a).toHaveLength(64);
  });

  it("buildEprWormholeArtifact shows ledger RECOVERED and pubkey-only IN_PROGRESS", () => {
    const artifact = buildEprWormholeArtifact(seed);
    expect(artifact.ledgerDemo.status).toBe("RECOVERED");
    expect(artifact.pubkeyOnlyExperiment.status).toBe("IN_PROGRESS");
    expect(artifact.demoKeypair.scalarHex).toHaveLength(64);
  });
});
