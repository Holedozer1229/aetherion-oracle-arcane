import { describe, it, expect } from "vitest";
import {
  LOOP_HOURS,
  COURT,
  computeRegalLoop,
  deutschFixedPoint,
  swapGate,
  pureQubitRho,
} from "./quantumTimeLoop";

describe("quantumTimeLoop", () => {
  it("closes the crown: fidelity after 12 hours is 1", () => {
    const loop = computeRegalLoop("excalibur");
    expect(loop.ticks).toHaveLength(LOOP_HOURS + 1);
    expect(loop.fidelityClose).toBeGreaterThan(0.999);
    expect(loop.ticks[0].fidelity).toBeCloseTo(1, 10);
    expect(loop.ticks[LOOP_HOURS].fidelity).toBeCloseTo(1, 8);
  });

  it("keeps probabilities on the ring (each hour sums to 1)", () => {
    const loop = computeRegalLoop("caduceus");
    for (const tick of loop.ticks) {
      const s = tick.probs.reduce((a, b) => a + b, 0);
      expect(s).toBeCloseTo(1, 8);
      expect(tick.probs).toHaveLength(LOOP_HOURS);
    }
  });

  it("is deterministic per seed and names a sovereign hour", () => {
    const a = computeRegalLoop("void");
    const b = computeRegalLoop("void");
    const c = computeRegalLoop("wisdom");
    expect(a.sigil).toBe(b.sigil);
    expect(a.sovereignHour).toBe(b.sovereignHour);
    expect(a.omega).toBe(b.omega);
    expect(a.sovereignName).toBe(COURT[a.sovereignHour].name);
    expect(a.seed).toBe("void");
    expect(c.sigil === a.sigil && c.omega === a.omega).toBe(false);
  });

  it("Deutsch SWAP map returns the chronology-respecting state", () => {
    const theta = 0.7;
    const phi = 1.1;
    const rhoCR = pureQubitRho(theta, phi);
    const point = deutschFixedPoint(swapGate(), rhoCR, 8);
    expect(point.residual).toBeLessThan(1e-9);
    // Pure CR state → CTC entropy near 0 after SWAP consistency.
    expect(point.entropy).toBeLessThan(1e-6);
  });

  it("records court mixing in [0, 1] bits", () => {
    const loop = computeRegalLoop("serpent");
    expect(loop.deutsch.entropy).toBeGreaterThanOrEqual(0);
    expect(loop.deutsch.entropy).toBeLessThanOrEqual(1.0001);
    expect(["sole dynasty", "shared crown", "a court of many pretenders"]).toContain(loop.mixing);
  });
});
