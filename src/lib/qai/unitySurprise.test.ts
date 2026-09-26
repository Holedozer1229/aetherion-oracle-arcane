import { describe, expect, it } from "vitest";
import { buildUnityContinuitySurprise } from "./unitySurprise";

describe("unitySurprise", () => {
  it("builds continuity surprise with seals and honesty", () => {
    const s = buildUnityContinuitySurprise("2026-09-04T00:00:00.000Z");
    expect(s.kind).toBe("unity-continuity-surprise");
    expect(s.seals.unity).toMatch(/^0x[a-f0-9]{64}$/);
    expect(s.honesty.notABreak).toBe(true);
    expect(s.verify.opens).toContain("unity-continuity.html");
  });
});
