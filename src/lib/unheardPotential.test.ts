import { describe, expect, it } from "vitest";
import {
  BITCOIN_GENESIS_EPOCH_MS,
  composeUnheardPotential,
  composeUnheardPotentialAtGenesis,
  computePotentialScore,
  foldResonanceMeet,
  kpExcitationFactor,
  summarizePotential,
  walkResonanceRing,
} from "./unheardPotential";
import { octonionNorm } from "./quantumCaduceus";

describe("unheardPotential", () => {
  it("is deterministic for the same phrase and epoch", () => {
    const a = composeUnheardPotential({ phrase: "unheard potential", epochMs: BITCOIN_GENESIS_EPOCH_MS });
    const b = composeUnheardPotential({ phrase: "unheard potential", epochMs: BITCOIN_GENESIS_EPOCH_MS });
    expect(a.seal).toBe(b.seal);
    expect(a.potential.score).toBe(b.potential.score);
    expect(a.glyph.sealShort).toBe(b.glyph.sealShort);
  });

  it("genesis helper anchors epoch", () => {
    const u = composeUnheardPotentialAtGenesis("caduceus");
    expect(u.epochMs).toBe(BITCOIN_GENESIS_EPOCH_MS);
    expect(u.nucleus).toBe("caduceus");
    expect(u.honesty.mintsNothing).toBe(true);
    expect(u.honesty.notBtcPeg).toBe(true);
  });

  it("walks synonym and antonym rings from the nucleus", () => {
    const steps = walkResonanceRing("light", 2);
    expect(steps[0]?.role).toBe("nucleus");
    expect(steps.some((s) => s.role === "synonym")).toBe(true);
    expect(steps.some((s) => s.role === "antonym")).toBe(true);
    const meet = foldResonanceMeet(steps);
    expect(octonionNorm(meet)).toBeCloseTo(1, 8);
  });

  it("scores in [0,1] and responds to Kp gently", () => {
    const base = computePotentialScore({
      harmony: 0.7,
      harmonicEnergy: 0.5,
      schumann: 1e-6,
      kpFactor: null,
    });
    const storm = computePotentialScore({
      harmony: 0.7,
      harmonicEnergy: 0.5,
      schumann: 1e-6,
      kpFactor: kpExcitationFactor(9),
    });
    expect(base).toBeGreaterThanOrEqual(0);
    expect(base).toBeLessThanOrEqual(1);
    expect(storm).toBeGreaterThan(base);
    expect(kpExcitationFactor(null)).toBeNull();
  });

  it("summary names the score and honesty lock", () => {
    const u = composeUnheardPotential({ phrase: "resonance apex", epochMs: BITCOIN_GENESIS_EPOCH_MS });
    const text = summarizePotential(u);
    expect(text).toContain("Unheard Potential");
    expect(text).toContain(`Score ${u.potential.score}`);
    expect(text).toMatch(/not money|not an L1|not a BTC peg/i);
    expect(u.speculative.unsure).toBe(true);
    expect(u.speculative.confidence).toBe("low");
  });

  it("phrase tokens enrich the resonance field", () => {
    const u = composeUnheardPotential({
      phrase: "wisdom serpent aether",
      epochMs: BITCOIN_GENESIS_EPOCH_MS,
      walkDepth: 1,
    });
    expect(u.nucleus).toBe("wisdom");
    expect(u.resonanceField.steps.some((s) => s.role === "phrase")).toBe(true);
    expect(u.seal).toMatch(/^[0-9a-f]{64}$/);
  });
});
