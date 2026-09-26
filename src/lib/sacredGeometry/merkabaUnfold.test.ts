import { describe, expect, it } from "vitest";
import { hexagramSequenceHash, toHex } from "./hexagramSequenceHash";
import {
  extractMessageFromSha256Block,
  merkabaFold,
  merkabaRoundTripBatch,
  merkabaUnfold,
  merkabaUnfoldGeometryOnly,
  MERKABA_UNFOLD_NARRATIVE,
  unfoldBlockFromCubeOctants,
  unfoldHexagramFold,
  unfoldHexagramFoldBlock,
  unfoldMerkabaInterlock,
  unfoldMixXor,
  unfoldRotateBytes,
} from "./merkabaUnfold";
import { buildSha256Block512, cubeTraceFromBlock, hexagramFold, hexagramFoldBlock, mixXor } from "./hexagramSequenceHash";

describe("merkabaUnfold inverses", () => {
  it("unfoldRotateBytes inverts rotation", () => {
    const state = new Uint8Array(32).map((_, i) => i);
    const rotated = unfoldRotateBytes(unfoldRotateBytes(state, 11), 32 - 11);
    expect(Array.from(rotated)).toEqual(Array.from(state));
  });

  it("unfoldHexagramFoldBlock rejoins 512-bit block", () => {
    const block = buildSha256Block512(new TextEncoder().encode("hello"));
    const { upper, lower } = hexagramFoldBlock(block);
    expect(Array.from(unfoldHexagramFoldBlock(upper, lower))).toEqual(Array.from(block));
  });

  it("unfoldBlockFromCubeOctants inverts cubeTraceFromBlock", () => {
    const block = buildSha256Block512(new TextEncoder().encode("test"));
    const corners = cubeTraceFromBlock(block);
    expect(Array.from(unfoldBlockFromCubeOctants(corners))).toEqual(Array.from(block));
  });

  it("unfoldMixXor recovers XOR operand", () => {
    const a = new Uint8Array(32).fill(0xaa);
    const b = new Uint8Array(32).fill(0x55);
    const c = mixXor([a, b]);
    expect(Array.from(unfoldMixXor(c, b))).toEqual(Array.from(a));
  });

  it("extractMessageFromSha256Block strips padding", () => {
    const msg = new TextEncoder().encode("hello");
    const block = buildSha256Block512(msg);
    expect(Array.from(extractMessageFromSha256Block(block)!)).toEqual(Array.from(msg));
  });

  it("unfoldHexagramFold verifies ledger preimage", () => {
    const pre = new Uint8Array(32).map((_, i) => (i * 7) & 0xff);
    const { upper, lower } = hexagramFold(pre);
    const { verified, state } = unfoldHexagramFold(upper, lower, pre);
    expect(verified).toBe(true);
    expect(Array.from(state!)).toEqual(Array.from(pre));
  });

  it("unfoldMerkabaInterlock verifies interlock", () => {
    const { ledger } = merkabaFold("seal-check", { mode: "geometry" });
    const sealStep = ledger.steps.find((s) => s.id === "merkaba_seal")!;
    const interlock = sealStep.state.interlock!;
    const corners = sealStep.state.corners!.split("|").map((h) =>
      Uint8Array.from(h.match(/.{2}/g)!.map((x) => parseInt(x, 16))),
    );
    const { verified } = unfoldMerkabaInterlock(
      Uint8Array.from(interlock.match(/.{2}/g)!.map((x) => parseInt(x, 16))),
      corners,
    );
    expect(verified).toBe(true);
  });
});

describe("merkabaFold / merkabaUnfold round-trip", () => {
  it("geometry mode: hello round-trip", () => {
    const { digestHex, ledger } = merkabaFold("hello", { mode: "geometry" });
    const unfolded = merkabaUnfold(digestHex, ledger);
    expect(unfolded.verified).toBe(true);
    expect(unfolded.messageText).toBe("hello");
  });

  it("geometry mode matches hexagramSequenceHash digest", () => {
    const msg = "aqai-chipset-lab";
    const { digestHex } = merkabaFold(msg, { mode: "geometry" });
    expect(digestHex).toBe(toHex(hexagramSequenceHash(msg, { mode: "geometry" })));
  });

  it("bitcoin-isomorph mode: hello round-trip via ledger", () => {
    const { digestHex, ledger } = merkabaFold("hello", { mode: "bitcoin-isomorph" });
    const unfolded = merkabaUnfold(digestHex, ledger);
    expect(unfolded.verified).toBe(true);
    expect(unfolded.messageText).toBe("hello");
    expect(digestHex).toBe(toHex(hexagramSequenceHash("hello")));
  });

  it("ledger carries narrative", () => {
    const { ledger } = merkabaFold("x", { mode: "geometry" });
    expect(ledger.narrative).toBe(MERKABA_UNFOLD_NARRATIVE);
    expect(ledger.steps).toHaveLength(6);
  });

  it("100+ random geometry round-trips", () => {
    const batch = merkabaRoundTripBatch(120, "geometry");
    expect(batch.passed).toBe(120);
    expect(batch.failed).toHaveLength(0);
  });

  it("100+ random bitcoin-isomorph round-trips", () => {
    const batch = merkabaRoundTripBatch(110, "bitcoin-isomorph");
    expect(batch.passed).toBe(110);
    expect(batch.failed).toHaveLength(0);
  });

  it("rejects digest/ledger mismatch", () => {
    const { ledger } = merkabaFold("mismatch", { mode: "geometry" });
    expect(() => merkabaUnfold("0".repeat(64), ledger)).toThrow(/digest does not match/);
  });
});

describe("merkabaUnfoldGeometryOnly", () => {
  it("returns digest without message for geometry mode", () => {
    const { digestHex } = merkabaFold("probe", { mode: "geometry" });
    const r = merkabaUnfoldGeometryOnly(digestHex, { mode: "geometry" });
    expect(r.message).toBeNull();
    expect(r.recovered.digest).toBe(digestHex);
    expect(r.sha256Boundaries.length).toBeGreaterThan(0);
  });

  it("recovers pass-2 block from partial ledger in bitcoin-isomorph", () => {
    const { digestHex, ledger } = merkabaFold("partial", { mode: "bitcoin-isomorph" });
    const r = merkabaUnfoldGeometryOnly(digestHex, { mode: "bitcoin-isomorph", partialLedger: ledger });
    expect(r.recovered.pass2Block).toBeDefined();
    expect(r.steps.some((s) => s.id === "cube_trace")).toBe(true);
  });
});
