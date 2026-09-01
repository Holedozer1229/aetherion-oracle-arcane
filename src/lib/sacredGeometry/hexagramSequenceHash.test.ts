import { sha256 } from "@noble/hashes/sha2.js";
import { describe, expect, it } from "vitest";
import {
  MERKABA_HONESTY,
  cubeTrace,
  hexagramFold,
  hexagramSequenceHash,
  hexagramSequenceHashDetailed,
  merkabaDigest,
  merkabaHashTraceLines,
  merkabaSeal,
  sixFold,
  tetrahedronFaces,
  toHex,
  triFold,
} from "./hexagramSequenceHash";

function dualSha256Hex(message: string | Uint8Array): string {
  const bytes = typeof message === "string" ? new TextEncoder().encode(message) : message;
  return toHex(sha256(sha256(bytes)));
}

const ZERO_TIP = "0000000000000000000000000000000000000000000000000000000000000000";

describe("hexagramSequenceHash", () => {
  it("returns 32-byte digest", () => {
    const d = hexagramSequenceHash("hello");
    expect(d).toHaveLength(32);
  });

  it("is deterministic", () => {
    const a = toHex(hexagramSequenceHash("determinism check"));
    const b = toHex(hexagramSequenceHash("determinism check"));
    expect(a).toBe(b);
  });

  it("changes digest on single-bit input flip (avalanche-ish)", () => {
    const a = hexagramSequenceHash("avalanche-a");
    const b = hexagramSequenceHash("avalanche-b");
    let diff = 0;
    for (let i = 0; i < 32; i++) {
      for (let bit = 0; bit < 8; bit++) {
        if ((a[i] >> bit) & 1 !== (b[i] >> bit) & 1) diff++;
      }
    }
    expect(diff).toBeGreaterThan(64);
  });

  it("has six traced geometry steps ending in merkaba seal", () => {
    const { steps } = hexagramSequenceHashDetailed("trace");
    expect(steps).toHaveLength(6);
    expect(steps[0].geometryStep).toBe("halves");
    expect(steps[5].geometryStep).toBe("merkaba");
    expect(steps[5].stateHex).toMatch(/^[0-9a-f]{64}$/);
  });

  it("hexagram fold splits into upper and lower halves", () => {
    const state = new Uint8Array(32).map((_, i) => i);
    const { upper, lower } = hexagramFold(state);
    expect(upper).toHaveLength(32);
    expect(lower).toHaveLength(32);
    expect(toHex(upper)).not.toBe(toHex(lower));
  });

  it("tri-fold produces 32-byte triangle state", () => {
    const upper = new Uint8Array(32).fill(0xaa);
    const lower = new Uint8Array(32).fill(0x55);
    expect(triFold(upper, lower)).toHaveLength(32);
  });

  it("tetrahedron faces yield four lanes", () => {
    const tri = new Uint8Array(32).fill(0x42);
    const faces = tetrahedronFaces(tri);
    expect(faces).toHaveLength(4);
    const unique = new Set(faces.map(toHex));
    expect(unique.size).toBe(4);
  });

  it("six-fold runs six rhombi rounds", () => {
    const inState = new Uint8Array(32).fill(0x11);
    const out = sixFold(inState);
    expect(out).toHaveLength(32);
    expect(toHex(out)).not.toBe(toHex(inState));
  });

  it("cube trace projects eight corners", () => {
    const corners = cubeTrace(new Uint8Array(32).fill(0x33));
    expect(corners).toHaveLength(8);
    expect(corners.every((c) => c.length === 32)).toBe(true);
  });

  it("merkaba seal compresses eight corners to 32 bytes", () => {
    const corners = cubeTrace(new Uint8Array(32).fill(0x77));
    expect(merkabaSeal(corners)).toHaveLength(32);
  });

  it("merkabaDigest binds tip hash and message", () => {
    const r = merkabaDigest(ZERO_TIP, "lab-message");
    expect(r.kind).toBe("hexagram-sequence-hash");
    expect(r.digestHex).toMatch(/^[0-9a-f]{64}$/);
    expect(r.attestationRootHex).toMatch(/^[0-9a-f]{64}$/);
    expect(r.hiddenObject).toContain("Merkaba");
    expect(r.honesty).toBe(MERKABA_HONESTY);
  });

  it("merkabaDigest differs when tip hash changes", () => {
    const a = merkabaDigest(ZERO_TIP, "same");
    const b = merkabaDigest("abc123" + "0".repeat(58), "same");
    expect(a.digestHex).not.toBe(b.digestHex);
  });

  it("merkabaHashTraceLines includes pipeline and digest", () => {
    const lines = merkabaHashTraceLines(ZERO_TIP, "vitest");
    expect(lines.some((l) => l.includes("MERKABA HASH"))).toBe(true);
    expect(lines.some((l) => l.includes("merkaba digest"))).toBe(true);
    expect(lines.some((l) => l.includes("Merkaba seal"))).toBe(true);
  });

  describe("known test vectors", () => {
    it("empty string", () => {
      expect(toHex(hexagramSequenceHash(""))).toBe(
        "b39cb92a7bd9e63e0f6240538a7b7b02315d1801e9eb4bf84004c22fb94851f7",
      );
    });

    it("hello", () => {
      expect(toHex(hexagramSequenceHash("hello"))).toBe(
        "142b7306bbb9e09ef922882ee836514d701bdf6641f960377adce46d5fcb5542",
      );
    });

    it("merkabaDigest lab vector", () => {
      const r = merkabaDigest(ZERO_TIP, "aqai-chipset-lab");
      expect(r.digestHex).toBe(
        "71261ce07499e6e195fcff8cda0fddec9ac3d54d648600f1c45982b6b6efc57b",
      );
      expect(r.attestationRootHex).toBe(
        "1925ace1bb158e462f0d7115c53cd303f441d9670e4bd141d2b5fa67fc7c6baf",
      );
    });
  });

  describe("vs dual SHA-256 (Bitcoin-style)", () => {
    it("hexagramSequenceHash is intentionally different from SHA256(SHA256(msg))", () => {
      for (const msg of ["", "hello", "aqai-chipset-lab"]) {
        expect(toHex(hexagramSequenceHash(msg))).not.toBe(dualSha256Hex(msg));
      }
    });

    it("merkabaDigest differs from dual SHA-256 on the same bound preimage", () => {
      const r = merkabaDigest(ZERO_TIP, "aqai-chipset-lab");
      const tipBytes = new Uint8Array(32);
      const msgBytes = new TextEncoder().encode("aqai-chipset-lab");
      const bound = new Uint8Array(msgBytes.length + 32);
      bound.set(msgBytes);
      bound.set(tipBytes, msgBytes.length);
      expect(r.digestHex).not.toBe(dualSha256Hex(bound));
    });
  });
});
