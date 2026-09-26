import { sha256 } from "@noble/hashes/sha2.js";
import { describe, expect, it } from "vitest";
import {
  MERKABA_HONESTY,
  buildSha256Block512,
  cubeTrace,
  cubeTraceFromBlock,
  dualSha256,
  hexagramFold,
  hexagramFoldBlock,
  hexagramSequenceHash,
  hexagramSequenceHashDetailed,
  merkabaDigest,
  merkabaHashTraceLines,
  merkabaSeal,
  sixFold,
  sixFoldBandMix,
  tetrahedronFaces,
  toHex,
  triFold,
} from "./hexagramSequenceHash";

function dualSha256Hex(message: string | Uint8Array): string {
  return toHex(dualSha256(message));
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
        if (((a[i] >> bit) & 1) !== ((b[i] >> bit) & 1)) diff++;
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
    expect(steps.every((s) => s.isoNote)).toBe(true);
  });

  it("hexagram fold splits into upper and lower halves", () => {
    const state = new Uint8Array(32).map((_, i) => i);
    const { upper, lower } = hexagramFold(state);
    expect(upper).toHaveLength(32);
    expect(lower).toHaveLength(32);
    expect(toHex(upper)).not.toBe(toHex(lower));
  });

  it("hexagramFoldBlock bisects 512-bit SHA block", () => {
    const block = buildSha256Block512(new TextEncoder().encode("hello"));
    const { upper, lower } = hexagramFoldBlock(block);
    expect(upper).toEqual(block.slice(0, 32));
    expect(lower).toEqual(block.slice(32, 64));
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

  it("sixFoldBandMix produces 32-byte band state", () => {
    const block = buildSha256Block512(new Uint8Array(32).fill(0xab));
    expect(sixFoldBandMix(block)).toHaveLength(32);
  });

  it("cube trace projects eight corners", () => {
    const corners = cubeTrace(new Uint8Array(32).fill(0x33));
    expect(corners).toHaveLength(8);
    expect(corners.every((c) => c.length === 32)).toBe(true);
  });

  it("cubeTraceFromBlock yields eight octant corners", () => {
    const block = buildSha256Block512(new TextEncoder().encode("x"));
    const corners = cubeTraceFromBlock(block);
    expect(corners).toHaveLength(8);
    expect(corners[0].slice(0, 8)).toEqual(block.slice(0, 8));
  });

  it("merkaba seal compresses eight corners to 32 bytes", () => {
    const corners = cubeTrace(new Uint8Array(32).fill(0x77));
    expect(merkabaSeal(corners)).toHaveLength(32);
  });

  it("merkabaDigest binds tip hash and message", () => {
    const r = merkabaDigest(ZERO_TIP, "lab-message");
    expect(r.kind).toBe("hexagram-sequence-hash");
    expect(r.mode).toBe("bitcoin-isomorph");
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
    expect(lines.some((l) => l.includes("Bitcoin-isomorph Merkaba: dual SHA256 verified"))).toBe(
      true,
    );
  });

  describe("known test vectors (bitcoin-isomorph = dual SHA-256)", () => {
    it("empty string", () => {
      expect(toHex(hexagramSequenceHash(""))).toBe(
        "5df6e0e2761359d30a8275058e299fcc0381534545f55cf43e41983f5d4c9456",
      );
    });

    it("hello", () => {
      expect(toHex(hexagramSequenceHash("hello"))).toBe(
        "9595c9df90075148eb06860365df33584b75bff782a510c6cd4883a419833d50",
      );
    });

    it("merkabaDigest lab vector", () => {
      const msgBytes = new TextEncoder().encode("aqai-chipset-lab");
      const bound = new Uint8Array(msgBytes.length + 32);
      bound.set(msgBytes);
      const r = merkabaDigest(ZERO_TIP, "aqai-chipset-lab");
      expect(r.digestHex).toBe(dualSha256Hex(bound));
      expect(r.attestationRootHex).toBe(
        "1925ace1bb158e462f0d7115c53cd303f441d9670e4bd141d2b5fa67fc7c6baf",
      );
    });
  });

  describe("vs dual SHA-256 (Bitcoin-style)", () => {
    it("default bitcoin-isomorph mode matches SHA256(SHA256(msg))", () => {
      for (const msg of ["", "hello", "aqai-chipset-lab", "Bitcoin block header probe"]) {
        expect(toHex(hexagramSequenceHash(msg))).toBe(dualSha256Hex(msg));
      }
    });

    it("merkabaDigest matches dual SHA-256 on the same bound preimage", () => {
      const r = merkabaDigest(ZERO_TIP, "aqai-chipset-lab");
      const tipBytes = new Uint8Array(32);
      const msgBytes = new TextEncoder().encode("aqai-chipset-lab");
      const bound = new Uint8Array(msgBytes.length + 32);
      bound.set(msgBytes);
      bound.set(tipBytes, msgBytes.length);
      expect(r.digestHex).toBe(dualSha256Hex(bound));
    });

    it("80-byte header sample matches dual SHA-256", () => {
      const header = new Uint8Array(80);
      header.set([0x01, 0x00, 0x00, 0x00]);
      expect(toHex(hexagramSequenceHash(header))).toBe(toHex(sha256(sha256(header))));
    });
  });

  describe("geometry mode (legacy Caduceus pipeline)", () => {
    it("differs from dual SHA-256", () => {
      for (const msg of ["", "hello", "aqai-chipset-lab"]) {
        expect(toHex(hexagramSequenceHash(msg, { mode: "geometry" }))).not.toBe(
          dualSha256Hex(msg),
        );
      }
    });

    it("preserves legacy known vectors", () => {
      expect(toHex(hexagramSequenceHash("", { mode: "geometry" }))).toBe(
        "b39cb92a7bd9e63e0f6240538a7b7b02315d1801e9eb4bf84004c22fb94851f7",
      );
      expect(toHex(hexagramSequenceHash("hello", { mode: "geometry" }))).toBe(
        "142b7306bbb9e09ef922882ee836514d701bdf6641f960377adce46d5fcb5542",
      );
    });
  });
});
