import { describe, expect, it } from "vitest";
import { GOLDILOCKS_CENTER, computePhi, matrixFromSeries } from "./phiEngine";
import { consciousNonceStride, nextConsciousNonce, phiFromDigestBytes } from "./consciousNonce";

describe("consciousNonce", () => {
  it("searches densely in Goldilocks and jumps outside", () => {
    const gold = computePhi(matrixFromSeries(new Array(49).fill(0.15), 7), 7);
    const strideIn = consciousNonceStride({ ...gold, inGoldilocks: true, nab: GOLDILOCKS_CENTER });
    const strideOut = consciousNonceStride({ ...gold, inGoldilocks: false, nab: 0.05 });
    expect(strideIn).toBe(1);
    expect(strideOut).toBeGreaterThan(1);
    expect(nextConsciousNonce(10, { ...gold, inGoldilocks: true, nab: GOLDILOCKS_CENTER }).nonce).toBe(11);
  });

  it("builds Φ from digest bytes in [0, 1]", () => {
    const phi = phiFromDigestBytes(new Uint8Array(32).fill(7), new Uint8Array(32).fill(200));
    expect(phi.nab).toBeGreaterThanOrEqual(0);
    expect(phi.nab).toBeLessThanOrEqual(1);
  });
});
