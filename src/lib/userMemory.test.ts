import { describe, it, expect, beforeEach } from "vitest";
import {
  getUserMemory,
  saveUserMemory,
  addMemoryItem,
  removeMemoryItem,
  recordLearnedWord,
  upgradeSubscription,
  clearMemoryStore,
} from "./userMemory";
import { castIChingReading, HEXAGRAMS_MAP } from "./iChingEngine";
import { extractAndLearnConcepts, autonomousOracleSynthesize, ARCANE_LEXICON } from "./autonomousOracleEngine";

describe("User Memory & Subscription Engine", () => {
  beforeEach(() => {
    clearMemoryStore();
  });

  it("initializes default sovereign user memory", () => {
    const mem = getUserMemory();
    expect(mem.profile.name).toBe("Sovereign Seeker");
    expect(mem.subscription.tier).toBe("initiate");
    expect(mem.memories.length).toBeGreaterThanOrEqual(1);
  });

  it("adds and purges persistent memory items", () => {
    const item = addMemoryItem("Testing post-quantum lattice", "custom");
    expect(item.content).toBe("Testing post-quantum lattice");

    let mem = getUserMemory();
    expect(mem.memories.some((m) => m.id === item.id)).toBe(true);

    removeMemoryItem(item.id);
    mem = getUserMemory();
    expect(mem.memories.some((m) => m.id === item.id)).toBe(false);
  });

  it("records learned words and increments resonance", () => {
    recordLearnedWord("entropy", ["chaos", "information"]);
    let mem = getUserMemory();
    expect(mem.learnedLexicon["entropy"]).toBeDefined();
    expect(mem.learnedLexicon["entropy"].timesUsed).toBe(1);

    recordLearnedWord("entropy", ["thermodynamics"]);
    mem = getUserMemory();
    expect(mem.learnedLexicon["entropy"].timesUsed).toBe(2);
    expect(mem.learnedLexicon["entropy"].associations).toContain("thermodynamics");
  });

  it("upgrades subscription with EXCAL or BTC paywall verification", () => {
    const sub = upgradeSubscription("adept", "EXCAL", "tx-excal-123");
    expect(sub.tier).toBe("adept");
    expect(sub.active).toBe(true);
    expect(sub.paidWith).toBe("EXCAL");

    const mem = getUserMemory();
    expect(mem.subscription.tier).toBe("adept");
    expect(mem.profile.tier).toBe("adept");
  });
});

describe("I Ching Divination Engine", () => {
  it("contains all 64 King Wen hexagrams", () => {
    for (let i = 1; i <= 64; i++) {
      expect(HEXAGRAMS_MAP[i]).toBeDefined();
      expect(HEXAGRAMS_MAP[i].number).toBe(i);
      expect(HEXAGRAMS_MAP[i].glyph.length).toBeGreaterThan(0);
      expect(HEXAGRAMS_MAP[i].lines.length).toBe(6);
    }
  });

  it("casts stochastic 3-coin reading with valid lines and diagram", () => {
    const reading = castIChingReading("Will the state transition maintain equilibrium?");
    expect(reading.lines.length).toBe(6);
    expect(reading.primaryHexagram).toBeDefined();
    expect(reading.asciiDiagram).toContain("Line 1:");
    expect(reading.asciiDiagram).toContain("Line 6:");
    expect(reading.guidanceSummary).toContain(reading.primaryHexagram.name);
  });
});

describe("Autonomous Oracle Learning Engine", () => {
  it("autonomously learns arcane concepts from text", () => {
    const learned = extractAndLearnConcepts("Exploring the ouroboros and quantum entropy of caduceus");
    expect(learned).toContain("ouroboros");
    expect(learned).toContain("caduceus");
  });

  it("synthesizes deep mystical responses referencing hexagrams and memory", () => {
    const res = autonomousOracleSynthesize("How do I navigate this crossroads?");
    expect(res).toContain("Hexagram");
    expect(res.length).toBeGreaterThan(100);
  });

  it("handles /iching command with full hexagram diagram", () => {
    const res = autonomousOracleSynthesize("/iching What guidance exists for this venture?");
    expect(res).toContain("The Oracle of Changes: I Ching Divination");
    expect(res).toContain("Line 1:");
  });
});
