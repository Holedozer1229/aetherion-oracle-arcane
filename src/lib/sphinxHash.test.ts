import { describe, expect, it } from "vitest";
import { sphinxHash, sphinxHashHex } from "./sphinxHash";

describe("sphinxHash", () => {
  it("returns 32 bytes", () => {
    expect(sphinxHash("SphinxOS").byteLength).toBe(32);
  });

  it("is deterministic", () => {
    expect(sphinxHashHex("SphinxOS")).toBe(sphinxHashHex("SphinxOS"));
    expect(sphinxHashHex("ghost mode")).not.toBe(sphinxHashHex("SphinxOS"));
  });

  it("does not allocate a numpy-sized runtime", () => {
    // Smoke: hashing a short string stays under a few ms on CI.
    const t0 = performance.now();
    for (let i = 0; i < 50; i++) sphinxHash(`probe-${i}`);
    expect(performance.now() - t0).toBeLessThan(500);
  });
});
