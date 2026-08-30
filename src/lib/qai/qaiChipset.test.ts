import { describe, expect, it } from "vitest";
import { braid, decodeInstr, encodeCadR } from "./qaiChipset";

describe("qaiChipset ISA", () => {
  it("round-trips CAD.BRAID encoding", () => {
    const w = encodeCadR(0x01, 1, 2, 3);
    const d = decodeInstr(w);
    expect(d.opc).toBe(0xc);
    expect(d.fun).toBe(0x01);
    expect(d.rd).toBe(1);
    expect(d.rs1).toBe(2);
    expect(d.rs2).toBe(3);
    expect(d.mnem).toBe("CAD.BRAID");
  });

  it("braids without throwing", () => {
    const out = braid(0x1111n, 0x2222n);
    expect(out).not.toBe(0n);
  });
});
