import { describe, expect, it } from "vitest";
import { sievePrimes } from "./primeSieve";

describe("integer prime sieve", () => {
  it("returns the survivors after marking multiples from each prime square", () => {
    expect(sievePrimes(30)).toEqual([2, 3, 5, 7, 11, 13, 17, 19, 23, 29]);
  });

  it("handles bounds below the first prime and a prime-square boundary", () => {
    expect(sievePrimes(1)).toEqual([]);
    expect(sievePrimes(49)).toContain(47);
    expect(sievePrimes(49)).not.toContain(49);
  });

  it("rejects bounds that are not non-negative safe integers", () => {
    expect(() => sievePrimes(-1)).toThrow(RangeError);
    expect(() => sievePrimes(10.5)).toThrow(RangeError);
    expect(() => sievePrimes(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });
});