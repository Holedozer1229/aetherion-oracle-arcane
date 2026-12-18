import { describe, expect, it } from "vitest";
import {
  rootsOfUnityDelta,
  spectralSievePrimes,
  spectralSurvives,
  verifyCosZeroIdentity,
} from "./spectralSieve";

describe("Cos(0) Identity & Spectral Eratosthenes Sieve", () => {
  it("verifies the Cos(0) Identity invariants and report format", () => {
    const report = verifyCosZeroIdentity();
    expect(report.cosZero).toBe(1.0);
    expect(report.phiZero).toBeCloseTo(0.602113, 6);
    expect(report.phiZero).toBeGreaterThan(0);
    expect(report.zeroCount).toBe(30);
    expect(report.valid).toBe(true);
    expect(report.formattedReport).toContain("[Cos(0) Identity]");
    expect(report.formattedReport).toContain("cos(0) = 1.0 (identity operator eigenvalue)");
    expect(report.formattedReport).toContain("φ(0) = Σ 1/γₖ = 0.602113 > 0");
  });

  it("handles small and edge limits properly while excluding 1", () => {
    expect(spectralSievePrimes(0).primes).toEqual([]);
    expect(spectralSievePrimes(1).primes).toEqual([]);
    expect(spectralSievePrimes(2).primes).toEqual([2]);
    expect(spectralSievePrimes(3).primes).toEqual([2, 3]);
    expect(spectralSievePrimes(30).primes).toEqual([2, 3, 5, 7, 11, 13, 17, 19, 23, 29]);
  });

  it("matches exact prime counting milestones pi(N)", () => {
    expect(spectralSievePrimes(100).primeCount).toBe(25);
    expect(spectralSievePrimes(1000).primeCount).toBe(168);
    expect(spectralSievePrimes(10000).primeCount).toBe(1229);
  });

  it("matches the complex roots-of-unity indicator formula on small ranges", () => {
    const N = 60;
    const { primes, basePrimesUsed } = spectralSievePrimes(N);
    const primeSet = new Set(primes);

    // 1 is excluded separately
    expect(spectralSurvives(1, N, basePrimesUsed)).toBe(0);

    for (let n = 2; n <= N; n++) {
      let trigProduct = 1;
      for (const p of basePrimesUsed) {
        const delta = n >= p * p ? Math.round(rootsOfUnityDelta(p, n)) : 0;
        trigProduct *= 1 - delta;
      }
      const exactSurvives = spectralSurvives(n, N, basePrimesUsed);
      expect(exactSurvives).toBe(trigProduct);
      expect(exactSurvives === 1).toBe(primeSet.has(n));
    }
  });
});
