import { describe, expect, it } from "vitest";
import {
  braid,
  decodeInstr,
  encodeCadR,
  epScan,
  pomStep,
  skinLocalize,
} from "./qaiChipset";

describe("qaiChipset paradigm ISA", () => {
  it("round-trips CAD.BRAID and CAD.SKIN", () => {
    expect(decodeInstr(encodeCadR(0x01, 1, 2, 3)).mnem).toBe("CAD.BRAID");
    expect(decodeInstr(encodeCadR(0x08, 5, 4, 0)).mnem).toBe("CAD.SKIN");
    expect(decodeInstr(encodeCadR(0x09, 6, 7, 8)).mnem).toBe("CAD.EP");
  });

  it("skin-localizes mass to the high-hop edge", () => {
    const right = skinLocalize(16, 1.5, 0.4);
    const left = skinLocalize(16, 0.4, 1.5);
    expect(right[15]).toBeGreaterThan(right[0]);
    expect(left[0]).toBeGreaterThan(left[15]);
  });

  it("EP scan marks PT-broken above κ", () => {
    expect(epScan(0.5, 1).ptBroken).toBe(false);
    expect(epScan(1.2, 1).ptBroken).toBe(true);
    expect(epScan(1, 1).atEp).toBe(true);
  });

  it("braid and PoM are deterministic", () => {
    expect(braid(1n, 2n)).toBe(braid(1n, 2n));
    expect(pomStep(99n, 3)).toBe(pomStep(99n, 3));
  });
});
