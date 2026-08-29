import { describe, expect, it } from "vitest";
import {
  bountySignupProjection,
  founderMrrProjection,
  formatRaidCountdown,
  secondsUntilUtcMidnight,
} from "./overnightVelocity";

describe("overnightVelocity", () => {
  it("formats countdown and computes MRR projections", () => {
    expect(formatRaidCountdown(3661)).toBe("1h 1m 1s");
    expect(founderMrrProjection(10)).toBe(59.9);
    expect(founderMrrProjection(500)).toBe(2995);
    expect(bountySignupProjection(100, 0.1)).toBe(59.9);
  });

  it("seconds until UTC midnight is non-negative", () => {
    expect(secondsUntilUtcMidnight(new Date("2026-08-29T23:59:00Z"))).toBe(60);
    expect(secondsUntilUtcMidnight(new Date("2026-08-30T00:00:00Z"))).toBe(86400);
  });
});
