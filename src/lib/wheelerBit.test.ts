import { describe, it, expect } from "vitest";
import { collapseIntent, formatBitRibbon } from "./wheelerBit";

describe("wheelerBit", () => {
  it("collapses the same intent to the same hash every time", async () => {
    const a = await collapseIntent("excalibur");
    const b = await collapseIntent("excalibur");
    expect(a.hashHex).toBe(b.hashHex);
    expect(a.hexNumber).toBe(b.hexNumber);
    expect(a.lines).toHaveLength(6);
  });

  it("changes measurement when the intent changes", async () => {
    const a = await collapseIntent("bitcoin");
    const b = await collapseIntent("bit");
    expect(a.hashHex).not.toBe(b.hashHex);
  });

  it("produces a 256-bit string and valid hexagram lines", async () => {
    const m = await collapseIntent("wheeler");
    expect(m.bits).toHaveLength(256);
    expect(m.hashHex).toHaveLength(64);
    expect(m.ones).toBeGreaterThan(0);
    expect(m.ones).toBeLessThan(256);
    expect(m.lines.every((l) => l === 0 || l === 1)).toBe(true);
  });

  it("formats a bit ribbon in byte groups", () => {
    expect(formatBitRibbon("1010101011110000", 2)).toBe("10101010 11110000");
  });
});
