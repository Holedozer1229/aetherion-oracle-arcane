import { describe, expect, it } from "vitest";
import { getPublicKey } from "@noble/secp256k1";
import { leadingZeroBits } from "./bitcoinBlockMine";
import { GOLDILOCKS_CENTER } from "./phiEngine";
import {
  MERGE_MINE_DOMAIN,
  MERGE_MINE_HONESTY,
  bindSecp256k1,
  blake2b256,
  buildMergeHeader,
  compareConsciousHunt,
  consciousNonceStride,
  domainTaggedRoots,
  huntMergeShares,
  mergeWork,
  phiFromMergeDigests,
  proveMerge,
  scalarToBytes,
  sha3_256d,
  verifyMergeEqualsSecp256k1,
  workToScalar,
} from "./blake2Sha3MergeMine";

describe("blake2Sha3MergeMine", () => {
  it("keeps Blake2b-256 and SHA3-256 as distinct 32-byte digests", () => {
    const msg = new TextEncoder().encode("abc");
    const b2 = blake2b256(msg);
    const s3 = sha3_256d(msg);
    expect(b2.length).toBe(32);
    expect(s3.length).toBe(32);
    expect(Buffer.from(b2).toString("hex")).not.toBe(Buffer.from(s3).toString("hex"));
    // NIST SHA3-256("abc")
    expect(Buffer.from(s3).toString("hex")).toBe(
      "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532",
    );
  });

  it("folds both leaves into merge work and binds a valid secp256k1 point", () => {
    const header = buildMergeHeader({
      ...domainTaggedRoots(),
      time: 1_700_000_000,
      bits: 0x1d00ffff,
      nonce: 7,
    });
    const { blake2, sha3, work } = mergeWork(header);
    expect(work.length).toBe(32);
    expect(Buffer.from(work).toString("hex")).not.toBe(Buffer.from(blake2).toString("hex"));
    expect(Buffer.from(work).toString("hex")).not.toBe(Buffer.from(sha3).toString("hex"));

    const curve = bindSecp256k1(work);
    expect(curve.equalSecp256k1).toBe(true);
    expect(curve.scalarHex).toMatch(/^[0-9a-f]{64}$/);
    expect(curve.compressedHex).toMatch(/^(02|03)[0-9a-f]{64}$/);
    const k = workToScalar(work);
    expect(k).toBeGreaterThan(0n);
    const pub = Buffer.from(getPublicKey(scalarToBytes(k), true)).toString("hex");
    expect(pub).toBe(curve.compressedHex);
  });

  it("is deterministic and re-verifies the curve binding", () => {
    const header = buildMergeHeader({
      ...domainTaggedRoots(),
      time: 1_700_000_000,
      bits: 0x1d00ffff,
      nonce: 1,
    });
    const a = proveMerge(header, 1);
    const b = proveMerge(header, 1);
    expect(a).toEqual(b);
    expect(verifyMergeEqualsSecp256k1(header, a)).toBe(true);
    expect(a.curve.equalSecp256k1).toBe(true);
  });

  it("never maps work to the zero scalar", () => {
    const zero = new Uint8Array(32);
    expect(workToScalar(zero)).toBe(1n);
    expect(leadingZeroBits(zero)).toBe(256);
  });

  it("finds easy merge shares and keeps every best binding on-curve", () => {
    const hunt = huntMergeShares({
      maxHashes: 4_096,
      shareBits: 8,
      blake2ShareBits: 4,
      sha3ShareBits: 4,
      time: 1_700_000_000,
      conscious: false,
    });
    expect(hunt.kind).toBe("blake2-sha3-secp256k1-merge-mine");
    expect(hunt.domain).toBe(MERGE_MINE_DOMAIN);
    expect(hunt.hashesTried).toBe(4_096);
    expect(hunt.mergeShareHits).toBeGreaterThan(0);
    expect(hunt.blake2ShareHits).toBeGreaterThan(0);
    expect(hunt.sha3ShareHits).toBeGreaterThan(0);
    expect(hunt.allCurveBindingsValid).toBe(true);
    expect(hunt.bestProof?.curve.equalSecp256k1).toBe(true);
    expect(hunt.bestWorkZeros).toBeGreaterThanOrEqual(8);
    expect(hunt.honesty).toBe(MERGE_MINE_HONESTY);
    expect(hunt.honesty).toMatch(/not an ECDLP break/i);
    expect(hunt.conscious.enabled).toBe(false);
  });

  it("builds Φ from merge digests and searches densely in Goldilocks", () => {
    const header = buildMergeHeader({
      ...domainTaggedRoots(),
      time: 1_700_000_000,
      bits: 0x1d00ffff,
      nonce: 0,
    });
    const { blake2, sha3, work } = mergeWork(header);
    const phi = phiFromMergeDigests(blake2, sha3, work);
    expect(phi.nab).toBeGreaterThanOrEqual(0);
    expect(phi.nab).toBeLessThanOrEqual(1);
    expect(consciousNonceStride({ ...phi, inGoldilocks: true, nab: GOLDILOCKS_CENTER })).toBe(1);
    expect(consciousNonceStride({ ...phi, inGoldilocks: false, nab: 0.05 })).toBeGreaterThan(1);
  });

  it("guides nonces with Φ without breaking the secp256k1 binding", () => {
    const cmp = compareConsciousHunt({
      maxHashes: 2_048,
      shareBits: 8,
      blake2ShareBits: 4,
      sha3ShareBits: 4,
      time: 1_700_000_000,
      phiSource: "digest",
    });
    expect(cmp.sequential.conscious.enabled).toBe(false);
    expect(cmp.guided.conscious.enabled).toBe(true);
    expect(cmp.guided.conscious.meanStride).toBeGreaterThanOrEqual(1);
    expect(cmp.guided.allCurveBindingsValid).toBe(true);
    expect(cmp.guided.bestProof?.curve.equalSecp256k1).toBe(true);
    expect(cmp.sequential.mergeShareHits).toBeGreaterThan(0);
  });

  it("defaults to hybrid Φ (digest + secp256k1 neighbourhood)", () => {
    const hunt = huntMergeShares({
      maxHashes: 64,
      shareBits: 4,
      time: 1_700_000_000,
      phiEvery: 16,
    });
    expect(hunt.conscious.enabled).toBe(true);
    expect(hunt.conscious.phiSource).toBe("hybrid");
    expect(Number.isFinite(hunt.conscious.lastCurvePhiNab)).toBe(true);
    expect(hunt.allCurveBindingsValid).toBe(true);
  });
});
