import { describe, expect, it } from "vitest";
import {
  PHASE_ATAN2,
  ancillaryLift,
  bellCorrelationWeights,
  berryPhaseIncrement,
  buildSpookyActionMathStatus,
  chshCorrelation,
  createSpookyActionState,
  eprPairHash,
  entanglementPhase,
  longitudinalWormholePhase,
  spookyActionStep,
  spookyNoncesForStep,
  SPOOKY_ACTION_KIND,
} from "./spookyActionMath";

describe("spookyActionMath", () => {
  it("phase anchor is arctan(2)", () => {
    expect(PHASE_ATAN2).toBeCloseTo(Math.atan(2), 12);
  });

  it("EPR hash is deterministic", () => {
    const blob = "ab".repeat(40);
    expect(eprPairHash(blob, 100, 0, 0)).toBe(eprPairHash(blob, 100, 0, 0));
    expect(eprPairHash(blob, 100, 0, 0)).toHaveLength(64);
  });

  it("ancillary lift sums to 1", () => {
    const psi = ancillaryLift(0.3, 2);
    expect(psi).toHaveLength(7);
    expect(psi.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
  });

  it("Berry phase is defined on first step", () => {
    const coords = ancillaryLift(0.2, 0);
    expect(berryPhaseIncrement(coords, null)).toBeGreaterThan(0);
  });

  it("wormhole phase wraps mod 2π", () => {
    const p = longitudinalWormholePhase(1000, 1);
    expect(p).toBeGreaterThanOrEqual(0);
    expect(p).toBeLessThan(2 * Math.PI);
  });

  it("entanglement phase includes arctan(2) anchor", () => {
    const epr = eprPairHash("00".repeat(80), 0, 0, 0);
    const theta = entanglementPhase(epr, 0, 0);
    expect(theta).toBeGreaterThan(PHASE_ATAN2 * 0.5);
  });

  it("Bell weights sum to 1", () => {
    const w = bellCorrelationWeights(Math.PI / 3);
    expect(w.plus + w.minus).toBeCloseTo(1, 9);
  });

  it("CHSH stays within classical bound", () => {
    const blob = "cd".repeat(40);
    const eprs = [0, 1, 2, 3].map((i) => eprPairHash(blob, 1, i, i)) as [
      string,
      string,
      string,
      string,
    ];
    const angles = [PHASE_ATAN2, PHASE_ATAN2 / 2, PHASE_ATAN2 * 1.5, PHASE_ATAN2 / 4] as [
      number,
      number,
      number,
      number,
    ];
    const { withinClassical } = chshCorrelation(angles, eprs);
    expect(withinClassical).toBe(true);
  });

  it("spooky step advances nonces", () => {
    const state = createSpookyActionState(42);
    const s1 = spookyActionStep(state, "00".repeat(80), 1, 0.3);
    const s2 = spookyActionStep(state, "00".repeat(80), 1, 0.3);
    expect([s1.primary, s1.extra]).not.toEqual([s2.primary, s2.extra]);
    expect(spookyNoncesForStep(s1).length).toBeGreaterThanOrEqual(1);
  });

  it("buildSpookyActionMathStatus has kind", () => {
    const st = buildSpookyActionMathStatus();
    expect(st.kind).toBe(SPOOKY_ACTION_KIND);
    expect(st.sampleStep.equations.entanglement).toContain("arctan(2)");
  });
});
