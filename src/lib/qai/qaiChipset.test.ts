import { describe, expect, it } from "vitest";
import {
  braid,
  decodeInstr,
  dominationIndex,
  encodeCadR,
  epScan,
  pomStep,
  QUANTUM_AI_PILLARS,
  skinLocalize,
  sphinxFold,
  superpowerIndex,
  WORLD_DOMINANCE_THESIS,
} from "./qaiChipset";

describe("qaiChipset paradigm ISA", () => {
  it("round-trips CAD.BRAID, SKIN, EP, SPHINX, UNITY", () => {
    expect(decodeInstr(encodeCadR(0x01, 1, 2, 3)).mnem).toBe("CAD.BRAID");
    expect(decodeInstr(encodeCadR(0x08, 5, 4, 0)).mnem).toBe("CAD.SKIN");
    expect(decodeInstr(encodeCadR(0x09, 6, 7, 8)).mnem).toBe("CAD.EP");
    expect(decodeInstr(encodeCadR(0x0c, 10, 9, 1)).mnem).toBe("CAD.SPHINX");
    expect(decodeInstr(encodeCadR(0x10, 16, 1, 0)).mnem).toBe("CAD.UNITY");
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

  it("braid, PoM, and sphinxFold are deterministic", () => {
    expect(braid(1n, 2n)).toBe(braid(1n, 2n));
    expect(pomStep(99n, 3)).toBe(pomStep(99n, 3));
    expect(sphinxFold(1n, 2n)).toBe(sphinxFold(1n, 2n));
  });

  it("domination index beats best rival on category axes", () => {
    const d = dominationIndex();
    expect(d.margin).toBeGreaterThan(20);
    expect(d.aqai).toBeGreaterThan(d.bestRival);
  });

  it("superpower index includes pillars and thesis", () => {
    const s = superpowerIndex();
    expect(s.pillars).toHaveLength(3);
    expect(s.thesis.markets).toHaveLength(3);
    expect(s.lines[0]).toMatch(/SUPERPOWER/i);
    expect(QUANTUM_AI_PILLARS[0].name).toMatch(/Quantum-class/i);
    expect(WORLD_DOMINANCE_THESIS.honestyRails.length).toBeGreaterThan(0);
  });
});
