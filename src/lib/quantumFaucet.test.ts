import { describe, expect, it } from "vitest";
import {
  GHOST_WINTER_MULTIPLIER,
  QUANTUM_VOICE_COUNT,
  QUANTUM_VOICES,
  allVoiceProbabilities,
  dryRunClaim,
  voiceWeightTotal,
} from "./quantumFaucet";

describe("quantumFaucet", () => {
  it("defines 16 voices with descending weights", () => {
    expect(QUANTUM_VOICE_COUNT).toBe(16);
    expect(QUANTUM_VOICES).toHaveLength(16);
    expect(QUANTUM_VOICES[0].weight).toBe(16);
    expect(QUANTUM_VOICES[15].weight).toBe(1);
    expect(voiceWeightTotal(false)).toBe(136);
  });

  it("Ghost Winter applies 29× multiplier to total weight", () => {
    expect(GHOST_WINTER_MULTIPLIER).toBe(29);
    expect(voiceWeightTotal(true)).toBe(136 * 29);
  });

  it("probabilities sum to ~1 in standard and ghost winter modes", () => {
    for (const ghostWinter of [false, true]) {
      const probs = allVoiceProbabilities(ghostWinter);
      const sum = probs.reduce((s, p) => s + p.probability, 0);
      expect(sum).toBeCloseTo(1, 10);
    }
  });

  it("dry-run claim enforces cap and stays simulated", () => {
    const claim = dryRunClaim({ voiceId: 1, ghostWinter: true, seed: "test-seed" });
    expect(claim.simulated).toBe(true);
    expect(claim.multiplier).toBe(29);
    expect(claim.awardedWei <= 1_000_000_000_000_000n).toBe(true);
    expect(claim.claimDigest.startsWith("0x")).toBe(true);
  });

  it("rejects invalid voice id", () => {
    expect(() => dryRunClaim({ voiceId: 99 })).toThrow(/out of range/);
  });
});
