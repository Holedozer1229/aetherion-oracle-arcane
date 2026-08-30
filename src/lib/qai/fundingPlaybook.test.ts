import { describe, expect, it } from "vitest";
import {
  CAPITAL_OPTIONS,
  CAPITAL_VERDICT,
  MANUFACTURING_GATES,
  fundingSummaryLines,
  superpowerThesisLines,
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

  it("G1–G3 gates have full parameter schema", () => {
    const g1 = MANUFACTURING_GATES.find((g) => g.id === "G1")!;
    const g2 = MANUFACTURING_GATES.find((g) => g.id === "G2")!;
    const g3 = MANUFACTURING_GATES.find((g) => g.id === "G3")!;
    expect(g1.status).toBe("ready_to_execute");
    expect(g1.parameters!.length).toBeGreaterThan(5);
    expect(g2.progressPct).toBeGreaterThan(0);
    expect(g3.honestyNote).toMatch(/LOI|shuttle/i);
  });

  it("summary lines include ask and verdict", () => {
    const lines = fundingSummaryLines();
    expect(lines.some((l) => l.includes("VERDICT"))).toBe(true);
    expect(lines.some((l) => l.includes("ASK"))).toBe(true);
  });

  it("superpower thesis lines include pillars and honesty rails", () => {
    const lines = superpowerThesisLines();
    expect(lines.some((l) => l.startsWith("THESIS:"))).toBe(true);
    expect(lines.some((l) => l.includes("PILLAR"))).toBe(true);
    expect(lines.some((l) => l.includes("RAIL"))).toBe(true);
    expect(lines.some((l) => l.includes("SUPERPOWER INDEX"))).toBe(true);
  });
});
