import { describe, expect, it } from "vitest";
import { sha256 } from "@noble/hashes/sha2.js";
import {
  CADUCEUS_SCHNORR_SPEC,
  batchVerifySchnorr,
  caduceusSealMessage,
  caduceusSchnorrTraceLines,
  deriveSchnorrKeypair,
  musigAggregatePubkey,
  musigCombinePartials,
  musigRegisterPartial,
  musigStartSession,
  signSchnorr,
  signTetraAttestation,
  schnorrGate,
  taggedHash,
  taprootTweakPubkey,
  tetraAttestationMessage,
  verifySchnorr,
} from "./caduceusSchnorr";

describe("caduceusSchnorr", () => {
  const seed = "vitest-caduceus-schnorr";
  const kp = deriveSchnorrKeypair(seed);

  it("derives deterministic 32-byte x-only keys", () => {
    expect(kp.secretKey.length).toBe(32);
    expect(kp.publicKey.length).toBe(32);
    expect(deriveSchnorrKeypair(seed).publicKey).toEqual(kp.publicKey);
  });

  it("signs and verifies BIP340 Schnorr", () => {
    const msg = sha256(new TextEncoder().encode("caduceus seal payload"));
    const sig = signSchnorr(msg, kp.secretKey, sha256(new TextEncoder().encode("aux")));
    expect(sig.bytes.length).toBe(64);
    expect(verifySchnorr(msg, sig.bytes, kp.publicKey)).toBe(true);
    expect(verifySchnorr(msg, sig.bytes, deriveSchnorrKeypair("other").publicKey)).toBe(false);
  });

  it("schnorrGate mirrors RTL verify bit", () => {
    const msg = sha256(new TextEncoder().encode("gate"));
    const sig = signSchnorr(msg, kp.secretKey);
    expect(schnorrGate(msg, sig.bytes, kp.publicKey)).toBe(1n);
    expect(schnorrGate(msg, sig.bytes, deriveSchnorrKeypair("wrong").publicKey)).toBe(0n);
  });

  it("batchVerifySchnorr accepts valid sets", () => {
    const msg = sha256(new TextEncoder().encode("batch"));
    const kp2 = deriveSchnorrKeypair(`${seed}-2`);
    const entries = [
      { message: msg, signature: signSchnorr(msg, kp.secretKey).bytes, publicKey: kp.publicKey },
      { message: msg, signature: signSchnorr(msg, kp2.secretKey).bytes, publicKey: kp2.publicKey },
    ];
    const res = batchVerifySchnorr(entries);
    expect(res.ok).toBe(true);
    expect(res.count).toBe(2);
    expect(res.failedAt).toBeNull();
  });

  it("batchVerifySchnorr rejects tampered signature", () => {
    const msg = sha256(new TextEncoder().encode("batch-bad"));
    const sig = signSchnorr(msg, kp.secretKey).bytes;
    sig[0] ^= 0xff;
    const res = batchVerifySchnorr([{ message: msg, signature: sig, publicKey: kp.publicKey }]);
    expect(res.ok).toBe(false);
    expect(res.failedAt).toBe(0);
  });

  it("MuSig hooks aggregate keys and combine partials", () => {
    const kp2 = deriveSchnorrKeypair(`${seed}-musig`);
    const session = musigStartSession([kp.publicKey, kp2.publicKey]);
    expect(session.aggregatedPubkey.length).toBe(32);
    expect(musigAggregatePubkey([kp.publicKey, kp2.publicKey])).toEqual(session.aggregatedPubkey);
    const combined = musigCombinePartials(
      musigRegisterPartial(musigRegisterPartial(session, "aa".repeat(32)), "bb".repeat(32)),
    );
    expect(combined.length).toBe(32);
  });

  it("taprootTweakPubkey returns 32-byte x-only output", () => {
    const tweaked = taprootTweakPubkey(kp.publicKey);
    expect(tweaked.length).toBe(32);
    expect(taprootTweakPubkey(kp.publicKey, sha256(new Uint8Array([1])))).not.toEqual(tweaked);
  });

  it("binds Caduceus seal and Tetra attestation messages", async () => {
    const sealMsg = await caduceusSealMessage("vitest-payload");
    expect(sealMsg.length).toBe(32);
    const att = signTetraAttestation({
      seed,
      blockHash: "abc123",
      dualCommitment: "deadbeef",
    });
    expect(att.message).toEqual(tetraAttestationMessage("abc123", "deadbeef"));
    expect(verifySchnorr(att.message, att.signature.bytes, att.publicKey)).toBe(true);
    expect(verifySchnorr(sealMsg, signSchnorr(sealMsg, kp.secretKey).bytes, kp.publicKey)).toBe(true);
  });

  it("taggedHash matches BIP340 challenge domain", () => {
    const h = taggedHash("BIP0340/challenge", new Uint8Array(32), new Uint8Array(32), new Uint8Array(32));
    expect(h.length).toBe(32);
  });

  it("caduceusSchnorrTraceLines reports verify OK", async () => {
    const lines = await caduceusSchnorrTraceLines("vitest");
    const text = lines.join("\n");
    expect(text).toMatch(/CADUCEUS CRYPTOX Z TETRA/i);
    expect(text).toMatch(/verify seal-bound msg → OK/);
    expect(text).toMatch(/attestation verify OK/);
    expect(CADUCEUS_SCHNORR_SPEC).toMatch(/BIP340/i);
  });
});
