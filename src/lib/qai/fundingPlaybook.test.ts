import { describe, expect, it } from "vitest";
import {
  CAPITAL_OPTIONS,
  CAPITAL_VERDICT,
  MANUFACTURING_GATES,
  fundingSummaryLines,
} from "./fundingPlaybook";

describe("fundingPlaybook", () => {
  it("ranks fabless / Soft Silicon above owning a fab", () => {
    expect(CAPITAL_OPTIONS[0].name).toMatch(/Fabless/i);
    expect(CAPITAL_OPTIONS[CAPITAL_OPTIONS.length - 1].fit).toBe("Reject");
    expect(CAPITAL_VERDICT.path).toMatch(/Fabless/);
  });

  it("starts manufacturing at Soft Silicon live", () => {
    expect(MANUFACTURING_GATES[0].id).toBe("G0");
    expect(MANUFACTURING_GATES[0].status).toBe("live");
  });

  it("summary lines include ask and verdict", () => {
    const lines = fundingSummaryLines();
    expect(lines.some((l) => l.includes("VERDICT"))).toBe(true);
    expect(lines.some((l) => l.includes("ASK"))).toBe(true);
  });
});
