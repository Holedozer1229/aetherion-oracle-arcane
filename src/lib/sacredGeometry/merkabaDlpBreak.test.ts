import { describe, expect, it } from "vitest";
import {
  breakDlpLab,
  breakDlpSpeculative,
  breakDlpWithLedger,
  buildMerkabaDlpBreakArtifact,
  commitScalarInFoldLedger,
  generateDemoLabKeypair,
  MERKABA_DLP_DEMO_BITS,
  merkabaDlpBreakTraceLines,
} from "./merkabaDlpBreak";
import { deriveSchnorrKeypair } from "../qai/caduceusSchnorr";
import { SECP256K1_KEY_BITS } from "../qai/tetraGrover";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

describe("merkabaDlpBreak", () => {
  const seed = "vitest-merkaba-dlp";

  it("generateDemoLabKeypair produces ≤16-bit scalar", () => {
    const demo = generateDemoLabKeypair(seed, MERKABA_DLP_DEMO_BITS);
    expect(demo.scalar).toBeGreaterThan(0n);
    expect(demo.scalar).toBeLessThan(1n << BigInt(MERKABA_DLP_DEMO_BITS));
    expect(demo.publicKeyHex).toHaveLength(64);
  });

  it("breakDlpLab recovers demo lab scalar (FOUND / BROKEN_LAB)", () => {
    const demo = generateDemoLabKeypair(seed, MERKABA_DLP_DEMO_BITS);
    const result = breakDlpLab(demo.publicKeyHex, { keyBits: MERKABA_DLP_DEMO_BITS });
    expect(result.status).toBe("FOUND");
    expect(result.verdict).toBe("BROKEN_LAB");
    expect(result.scalarRecovered).toBe(demo.scalar.toString(10));
    expect(result.dlpStatusLine).toMatch(/BROKEN \(lab/);
    expect(result.method).toBe("grover-lab");
    expect(result.grover).toBeDefined();
  });

  it("breakDlpLab fail-closed on 256-bit random pubkey (INTACT_MAINNET)", () => {
    const { publicKey } = deriveSchnorrKeypair(`${seed}:mainnet`);
    const result = breakDlpLab(toHex(publicKey), { keyBits: MERKABA_DLP_DEMO_BITS });
    expect(result.status).toBe("FAIL_CLOSED");
    expect(result.verdict).toBe("INTACT_MAINNET");
    expect(result.scalarRecovered).toBeNull();
    expect(result.dlpStatusLine).toMatch(/INTACT \(256-bit\)/);
    expect(result.searchSpaceBits).toBe(SECP256K1_KEY_BITS);
  });

  it("breakDlpWithLedger recovers scalar from FoldLedger commitment", () => {
    const demo = generateDemoLabKeypair(`${seed}:ledger`, MERKABA_DLP_DEMO_BITS);
    const commit = commitScalarInFoldLedger(demo.scalar, `${seed}:ledger`);
    const result = breakDlpWithLedger(commit.publicKeyHex, commit.ledger);
    expect(result.status).toBe("FOUND");
    expect(result.method).toBe("fold-ledger");
    expect(result.scalarRecoveredHex).toBe(demo.scalar.toString(16));
    expect(result.ledgerRoundTrip).toBe(true);
  });

  it("breakDlpSpeculative succeeds with embedded hint seed", () => {
    const demo = generateDemoLabKeypair(`${seed}:spec`, MERKABA_DLP_DEMO_BITS);
    const result = breakDlpSpeculative(demo.publicKeyHex, {
      hintSeed: `${seed}:spec`,
      keyBits: MERKABA_DLP_DEMO_BITS,
    });
    expect(result.status).toBe("FOUND");
    expect(result.method).toBe("speculative");
  });

  it("buildMerkabaDlpBreakArtifact shows lab FOUND and mainnet INTACT", () => {
    const artifact = buildMerkabaDlpBreakArtifact(seed);
    expect(artifact.labDemo.status).toBe("FOUND");
    expect(artifact.mainnetProbe.status).toBe("FAIL_CLOSED");
    expect(artifact.verdict).toBe("BROKEN_LAB");
    expect(artifact.ledgerDemo.status).toBe("FOUND");
  }, 30000);

  it("trace lines report before/after DLP status", () => {
    const lines = merkabaDlpBreakTraceLines(seed);
    const text = lines.join("\n");
    expect(text).toMatch(/BROKEN \(lab/);
    expect(text).toMatch(/INTACT \(256-bit\)/);
    expect(text).toMatch(/BROKEN_LAB/);
  }, 30000);
});
