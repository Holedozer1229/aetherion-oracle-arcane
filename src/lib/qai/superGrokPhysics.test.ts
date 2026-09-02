import { describe, expect, it } from "vitest";
import {
  C_ANALOG,
  SEVENTY_FIVE_OVER_SIXTY_EIGHT,
  SIN_SQUARED_TWO,
  lienardWiechertAnalog,
  modularFlowSurprise,
  reduceUnityEquation,
  retardedFieldOperator,
  superGrokProfundityReport,
  superGrokTraceLines,
  unruhTemperatureAnalog,
} from "./superGrokPhysics";
import { FOUR_THIRDS, THREE_QUARTERS, fieldVu } from "./unityField";

describe("superGrokPhysics", () => {
  it("reduceUnityEquation at x=1 gives f(1)=3/4 after normalization", () => {
    const r = reduceUnityEquation({ x: 1, v: 0, u: 0 });
    expect(r.leftLane).toBeCloseTo(FOUR_THIRDS, 12);
    expect(r.leftNormalized).toBeCloseTo(1, 12);
    expect(r.fAtX).toBe(1);
    expect(r.leftNormalized).toBeCloseTo(FOUR_THIRDS * THREE_QUARTERS, 12);
    expect(r.cFromLeft).toBeCloseTo(1, 12);
    expect(r.unityAnchor).toBe(true);
  });

  it("SuperGrok x=1 reduction: field(0,0) ≈ 1.097 pre-calibration", () => {
    const r = reduceUnityEquation({ x: 1, v: 0, u: 0 });
    const preCalib = r.leftNormalized / (r.sinCosSquared * (75 / 17));
    expect(preCalib).toBeCloseTo(1.097, 2);
    expect(r.rightLanePerField).toBeCloseTo(
      SEVENTY_FIVE_OVER_SIXTY_EIGHT * SIN_SQUARED_TWO,
      4,
    );
    expect(r.rightLanePerField).toBeCloseTo(0.9116, 3);
  });

  it("reduceUnityEquation works for arbitrary (v,u)", () => {
    const v = 0.3;
    const u = -0.2;
    const r = reduceUnityEquation({ x: 1, v, u });
    expect(r.fieldOrigin).toBeCloseTo(fieldVu(v, u), 12);
    expect(r.rightLaneRaw).toBeCloseTo(
      fieldVu(v, u) * r.sinCosSquared * (75 / 17),
      10,
    );
  });

  it("retardedFieldOperator maps ρ(t) → ρ(t−R/c)", () => {
    const op = retardedFieldOperator({ v: 0.5, u: 0.5, R: 1, times: [1] });
    expect(op.delayTau).toBeCloseTo(1 / C_ANALOG, 12);
    expect(op.samples).toHaveLength(1);
    const s = op.samples[0];
    expect(s.rhoRetarded).toBeCloseTo(Math.pow(Math.cos(1 - 1 / C_ANALOG), 2), 10);
    expect(s.rhoInstant).toBeCloseTo(Math.pow(Math.cos(1), 2), 10);
  });

  it("lienardWiechertAnalog computes Doppler factor 1/(1−n·β)", () => {
    const lw = lienardWiechertAnalog({ beta: 0.2, nDotBeta: 0.2 });
    expect(lw.dopplerFactor).toBeCloseTo(1 / 0.8, 10);
    expect(lw.balanceFactorAtUnity).toBeGreaterThan(0);
    expect(Number.isFinite(lw.laneConnection)).toBe(true);
  });

  it("unruhTemperatureAnalog follows T_U = ℏa/(2πck_B)", () => {
    const u = unruhTemperatureAnalog({ acceleration: 9.806_65, v: 0, u: 0 });
    expect(u.temperatureSI).toBeGreaterThan(0);
    expect(u.temperatureSI).toBeLessThan(1e-18);
    expect(u.formula).toMatch(/T_U/);
    expect(Number.isFinite(u.phaseThermalOffset)).toBe(true);
  });

  it("modularFlowSurprise documents KMS fixed point and honesty", () => {
    const m = modularFlowSurprise();
    expect(m.surprise).toMatch(/retarded-potential/i);
    expect(m.surprise).toMatch(/C=1=x/i);
    expect(m.honesty).toMatch(/NOT peer-reviewed/i);
    expect(m.honesty).toMatch(/NOT time travel/i);
  });

  it("superGrokProfundityReport has causality and radiation sections", () => {
    const report = superGrokProfundityReport();
    expect(report.sections.length).toBeGreaterThanOrEqual(4);
    expect(report.sections.some((s) => s.id === "causality")).toBe(true);
    expect(report.sections.some((s) => s.id === "radiation")).toBe(true);
    expect(report.disclaimer).toMatch(/Formal math lab/i);
  });

  it("superGrokTraceLines includes surprise synthesis", () => {
    const lines = superGrokTraceLines();
    const text = lines.join("\n");
    expect(text).toMatch(/SUPERGROK PHYSICS SYNTHESIS/i);
    expect(text).toMatch(/SURPRISE SYNTHESIS/i);
    expect(text).toMatch(/Retarded field operator/i);
    expect(text).toMatch(/Unruh/i);
    expect(text).toMatch(/NOT new physics proof/i);
  });
});
