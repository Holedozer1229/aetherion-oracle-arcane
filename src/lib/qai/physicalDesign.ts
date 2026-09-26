/**
 * AQAI physical design — block inventory loader for /chipset lab.
 * Mirrors hardware/aetherion-qai/pd/block-inventory.yaml (design stubs — not taped-out silicon).
 */

import inventoryYaml from "../../../hardware/aetherion-qai/pd/block-inventory.yaml?raw";

export type PdBlock = {
  id: string;
  name: string;
  rtlPath: string;
  region: string;
  axioms: number[];
  opcodes: string[];
  areaMm2Stub: number;
  powerMwStub: number;
  nodeRec: string;
  clockDomain: string;
  powerDomain: string;
  notes?: string;
};

export type PdPackageSku = {
  id: string;
  activeBlocks: string[] | "all";
  dieMm2Stub: number;
};

export type PdInventory = {
  version: string;
  chip: string;
  dieCodename: string;
  fullDieMm2Stub: number;
  honesty: string;
  blocks: PdBlock[];
  packageSkus: PdPackageSku[];
};

export type PdFloorplanSummary = {
  regionCount: number;
  dieBlocks: number;
  referenceBlocks: number;
  totalBlocks: number;
  fullDieMm2Stub: number;
  totalAreaStubMm2: number;
  totalPowerStubMw: number;
  regions: { region: string; blockCount: number; areaStubMm2: number }[];
};

/** Parse block-inventory.yaml (flat list schema) into typed inventory. */
export function parseBlockInventoryYaml(raw: string): PdInventory {
  const lines = raw.split("\n");
  let version = "0.0.0";
  let chip = "AQAI-CHIPSET";
  let dieCodename = "caduceus-die-v1";
  let fullDieMm2Stub = 0;
  let honesty = "";
  const blocks: PdBlock[] = [];
  const packageSkus: PdPackageSku[] = [];

  let section: "meta" | "blocks" | "skus" | null = null;
  let cur: Record<string, string | string[] | number | number[]> | null = null;
  let listKey: string | null = null;

  const flushBlock = () => {
    if (!cur?.id) return;
    blocks.push({
      id: String(cur.id),
      name: String(cur.name ?? cur.id),
      rtlPath: String(cur.rtl_path ?? ""),
      region: String(cur.region ?? "unknown"),
      axioms: (cur.axioms as number[]) ?? [],
      opcodes: (cur.opcodes as string[]) ?? [],
      areaMm2Stub: Number(cur.area_mm2_stub ?? 0),
      powerMwStub: Number(cur.power_mw_stub ?? 0),
      nodeRec: String(cur.node_rec ?? ""),
      clockDomain: String(cur.clock_domain ?? ""),
      powerDomain: String(cur.power_domain ?? ""),
      notes: cur.notes ? String(cur.notes) : undefined,
    });
    cur = null;
  };

  const flushSku = () => {
    if (!cur?.id) return;
    const active = cur.active_blocks;
    packageSkus.push({
      id: String(cur.id),
      activeBlocks: active === "all" ? "all" : (active as string[]),
      dieMm2Stub: Number(cur.die_mm2_stub ?? 0),
    });
    cur = null;
  };

  for (const line of lines) {
    if (line.startsWith("meta:")) {
      section = "meta";
      continue;
    }
    if (line.startsWith("blocks:")) {
      flushBlock();
      section = "blocks";
      continue;
    }
    if (line.startsWith("package_skus:")) {
      flushBlock();
      flushSku();
      section = "skus";
      continue;
    }

    if (section === "meta") {
      const m = line.match(/^  (\w+):\s*"?(.+?)"?\s*$/);
      if (m) {
        const [, k, v] = m;
        if (k === "version") version = v.replace(/"/g, "");
        if (k === "chip") chip = v.replace(/"/g, "");
        if (k === "die_codename") dieCodename = v.replace(/"/g, "");
        if (k === "full_die_mm2_stub") fullDieMm2Stub = Number(v);
        if (k === "honesty") honesty = v.replace(/"/g, "");
      }
      continue;
    }

    if (section === "blocks") {
      if (line.match(/^  - id:/)) {
        flushBlock();
        cur = { id: line.split(":")[1].trim() };
        listKey = null;
        continue;
      }
      if (!cur) continue;
      if (line.match(/^      - /)) {
        const item = line.replace(/^      - /, "").trim();
        if (listKey === "axioms") (cur.axioms as number[]).push(Number(item));
        else if (listKey === "opcodes") (cur.opcodes as string[]).push(item);
        continue;
      }
      const m = line.match(/^    (\w+):\s*(.*)$/);
      if (!m) continue;
      const [, key, rest] = m;
      if (key === "axioms" || key === "opcodes") {
        listKey = key;
        cur[key] = [];
        if (rest.startsWith("[")) {
          const inline = rest.replace(/[\[\]]/g, "").split(",").map((s) => s.trim()).filter(Boolean);
          if (key === "axioms") cur.axioms = inline.map(Number);
          else cur.opcodes = inline;
        }
      } else if (key === "area_mm2_stub" || key === "power_mw_stub") {
        cur[key] = Number(rest);
      } else {
        cur[key] = rest.replace(/^"|"$/g, "");
      }
    }

    if (section === "skus") {
      if (line.match(/^  - id:/)) {
        flushSku();
        cur = { id: line.split(":")[1].trim(), active_blocks: [] as string[] };
        listKey = null;
        continue;
      }
      if (!cur) continue;
      if (line.match(/^      - /)) {
        (cur.active_blocks as string[]).push(line.replace(/^      - /, "").trim());
        continue;
      }
      const m = line.match(/^    (\w+):\s*(.*)$/);
      if (!m) continue;
      const [, key, rest] = m;
      if (key === "active_blocks") {
        const val = rest.trim().replace(/^"|"$/g, "");
        if (val === "all") cur.active_blocks = "all";
        else if (rest.startsWith("[")) {
          cur.active_blocks = rest
            .replace(/[\[\]]/g, "")
            .split(",")
            .map((s) => s.trim().replace(/^"|"$/g, ""))
            .filter(Boolean);
        } else if (!Array.isArray(cur.active_blocks) || (cur.active_blocks as string[]).length === 0) {
          cur.active_blocks = [];
        }
      } else if (key === "die_mm2_stub") {
        cur.die_mm2_stub = Number(rest);
      }
    }
  }
  if (section === "skus") flushSku();
  else flushBlock();

  return {
    version,
    chip,
    dieCodename,
    fullDieMm2Stub,
    honesty,
    blocks,
    packageSkus,
  };
}

let cached: PdInventory | null = null;

/** @internal test helper — reset module cache */
export function resetBlockInventoryCache(): void {
  cached = null;
}

/** Load full block inventory from bundled YAML. */
export function loadBlockInventory(): PdInventory {
  if (!cached) cached = parseBlockInventoryYaml(inventoryYaml);
  return cached;
}

const REFERENCE_REGIONS = new Set(["reference_g2", "reference_soft"]);

/** Summarize floorplan by region for lab trace. */
export function floorplanSummary(inv: PdInventory = loadBlockInventory()): PdFloorplanSummary {
  const regionMap = new Map<string, { blockCount: number; areaStubMm2: number }>();

  for (const b of inv.blocks) {
    const r = regionMap.get(b.region) ?? { blockCount: 0, areaStubMm2: 0 };
    r.blockCount += 1;
    r.areaStubMm2 += b.areaMm2Stub;
    regionMap.set(b.region, r);
  }

  const regions = [...regionMap.entries()]
    .map(([region, v]) => ({ region, ...v }))
    .sort((a, b) => b.areaStubMm2 - a.areaStubMm2);

  const dieBlocks = inv.blocks.filter((b) => !REFERENCE_REGIONS.has(b.region)).length;
  const referenceBlocks = inv.blocks.length - dieBlocks;

  return {
    regionCount: regionMap.size,
    dieBlocks,
    referenceBlocks,
    totalBlocks: inv.blocks.length,
    fullDieMm2Stub: inv.fullDieMm2Stub,
    totalAreaStubMm2: inv.blocks.reduce((s, b) => s + b.areaMm2Stub, 0),
    totalPowerStubMw: inv.blocks.reduce((s, b) => s + b.powerMwStub, 0),
    regions,
  };
}

/** Trace lines for /chipset "Run physical design" lab button. */
export function physicalDesignTraceLines(): string[] {
  const inv = loadBlockInventory();
  const fp = floorplanSummary(inv);
  const lines: string[] = [
    "AQAI PHYSICAL DESIGN — complete die pack (design stubs, not taped-out silicon)",
    `${inv.chip} · ${inv.dieCodename} · v${inv.version}`,
    inv.honesty,
    "",
    `blocks: ${fp.totalBlocks} total · ${fp.dieBlocks} silicon · ${fp.referenceBlocks} reference`,
    `full die stub: ${fp.fullDieMm2Stub} mm² · summed block area stub: ${fp.totalAreaStubMm2.toFixed(1)} mm²`,
    `power stub (sum): ${fp.totalPowerStubMw.toFixed(0)} mW · regions: ${fp.regionCount}`,
    "",
    "── floorplan regions (area stub mm²) ──",
    ...fp.regions.map(
      (r) => `${r.region.padEnd(22)} ${String(r.blockCount).padStart(2)} blk  ${r.areaStubMm2.toFixed(1)} mm²`,
    ),
    "",
    "── key blocks ──",
    ...inv.blocks
      .filter((b) =>
        ["CORE-OMEGA", "NPU-33", "SKIN-MEMORY", "EP-GATE", "SEAL-IOC", "UNITY-GATE", "CADUCEUS-ALU", "SPHINX-HASH", "NEWFORM-FUSE", "BIOS-ROM", "IO-PCIE", "IO-CXL"].includes(
          b.id,
        ),
      )
      .map(
        (b) =>
          `${b.id.padEnd(16)} ${b.region.padEnd(18)} axioms=[${b.axioms.join(",")}]  ${b.areaMm2Stub}mm²  ${b.powerMwStub}mW`,
      ),
    "",
    "── package SKUs ──",
    ...inv.packageSkus.map((s) => {
      const blocks =
        s.activeBlocks === "all" ? "all blocks" : `${(s.activeBlocks as string[]).length} blocks`;
      return `${s.id.padEnd(16)} ${s.dieMm2Stub} mm² stub · ${blocks}`;
    }),
    "",
    "pack: hardware/aetherion-qai/pd/",
    "doc:  hardware/aetherion-qai/docs/09-physical-design-complete.md",
    "G3 MPW v1 targets EDGE subset (CORE+IOC P0) — this pack covers FULL SOVEREIGN die.",
  ];
  return lines;
}

/** Required block IDs for inventory completeness checks. */
export const REQUIRED_PD_BLOCK_IDS = [
  "CORE-OMEGA",
  "NPU-33",
  "SKIN-MEMORY",
  "EP-GATE",
  "SEAL-IOC",
  "UNITY-GATE",
  "CADUCEUS-ALU",
  "SPHINX-HASH",
  "NEWFORM-FUSE",
  "BIOS-ROM",
  "IO-PCIE",
  "IO-CXL",
  "CHIPSET-TOP",
] as const;
