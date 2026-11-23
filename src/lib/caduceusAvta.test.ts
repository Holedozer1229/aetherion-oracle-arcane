import { describe, expect, it } from "vitest";
import { exportCaduceusAvta } from "./caduceusAvta";
import { computeCaduceusHarmonic } from "./caduceusVerifiableHarmonic";

describe("Caduceus AVTA export bridge", () => {
  const computation = computeCaduceusHarmonic({ text: "Aetherion audit", kernel: [-1, 0, 1, 3] });
  const metadata = {
    methodSourceSha256: "a".repeat(64),
    issuedAt: 1_800_000_000,
    expiresAt: 1_800_003_600,
    nonce: "0123456789abcdef0123456789abcdef",
    issuerId: "independent-auditor-01",
  };

  it("exports the exact AVTA v1 unsigned field set and keeps result inconclusive", () => {
    const out = exportCaduceusAvta(computation, metadata);
    expect(Object.keys(out.payload).sort()).toEqual([
      "claim", "counterexample_sha256", "evidence_sha256", "expires_at",
      "inputs_sha256", "issued_at", "issuer_id", "method", "nonce",
      "result", "schema",
    ]);
    expect(out.payload.schema).toBe("aetherion.avta.v1");
    expect(out.payload.result).toBe("inconclusive");
    expect("signature" in out.payload).toBe(false);
  });

  it("commits the exported canonical input and evidence objects", async () => {
    const { sha256 } = await import("@noble/hashes/sha2.js");
    const hex = (value: string) => Array.from(sha256(new TextEncoder().encode(value)), (b) => b.toString(16).padStart(2, "0")).join("");
    const out = exportCaduceusAvta(computation, metadata);
    expect(out.payload.inputs_sha256).toBe(hex(out.canonicalInputs));
    expect(out.payload.evidence_sha256).toBe(hex(out.canonicalEvidence));
  });

  it("rejects malformed method hashes, expiry, and nonce", () => {
    expect(() => exportCaduceusAvta(computation, { ...metadata, methodSourceSha256: "bad" })).toThrow();
    expect(() => exportCaduceusAvta(computation, { ...metadata, expiresAt: metadata.issuedAt })).toThrow();
    expect(() => exportCaduceusAvta(computation, { ...metadata, nonce: "xyz" })).toThrow();
  });
});
