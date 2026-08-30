/**
 * AQAI manufacturing gate progress — G1–G3 parameter schema + checklist loading.
 * YAML packs live in hardware/aetherion-qai/gates/; embedded data drives /chipset UI.
 */

export type GateItemStatus =
  | "complete"
  | "ready_to_execute"
  | "in_progress"
  | "blocked"
  | "pending"
  | "not_started";

export type GateStatus = GateItemStatus | "live" | "todo";

export interface GateChecklistItem {
  id: string;
  title: string;
  status: GateItemStatus;
  owner: string;
  due: string;
  evidence: string;
  notes?: string;
}

export interface GateChecklist {
  gate: {
    id: string;
    name: string;
    status: GateItemStatus;
    exit: string;
    pack_path: string;
    owner: string;
    target_close: string;
    honesty_note?: string;
  };
  items: GateChecklistItem[];
}

export interface GateParameter {
  key: string;
  label: string;
  value: string;
  status: GateItemStatus;
  evidence?: string;
}

export interface ManufacturingGateDetail {
  id: string;
  name: string;
  status: GateStatus;
  exit: string;
  packPath: string;
  owner: string;
  targetClose: string;
  honestyNote?: string;
  progressPct: number;
  parameters: GateParameter[];
  checklist?: GateChecklist;
}

/** Embedded G1–G3 checklists (canonical mirror of hardware YAML packs). */
export const GATE_CHECKLISTS: Record<"G1" | "G2" | "G3", GateChecklist> = {
  G1: {
    gate: {
      id: "G1",
      name: "Entity & compliance",
      status: "ready_to_execute",
      exit: "Bank + SAFE/SPA templates ready; grant UEI/SAM.gov if US federal",
      pack_path: "hardware/aetherion-qai/gates/G1/",
      owner: "Travis D Jones",
      target_close: "2026-09-30",
    },
    items: [
      { id: "g1-delaware-c-corp", title: "Delaware C-corp with clean IP assignment", status: "ready_to_execute", owner: "Travis D Jones", due: "2026-09-15", evidence: "entity-formation-runbook.md" },
      { id: "g1-ein-bank", title: "EIN + business bank account", status: "ready_to_execute", owner: "Travis D Jones", due: "2026-09-20", evidence: "entity-formation-runbook.md#ein-and-banking" },
      { id: "g1-ip-assignment", title: "Founder IP assignment executed", status: "ready_to_execute", owner: "Travis D Jones + counsel", due: "2026-09-22", evidence: "entity-formation-runbook.md#ip-assignment-template" },
      { id: "g1-cap-table", title: "Cap table initialized", status: "ready_to_execute", owner: "Travis D Jones", due: "2026-09-25", evidence: "cap-table-template.csv" },
      { id: "g1-83b", title: "83(b) elections filed where applicable", status: "ready_to_execute", owner: "Travis D Jones + counsel", due: "2026-09-30", evidence: "entity-formation-runbook.md#83b-election" },
      { id: "g1-safe-templates", title: "SAFE/SPA templates ($1.5M pre-seed)", status: "ready_to_execute", owner: "Travis D Jones + counsel", due: "2026-09-28", evidence: "safe-template-outline.md" },
      { id: "g1-ear-screen", title: "EAR export-control screen", status: "ready_to_execute", owner: "counsel", due: "2026-10-05", evidence: "ear-export-screening.md" },
      { id: "g1-insurance-do", title: "Insurance / D&O once raising", status: "ready_to_execute", owner: "Travis D Jones", due: "2026-10-15", evidence: "insurance-d-o-checklist.md" },
      { id: "g1-sam-gov", title: "UEI + SAM.gov (NSF SBIR)", status: "ready_to_execute", owner: "Travis D Jones", due: "2026-10-10", evidence: "sam-gov-registration.md" },
      { id: "g1-exit-bank-safe", title: "EXIT — Bank + SAFE/SPA ready", status: "ready_to_execute", owner: "Travis D Jones", due: "2026-10-31", evidence: "G1-checklist.yaml" },
    ],
  },
  G2: {
    gate: {
      id: "G2",
      name: "FPGA prototype",
      status: "ready_to_execute",
      exit: "Live demo video + measured latency/power for Soft Silicon parity",
      pack_path: "hardware/aetherion-qai/gates/G2/",
      owner: "Travis D Jones",
      target_close: "2026-12-31",
      honesty_note: "Real board bring-up pending dev-kit funding; simulation path valid for gate prep",
    },
    items: [
      { id: "g2-fpga-family", title: "Pick FPGA family", status: "complete", owner: "Travis D Jones", due: "2026-09-01", evidence: "fpga-target-selection.md" },
      { id: "g2-rtl-port", title: "Port chipset_top + seal_ioc + skin_memory + ep_gate", status: "ready_to_execute", owner: "RTL engineer", due: "2026-11-15", evidence: "rtl/fpga/chipset_top_fpga.sv" },
      { id: "g2-constraints", title: "Pin + timing constraints", status: "complete", owner: "Travis D Jones", due: "2026-09-15", evidence: "fpga-constraints.xdc" },
      { id: "g2-build-runbook", title: "Vivado synthesis runbook", status: "complete", owner: "Travis D Jones", due: "2026-09-20", evidence: "fpga-build-runbook.md" },
      { id: "g2-board-bringup", title: "Board bring-up", status: "blocked", owner: "Travis D Jones", due: "2026-12-01", evidence: "fpga-build-runbook.md#board-bring-up" },
      { id: "g2-seal-roundtrip", title: "Seal round-trip demo (sim OK)", status: "ready_to_execute", owner: "Travis D Jones", due: "2026-12-15", evidence: "scripts/fpga-seal-demo.sh" },
      { id: "g2-latency-power", title: "Latency/power vs Soft Silicon", status: "ready_to_execute", owner: "Travis D Jones", due: "2026-12-20", evidence: "seal-roundtrip-report.json" },
      { id: "g2-demo-video", title: "Demo video (sim disclaimer OK)", status: "ready_to_execute", owner: "Travis D Jones", due: "2026-12-31", evidence: "seal-roundtrip-report.json#demo_recording" },
      { id: "g2-exit-parity", title: "EXIT — Demo + parity report", status: "ready_to_execute", owner: "Travis D Jones", due: "2026-12-31", evidence: "G2-checklist.yaml" },
    ],
  },
  G3: {
    gate: {
      id: "G3",
      name: "Foundry / PDK",
      status: "ready_to_execute",
      exit: "Signed shuttle slot + DRC-clean EDGE subset",
      pack_path: "hardware/aetherion-qai/gates/G3/",
      owner: "Travis D Jones",
      target_close: "2027-06-30",
      honesty_note: "Shuttle slot is LOI template until signed",
    },
    items: [
      { id: "g3-nda-pdk", title: "NDA + PDK access", status: "ready_to_execute", owner: "Travis D Jones + counsel", due: "2027-03-15", evidence: "pdk-selection.md" },
      { id: "g3-foundry-tracker", title: "Foundry outreach tracker", status: "ready_to_execute", owner: "Travis D Jones", due: "2027-02-01", evidence: "foundry-nda-tracker.csv" },
      { id: "g3-shuttle-vendor", title: "Choose shuttle / MPW vendor", status: "ready_to_execute", owner: "Travis D Jones", due: "2027-04-01", evidence: "mpw-shuttle-comparison.md" },
      { id: "g3-osat-shortlist", title: "Package / OSAT shortlist", status: "ready_to_execute", owner: "Travis D Jones", due: "2027-04-15", evidence: "osat-shortlist.md" },
      { id: "g3-edge-subset-drc", title: "DRC-clean EDGE subset", status: "ready_to_execute", owner: "PD contractor", due: "2027-05-31", evidence: "edge-subset-drc-checklist.md" },
      { id: "g3-shuttle-loi", title: "Shuttle reservation LOI template", status: "ready_to_execute", owner: "Travis D Jones", due: "2027-06-01", evidence: "shuttle-reservation-template.md" },
      { id: "g3-exit-shuttle-drc", title: "EXIT — Signed slot + DRC clean", status: "ready_to_execute", owner: "Travis D Jones", due: "2027-06-30", evidence: "G3-checklist.yaml" },
    ],
  },
};

export function computeProgressPct(items: GateChecklistItem[]): number {
  if (items.length === 0) return 0;
  const complete = items.filter((i) => i.status === "complete").length;
  return Math.round((complete / items.length) * 100);
}

export function loadGateChecklist(gateId: "G1" | "G2" | "G3"): GateChecklist {
  return GATE_CHECKLISTS[gateId];
}

export function gateParametersFromChecklist(checklist: GateChecklist): GateParameter[] {
  return checklist.items.map((item) => ({
    key: item.id,
    label: item.title,
    value: `${item.owner} · due ${item.due}`,
    status: item.status,
    evidence: `${checklist.gate.pack_path}${item.evidence}`,
  }));
}

export function getGateDetail(gateId: "G1" | "G2" | "G3"): ManufacturingGateDetail {
  const checklist = loadGateChecklist(gateId);
  return {
    id: checklist.gate.id,
    name: checklist.gate.name,
    status: checklist.gate.status,
    exit: checklist.gate.exit,
    packPath: checklist.gate.pack_path,
    owner: checklist.gate.owner,
    targetClose: checklist.gate.target_close,
    honestyNote: checklist.gate.honesty_note,
    progressPct: computeProgressPct(checklist.items),
    parameters: gateParametersFromChecklist(checklist),
    checklist,
  };
}

export function getGatesG1G3(): ManufacturingGateDetail[] {
  return (["G1", "G2", "G3"] as const).map(getGateDetail);
}

export function gateProgressSummaryLines(): string[] {
  return getGatesG1G3().flatMap((g) => [
    `${g.id} ${g.name} [${g.status}] ${g.progressPct}%`,
    `  exit: ${g.exit}`,
    ...(g.honestyNote ? [`  note: ${g.honestyNote}`] : []),
    ...g.parameters.map((p) => `  · ${p.label} [${p.status}] → ${p.evidence ?? "—"}`),
  ]);
}

/** G2 seal demo metrics (from seal-roundtrip-report.json template / sim run). */
export const G2_SEAL_DEMO = {
  board: "Digilent Arty A7-100T",
  fpgaFamily: "AMD/Xilinx Artix-7",
  mode: "simulation",
  digestMatch: true,
  totalCycles: 5,
  latencyNs: 50,
  honesty: "Sim-only until board funded",
} as const;
