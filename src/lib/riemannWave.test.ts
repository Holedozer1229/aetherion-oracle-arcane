import { describe, expect, it } from "vitest";
import { computeRiemannWave } from "./riemannWave";
import { RIEMANN_ZEROS_128 } from "./quantumCaduceus";

describe("Riemann zero wave", () => {
  it("has the positive reciprocal-zero sum at t = 0", () => {
    const phiAtZero = computeRiemannWave(RIEMANN_ZEROS_128.slice(0, 30), 0);

    expect(phiAtZero).toBeCloseTo(0.602113, 6);
    expect(phiAtZero).toBeGreaterThan(0);
  });
});