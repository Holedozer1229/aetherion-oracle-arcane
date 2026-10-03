import { describe, expect, it } from "vitest";
import {
  analyzeRgFixedPoint,
  buildEprBridgeLink,
  buildQuditEmbedding,
  classifyRgFixedPoint,
  computeSealCurrentField,
  computeSideResidual,
  frontierHonestyRails,
  frontierReport,
  retardedPotentialEvaluation,
  rgStep,
  runCrtSieveLane,
  sweepParameterAtlas,
  sweepSensitivity,
  unityFieldFrontierTraceLines,
  DELTA_28_OFFSET,
  GCD_256_4,
} from "./unityFieldFrontier";
import { verifyUnityField } from "./unityField";

describe("unityFieldFrontier", () => {
  it("computeSideResidual is zero at unity anchor", () => {
    expect(computeSideResidual(0, 0, 1)).toBeLessThan(1e-10);
  });

  it("parameter atlas finds unity anchor on manifold", () => {
    const atlas = sweepParameterAtlas({
      xSteps: 5,
      vSteps: 5,
      uSteps: 5,
      xRange: [0.8, 1.2],
      vRange: [-0.2, 0.2],
      uRange: [-0.2, 0.2],
    });
    expect(atlas.points.length).toBe(125);
    expect(atlas.minResidual).toBeLessThan(1e-8);
    expect(atlas.unityAnchorFound).toBe(true);
    expect(atlas.manifoldCount).toBeGreaterThan(0);
  });

  it("atlas ridge points include locally minimal residuals", () => {
    const atlas = sweepParameterAtlas({ xSteps: 3, vSteps: 3, uSteps: 3 });
    const ridges = atlas.ridgePoints.filter((p) => p.isRidge);
    expect(ridges.length).toBeGreaterThan(0);
  });

  it("rgStep converges toward unity fixed point from x0=1.2", () => {
    const analysis = analyzeRgFixedPoint(0, 0, 1.2, 64);
    expect(analysis.iterations.length).toBeGreaterThan(1);
    expect(Math.abs(analysis.fixedPoint - 1)).toBeLessThan(0.5);
    expect(["attracting", "repelling", "neutral", "undefined"]).toContain(
      analysis.classification,
    );
  });

  it("classifyRgFixedPoint at origin returns valid classification", () => {
    const c = classifyRgFixedPoint(0, 0);
    expect(["attracting", "repelling", "neutral", "undefined"]).toContain(c);
  });

  it("rgStep is idempotent near x=1 at phase origin", () => {
    const x1 = rgStep(1, 0, 0);
    expect(Math.abs(x1 - 1)).toBeLessThan(0.01);
  });

  it("retarded potential evaluation respects causal cone at origin", () => {
    const r0 = retardedPotentialEvaluation(0, 0);
    expect(r0.causalConeRespected).toBe(true);
    expect(r0.delayFactor).toBe(0);
    expect(r0.retardedField).toBeCloseTo(1, 10);
  });

  it("retarded potential shifts field for off-origin source", () => {
    const r = retardedPotentialEvaluation(0.3, 0.2);
    expect(Number.isFinite(r.delayFactor)).toBe(true);
    expect(r.rangeR).toBeGreaterThan(0);
    expect(r.causalConeRespected).toBe(true);
  });

  it("seal current field samples have finite divergence", () => {
    const field = computeSealCurrentField(5);
    expect(field.samples.length).toBe(5);
    expect(Number.isFinite(field.maxDivergence)).toBe(true);
  });

  it("EPR bridge returns metaphorical link with finite ratio", () => {
    const bridge = buildEprBridgeLink(1, "test-seed");
    expect(bridge.balanceFactorAtX).toBeGreaterThan(0);
    expect(bridge.ledgerNormalization).toBeGreaterThan(0);
    expect(Number.isFinite(bridge.ratio)).toBe(true);
    expect(bridge.metaphorNote).toMatch(/metaphor/i);
  });

  it("sensitivity sweep: baseline holds, perturbations break unity", () => {
    const sens = sweepSensitivity(1e-3);
    expect(sens.baselineUnityHolds).toBe(true);
    expect(sens.perturbations[0]!.unityHolds).toBe(true);
    const perturbed = sens.perturbations.filter((p) => p.label !== "baseline");
    expect(perturbed.some((p) => !p.unityHolds)).toBe(true);
  });

  it("qudit embedding maps six hexagram vertices", () => {
    const q = buildQuditEmbedding();
    expect(q.vertexCount).toBe(6);
    expect(q.dimension).toBe(6);
    expect(q.basisStates.length).toBe(6);
    expect(q.normalization).toBeCloseTo(1, 5);
    expect(q.polynomialOverheadNote).toMatch(/O\(d²\)/);
  });

  it("CRT+sieve lane passes with gcd(256,4)=4 and valid sqrt", () => {
    const lane = runCrtSieveLane(42, 200);
    expect(lane.gcd256_4).toBe(GCD_256_4);
    expect(lane.gcdCompatible).toBe(true);
    expect(lane.delta28Offset).toBe(DELTA_28_OFFSET);
    expect(lane.primes3Mod4.every((p) => p % 4 === 3)).toBe(true);
    expect(lane.filterPassed).toBe(true);
  });

  it("frontierReport builds complete evidence ledger", () => {
    const report = frontierReport("vitest-frontier");
    expect(report.kind).toBe("unity-field-frontier");
    expect(report.atlas).toBeDefined();
    expect(report.rgAnalysis).toBeDefined();
    expect(report.retarded).toBeDefined();
    expect(report.honestyRails.length).toBeGreaterThan(5);
    expect(verifyUnityField().unityHolds).toBe(true);
  });

  it("unityFieldFrontierTraceLines includes honesty and atlas summary", () => {
    const lines = unityFieldFrontierTraceLines("vitest");
    const text = lines.join("\n");
    expect(text).toMatch(/NOT cryptography/i);
    expect(text).toMatch(/NOT time travel/i);
    expect(text).toMatch(/Parameter atlas/);
    expect(text).toMatch(/RG fixed-point/);
    expect(text).toMatch(/Retarded potential/);
    expect(text).toMatch(/EPR bridge \(metaphorical\)/);
    expect(text).toMatch(/CRT\+sieve/);
  });

  it("frontierHonestyRails disclaims crypto and physics claims", () => {
    const rails = frontierHonestyRails();
    expect(rails.some((r) => /NOT ECDLP/i.test(r))).toBe(true);
    expect(rails.some((r) => /NOT time travel/i.test(r))).toBe(true);
    expect(rails.some((r) => /metaphor/i.test(r))).toBe(true);
  });
});
