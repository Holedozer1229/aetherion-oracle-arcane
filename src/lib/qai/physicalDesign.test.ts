import { beforeEach, describe, expect, it } from "vitest";
import {
  REQUIRED_PD_BLOCK_IDS,
  floorplanSummary,
  loadBlockInventory,
  parseBlockInventoryYaml,
  physicalDesignTraceLines,
  resetBlockInventoryCache,
} from "./physicalDesign";
import inventoryYaml from "../../../hardware/aetherion-qai/pd/block-inventory.yaml?raw";

describe("physicalDesign", () => {
  beforeEach(() => resetBlockInventoryCache());

  it("loads block inventory from YAML with expected block count", () => {
    const inv = loadBlockInventory();
    expect(inv.blocks.length).toBeGreaterThanOrEqual(35);
    expect(inv.chip).toBe("AQAI-CHIPSET");
    expect(inv.fullDieMm2Stub).toBe(142);
    for (const id of REQUIRED_PD_BLOCK_IDS) {
      expect(inv.blocks.some((b) => b.id === id), `missing ${id}`).toBe(true);
    }
  });

  it("includes all eight axioms across silicon blocks", () => {
    const inv = loadBlockInventory();
    const axioms = new Set(inv.blocks.flatMap((b) => b.axioms));
    for (let i = 1; i <= 8; i++) {
      expect(axioms.has(i), `axiom ${i} unbound`).toBe(true);
    }
  });

  it("summarizes floorplan by region", () => {
    const fp = floorplanSummary();
    expect(fp.totalBlocks).toBe(loadBlockInventory().blocks.length);
    expect(fp.dieBlocks).toBeGreaterThan(30);
    expect(fp.regions.length).toBeGreaterThan(8);
    expect(fp.totalPowerStubMw).toBeGreaterThan(0);
  });

  it("exports physical design trace for lab", () => {
    const lines = physicalDesignTraceLines();
    expect(lines[0]).toMatch(/PHYSICAL DESIGN/i);
    expect(lines.some((l) => l.includes("CORE-OMEGA"))).toBe(true);
    expect(lines.some((l) => l.includes("AQAI-SOVEREIGN"))).toBe(true);
  });

  it("round-trips YAML parse consistently", () => {
    const a = loadBlockInventory();
    const b = parseBlockInventoryYaml(inventoryYaml);
    expect(b.blocks.length).toBe(a.blocks.length);
    expect(b.blocks.map((x) => x.id).sort()).toEqual(a.blocks.map((x) => x.id).sort());
  });

  it("maps CAD.UNITY to unity_gate block", () => {
    const unity = loadBlockInventory().blocks.find((b) => b.id === "UNITY-GATE");
    expect(unity?.opcodes).toContain("CAD.UNITY");
    expect(unity?.rtlPath).toContain("unity_gate.sv");
  });

  it("defines three package SKUs", () => {
    expect(inventoryYaml).toContain("AQAI-SOVEREIGN");
    expect(inventoryYaml).toContain("package_skus:");
    const parsed = parseBlockInventoryYaml(inventoryYaml);
    expect(parsed.blocks.some((b) => b.id === "AQAI-EDGE")).toBe(false);
    expect(parsed.packageSkus.map((s) => s.id).sort()).toEqual([
      "AQAI-CLOUD",
      "AQAI-EDGE",
      "AQAI-SOVEREIGN",
    ]);
    const skus = loadBlockInventory().packageSkus;
    expect(skus.map((s) => s.id).sort()).toEqual(["AQAI-CLOUD", "AQAI-EDGE", "AQAI-SOVEREIGN"]);
  });
});
