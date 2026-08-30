import { describe, expect, it } from "vitest";
import { buildWordGlyph, glyphPathD } from "./wordGlyph";

describe("wordGlyph", () => {
  it("gives every word exactly one canonical glyph — deterministic", () => {
    const a = buildWordGlyph("aetherion");
    const b = buildWordGlyph("Aetherion  ");
    expect(a).toEqual(b);
    expect(a.points).toHaveLength(8);
    expect(a.sealShort).toMatch(/^[0-9a-f]{12}$/);
    expect(a.hexagramLines).toHaveLength(6);
    expect(a.hue).toBeGreaterThanOrEqual(0);
    expect(a.hue).toBeLessThan(360);
  });

  it("distinguishes words — different words, different geometry", () => {
    const light = buildWordGlyph("light");
    const shadow = buildWordGlyph("shadow");
    expect(light.points).not.toEqual(shadow.points);
    expect(light.sealShort).not.toBe(shadow.sealShort);
  });

  it("keeps vertices inside the canvas and the path closed", () => {
    for (const w of ["satoshi", "zksync", "love", "xyzzy123"]) {
      const g = buildWordGlyph(w);
      for (const p of g.points) {
        expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(93.5);
      }
      const d = glyphPathD(g.points);
      expect(d.startsWith("M ")).toBe(true);
      expect(d.endsWith(" Z")).toBe(true);
    }
  });

  it("defaults the empty word to aetherion and carries real phonemes", () => {
    const g = buildWordGlyph("   ");
    expect(g.word).toBe("aetherion");
    expect(g.phonemes.length).toBeGreaterThan(0);
  });
});
