import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import yaml from "js-yaml";
import {
  GATE_CHECKLISTS,
  G2_SEAL_DEMO,
  computeProgressPct,
  gateProgressSummaryLines,
  getGateDetail,
  getGatesG1G3,
  loadGateChecklist,
} from "./gateProgress";

const REPO_ROOT = join(import.meta.dirname, "../../..");
const GATES_ROOT = join(REPO_ROOT, "hardware/aetherion-qai/gates");

describe("gateProgress", () => {
  it("loads G1–G3 embedded checklists", () => {
    expect(loadGateChecklist("G1").gate.id).toBe("G1");
    expect(loadGateChecklist("G2").items.length).toBeGreaterThan(5);
    expect(loadGateChecklist("G3").gate.honesty_note).toMatch(/LOI|shuttle/i);
  });

  it("computes progress from item statuses", () => {
    const g2 = getGateDetail("G2");
    expect(g2.progressPct).toBeGreaterThan(0);
    expect(g2.progressPct).toBeLessThan(100);
    expect(computeProgressPct([])).toBe(0);
  });

  it("exposes full parameters for each gate", () => {
    for (const g of getGatesG1G3()) {
      expect(g.parameters.length).toBe(g.checklist!.items.length);
      expect(g.packPath).toMatch(/gates\/G[123]\//);
      expect(g.exit.length).toBeGreaterThan(10);
    }
  });

  it("summary lines include all G1–G3 gates", () => {
    const lines = gateProgressSummaryLines();
    expect(lines.some((l) => l.startsWith("G1"))).toBe(true);
    expect(lines.some((l) => l.startsWith("G2"))).toBe(true);
    expect(lines.some((l) => l.startsWith("G3"))).toBe(true);
  });

  it("G2 seal demo documents sim honesty", () => {
    expect(G2_SEAL_DEMO.mode).toBe("simulation");
    expect(G2_SEAL_DEMO.honesty).toMatch(/board/i);
  });

  it("YAML pack files exist and parse for G1–G3", () => {
    for (const id of ["G1", "G2", "G3"] as const) {
      const yamlPath = join(GATES_ROOT, id, `${id}-checklist.yaml`);
      expect(existsSync(yamlPath)).toBe(true);
      const parsed = yaml.load(readFileSync(yamlPath, "utf8")) as {
        gate: { id: string };
        items: unknown[];
      };
      expect(parsed.gate.id).toBe(id);
      expect(parsed.items.length).toBe(GATE_CHECKLISTS[id].items.length);
    }
  });

  it("G2 seal demo script and report exist", () => {
    expect(existsSync(join(GATES_ROOT, "G2/scripts/fpga-seal-demo.sh"))).toBe(true);
    expect(existsSync(join(GATES_ROOT, "G2/seal-roundtrip-report.json"))).toBe(true);
  });
});
