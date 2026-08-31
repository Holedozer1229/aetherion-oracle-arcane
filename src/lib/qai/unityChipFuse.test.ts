import { describe, expect, it } from "vitest";
import { decodeInstr, encodeCadR, unityGate } from "./qaiChipset";
import { unityChipFuseTraceLines, GHOST_DIAGONALS, X0_348_NEWFORMS } from "./unityChipFuse";

describe("unityChipFuse", () => {
  it("CAD.UNITY encodes and decodes", () => {
    const word = encodeCadR(0x10, 7, 1, 0);
    const dec = decodeInstr(word);
    expect(dec.mnem).toBe("CAD.UNITY");
    expect(dec.rd).toBe(7);
    expect(dec.rs1).toBe(1);
  });

  it("unityGate returns cos(0)=1 and flags x=1 anchor", () => {
    expect(unityGate(1n)).toEqual({ out: 1n, atX1: true });
    expect(unityGate(2n)).toEqual({ out: 1n, atX1: false });
  });

  it("unityChipFuseTraceLines includes ISA, RTL, and newform grid", async () => {
    const lines = await unityChipFuseTraceLines("vitest");
    const text = lines.join("\n");
    expect(text).toMatch(/CAD\.UNITY/);
    expect(text).toMatch(/unity_gate\.sv/);
    expect(text).toMatch(/348\.2\.a\.c/);
    expect(text).toMatch(/ghost diagonal/i);
    expect(text).toMatch(/sha-256/);
    expect(X0_348_NEWFORMS).toHaveLength(4);
    expect(GHOST_DIAGONALS).toHaveLength(2);
  });
});
