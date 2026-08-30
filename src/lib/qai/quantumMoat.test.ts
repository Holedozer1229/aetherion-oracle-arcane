import { describe, expect, it } from "vitest";
import {
  COMPOUNDING_FLYWHEEL,
  KILL_SCENARIOS,
  MOAT_LAYERS,
  UNSTOPPABLE_FORCE,
  combinedMoatSuperpowerIndex,
  compoundingFlywheelTraceLines,
  flywheelAscii,
  killScenariosTraceLines,
  moatIndex,
  quantumMoatTraceLines,
  unstoppableForceTraceLines,
} from "./quantumMoat";

describe("quantumMoat", () => {
  it("defines seven moat layers with live and roadmap status", () => {
    expect(MOAT_LAYERS).toHaveLength(7);
    expect(MOAT_LAYERS.some((l) => l.status === "live")).toBe(true);
    expect(MOAT_LAYERS.some((l) => l.status === "roadmap")).toBe(true);
    expect(MOAT_LAYERS[0].anchor).toMatch(/caduceus\.seal\.v1/);
  });

  it("UNSTOPPABLE_FORCE includes honesty rails and checklist", () => {
    expect(UNSTOPPABLE_FORCE.honestyRails.length).toBeGreaterThanOrEqual(4);
    expect(UNSTOPPABLE_FORCE.checklist.some((c) => c.required)).toBe(true);
    expect(UNSTOPPABLE_FORCE.thesis).toMatch(/compounding/i);
    expect(UNSTOPPABLE_FORCE.thesis).not.toMatch(/already won/i);
  });

  it("COMPOUNDING_FLYWHEEL closes the loop", () => {
    expect(COMPOUNDING_FLYWHEEL.length).toBeGreaterThanOrEqual(5);
    expect(COMPOUNDING_FLYWHEEL[COMPOUNDING_FLYWHEEL.length - 1].stage).toBe(
      "compound",
    );
  });

  it("KILL_SCENARIOS are honest about hyperscaler rebuild", () => {
    expect(KILL_SCENARIOS.some((k) => k.id === "ground-up-rebuild")).toBe(true);
    expect(KILL_SCENARIOS.every((k) => k.mitigation.length > 0)).toBe(true);
  });

  it("moatIndex scores live layers higher than roadmap-only", () => {
    const m = moatIndex();
    expect(m.totalLayers).toBe(7);
    expect(m.liveLayers).toBeGreaterThan(0);
    expect(m.liveScore).toBeLessThanOrEqual(m.maxScore);
    expect(m.lines[0]).toMatch(/QUANTUM MOAT/i);
  });

  it("combinedMoatSuperpowerIndex merges category margin and moat score", () => {
    const c = combinedMoatSuperpowerIndex();
    expect(c.combinedScore).toBeGreaterThan(c.superpower.margin);
    expect(c.lines[0]).toMatch(/COMBINED/i);
  });

  it("trace helpers emit flywheel and kill scenarios", () => {
    expect(flywheelAscii().join("\n")).toMatch(/ADOPT/);
    expect(quantumMoatTraceLines().join("\n")).toMatch(/seven layers/i);
    expect(unstoppableForceTraceLines().join("\n")).toMatch(/CHECKLIST/);
    expect(compoundingFlywheelTraceLines().join("\n")).toMatch(/COMPOUNDING/i);
    expect(killScenariosTraceLines().join("\n")).toMatch(/KILL SCENARIOS/);
  });
});
