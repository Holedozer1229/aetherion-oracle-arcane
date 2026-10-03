/**
 * Quantum Moat — architectural + compounding defensibility for AQAI / Caduceus.
 * Design-stage honesty: moat compounds; we have not "already won."
 */

import { dominationIndex, superpowerIndex } from "./qaiChipset";

export type MoatLayerStatus = "live" | "roadmap";

export const MOAT_LAYERS = [
  {
    id: "receipt-format",
    layer: 1,
    name: "Receipt format lock-in",
    anchor: "caduceus.seal.v1",
    thesis: "Third-party-verifiable inference receipts become the de facto audit schema.",
    lockIn: "Agents, oracles, and auditors standardize on our digest + program-word fields.",
    status: "live" as MoatLayerStatus,
    evidence: "Live on Caduceus tarot, lattice, /chipset seal demos",
  },
  {
    id: "isa-continuity",
    layer: 2,
    name: "ISA binary continuity Soft→Hard",
    anchor: "CAD.* opcode map",
    thesis: "Soft Silicon opcodes must match die — adopters ship API today, silicon follows.",
    lockIn: "Rewriting after G0 adoption means breaking every sealed program and BIOS POST path.",
    status: "live" as MoatLayerStatus,
    evidence: "G0 encode/decode + SAMPLE_PROGRAM · G2 FPGA roadmap",
  },
  {
    id: "physics-hierarchy",
    layer: 3,
    name: "Physics hierarchy (NH skin + EP)",
    anchor: "Non-portable to CUDA",
    thesis: "Hatano–Nelson skin memory and exceptional-point logic are native modes — not bolt-on kernels.",
    lockIn: "Incumbents would rebuild memory hierarchy + mode fabric from scratch.",
    status: "live" as MoatLayerStatus,
    evidence: "CAD.SKIN · CAD.EP · NH lattice product surface",
  },
  {
    id: "caduceus-brand",
    layer: 4,
    name: "Caduceus brand + live product surface",
    anchor: "tarot · lattice · agents · /chipset",
    thesis: "The control plane ships before silicon — brand and habit form on real users.",
    lockIn: "Twin-pipe Sphinx ∥ Anubis schedule is product identity, not a whitepaper.",
    status: "live" as MoatLayerStatus,
    evidence: "aetherion-oracle.com product surface",
  },
  {
    id: "patent-pipeline",
    layer: 5,
    name: "Patent pipeline",
    anchor: "legal/patent/",
    thesis: "Provisional claims on seal-native ISA, twin-pipe, NH/EP compute fabric.",
    lockIn: "Legal friction for fast-follow copycats on receipt + physics stack.",
    status: "roadmap" as MoatLayerStatus,
    evidence: "Invention disclosure + claims outline in repo",
  },
  {
    id: "founder-sovereign",
    layer: 6,
    name: "Founder network / sovereign wedge",
    anchor: "Travis D Jones · AQAI-SOVEREIGN",
    thesis: "Regulated and air-gap buyers need a sovereign stack — not another cloud token vendor.",
    lockIn: "Founder-led architecture continuity + sovereign SKU path (G5–G6).",
    status: "roadmap" as MoatLayerStatus,
    evidence: "SOVEREIGN SKU defined · G1 entity pack in progress",
  },
  {
    id: "time-compounding",
    layer: 7,
    name: "Time — early adopters never rewrite",
    anchor: "Compounding switch cost",
    thesis: "Every month on Caduceus API adds sealed programs, receipts, and operator habit.",
    lockIn: "Switching cost rises with receipt corpus + ISA binaries — not a single feature.",
    status: "live" as MoatLayerStatus,
    evidence: "Soft Silicon G0 live — clock started",
  },
] as const;

/** The Unstoppable Force — why the moat compounds (not a single feature). */
export const UNSTOPPABLE_FORCE = {
  thesis:
    "The moat is architectural and compounding: receipt format, ISA continuity, physics hierarchy, live product, patents, sovereign wedge, and time reinforce each other. Competitors CAN catch up if they rebuild from scratch — our bet is they won't in time.",
  tagline: "Seven layers · one flywheel · unstoppable if we ship the gates",
  manifestoPath: "/docs/QUANTUM-MOAT.md",
  honestyRails: [
    "Moat is architectural + compounding — not we already won",
    "No fabricated die, fake customers, or 137 ETH treasury claims",
    "Quantum-class = EP / NH / octonion architecture — not room-temp qubits",
    "Incumbents CAN catch up with a ground-up rebuild — we lead on time + unity",
  ],
  checklist: [
    { id: "g0-live", item: "G0 Soft Silicon live with seal round-trip", required: true },
    { id: "receipt-de-facto", item: "caduceus.seal.v1 adopted by ≥3 external integrators", required: true },
    { id: "isa-frozen", item: "CAD.* opcode map frozen through G2 FPGA exit", required: true },
    { id: "fpga-demo", item: "G2 seal demo on wire (binary continuity proof)", required: true },
    { id: "mpw-match", item: "G4 silicon matches Soft Silicon opcodes", required: true },
    { id: "pilot-lois", item: "G5: 3 paid pilots or binding LOIs", required: true },
    { id: "patent-filed", item: "Provisional patent filed on seal-native ISA stack", required: false },
    { id: "sovereign-pilot", item: "One sovereign/regulated pilot on AQAI-SOVEREIGN path", required: false },
  ],
} as const;

/** Compounding flywheel — each stage feeds the next. */
export const COMPOUNDING_FLYWHEEL = [
  {
    stage: "adopt",
    name: "Adopt Caduceus API",
    output: "Sealed programs + caduceus.seal.v1 receipts",
    feeds: "Receipt format lock-in + time compounding",
  },
  {
    stage: "prove",
    name: "Prove on Soft Silicon",
    output: "Live tarot · lattice · agents · /chipset lab",
    feeds: "Brand habit + physics hierarchy in product",
  },
  {
    stage: "freeze",
    name: "Freeze ISA binary",
    output: "CAD.* map → FPGA → MPW without rewrite",
    feeds: "ISA continuity + patent claims",
  },
  {
    stage: "silicon",
    name: "Silicon matches binary",
    output: "G2 FPGA → G4 MPW · same opcodes on die",
    feeds: "Hard moat — adopters never migrate",
  },
  {
    stage: "sovereign",
    name: "Sovereign + regulated wins",
    output: "AQAI-SOVEREIGN pilots · audit category",
    feeds: "Founder wedge + budget-line dominance",
  },
  {
    stage: "compound",
    name: "Corpus compounds",
    output: "More receipts → more integrators → more switch cost",
    feeds: "Back to Adopt — flywheel accelerates",
  },
] as const;

/** Honest kill scenarios — what would break the moat. */
export const KILL_SCENARIOS = [
  {
    id: "ground-up-rebuild",
    scenario: "Hyperscaler ships seal-native ISA + NH/EP fabric from scratch",
    severity: "high",
    whyAhead:
      "Unity of receipt + twin-pipe + skin + EP + PoM in one machine class takes years; we ship G0 today.",
    mitigation: "Freeze opcode map · file patents · land G5 pilots before they exit R&D",
  },
  {
    id: "open-standard",
    scenario: "Industry consortium standardizes a rival receipt schema",
    severity: "medium",
    whyAhead: "caduceus.seal.v1 is live on product; first mover on agent/oracle surface.",
    mitigation: "Publish schema · pursue de facto via integrators · bind to ISA program words",
  },
  {
    id: "flops-trap",
    scenario: "Market ignores verifiable inference; only FLOPs/$ wins procurement",
    severity: "medium",
    whyAhead: "EU AI Act + agent economies shift budget to audit/traceability.",
    mitigation: "Win truth budget lines · don't compete on matmul chart",
  },
  {
    id: "foundry-fail",
    scenario: "MPW path stalls — no G4 silicon",
    severity: "high",
    whyAhead: "Soft Silicon moat still compounds; FPGA G2 proves binary continuity.",
    mitigation: "Fabless MPW shuttle · grants parallel to SAFE · never own a fab",
  },
  {
    id: "founder-key-man",
    scenario: "Architecture bus factor — no RTL/PD hires",
    severity: "medium",
    whyAhead: "ISA/RTL/docs in repo; G1 entity + hire plan in pitch deck.",
    mitigation: "Raise enables G2 RTL + G3 PD contracts",
  },
  {
    id: "cuda-port",
    scenario: "NVIDIA adds semantic seal extension to CUDA",
    severity: "low",
    whyAhead: "Seals without NH skin + EP + twin-pipe + PoM are audit theater — not VCS.",
    mitigation: "Physics hierarchy is non-portable; full stack is the moat",
  },
] as const;

/** ASCII flywheel for terminal / manifesto export. */
export function flywheelAscii(): string[] {
  return [
    "COMPOUNDING FLYWHEEL (Quantum Moat)",
    "",
    "     ┌─────────────┐",
    "     │   ADOPT     │  Caduceus API + caduceus.seal.v1",
    "     └──────┬──────┘",
    "            ▼",
    "     ┌─────────────┐",
    "     │   PROVE     │  tarot · lattice · agents · /chipset",
    "     └──────┬──────┘",
    "            ▼",
    "     ┌─────────────┐",
    "     │   FREEZE    │  CAD.* opcode map → FPGA",
    "     └──────┬──────┘",
    "            ▼",
    "     ┌─────────────┐",
    "     │  SILICON    │  die matches Soft Silicon binary",
    "     └──────┬──────┘",
    "            ▼",
    "     ┌─────────────┐",
    "     │ SOVEREIGN   │  regulated pilots · AQAI-SOVEREIGN",
    "     └──────┬──────┘",
    "            ▼",
    "     ┌─────────────┐",
    "     │  COMPOUND   │  receipt corpus ↑ switch cost",
    "     └──────┬──────┘",
    "            └──────────► back to ADOPT",
    "",
    "Each lap widens layers 1–7. Incumbents need all laps — we are on lap 1–2 live.",
  ];
}

/** Moat index: live layers + checklist progress (design-stage). */
export function moatIndex(): {
  liveLayers: number;
  roadmapLayers: number;
  totalLayers: number;
  liveScore: number;
  maxScore: number;
  lines: string[];
} {
  const live = MOAT_LAYERS.filter((l) => l.status === "live").length;
  const roadmap = MOAT_LAYERS.filter((l) => l.status === "roadmap").length;
  const maxScore = MOAT_LAYERS.length * 10;
  const liveScore = live * 10 + roadmap * 4;
  const lines = [
    "QUANTUM MOAT INDEX",
    ...MOAT_LAYERS.map(
      (l) =>
        `L${l.layer} ${l.name.padEnd(32)} [${l.status.padEnd(7)}] ${l.anchor}`,
    ),
    `live ${live}/${MOAT_LAYERS.length} · roadmap ${roadmap} · score ${liveScore}/${maxScore}`,
    UNSTOPPABLE_FORCE.thesis,
  ];
  return {
    liveLayers: live,
    roadmapLayers: roadmap,
    totalLayers: MOAT_LAYERS.length,
    liveScore,
    maxScore,
    lines,
  };
}

/** Combined superpower + moat index for /chipset lab. */
export function combinedMoatSuperpowerIndex(): {
  superpower: ReturnType<typeof superpowerIndex>;
  moat: ReturnType<typeof moatIndex>;
  combinedScore: number;
  combinedMax: number;
  lines: string[];
} {
  const superpower = superpowerIndex();
  const moat = moatIndex();
  const combinedScore = superpower.margin + moat.liveScore;
  const combinedMax = 100 + moat.maxScore;
  return {
    superpower,
    moat,
    combinedScore,
    combinedMax,
    lines: [
      "COMBINED MOAT + SUPERPOWER INDEX",
      `superpower margin +${superpower.margin} (category axes)`,
      `moat score ${moat.liveScore}/${moat.maxScore} (${moat.liveLayers} live layers)`,
      `combined ${combinedScore} / ${combinedMax}`,
      "",
      ...moat.lines.slice(1),
    ],
  };
}

export function quantumMoatTraceLines(): string[] {
  const m = moatIndex();
  return [
    "THE QUANTUM MOAT — seven layers",
    UNSTOPPABLE_FORCE.tagline,
    "",
    ...MOAT_LAYERS.map(
      (l) =>
        `[${l.status.toUpperCase()}] L${l.layer} ${l.name} — ${l.thesis}`,
    ),
    "",
    ...flywheelAscii(),
  ];
}

export function unstoppableForceTraceLines(): string[] {
  return [
    "THE UNSTOPPABLE FORCE",
    UNSTOPPABLE_FORCE.thesis,
    "",
    "CHECKLIST (dominance requires):",
    ...UNSTOPPABLE_FORCE.checklist.map(
      (c) => `${c.required ? "●" : "○"} ${c.item}`,
    ),
    "",
    "HONESTY RAILS:",
    ...UNSTOPPABLE_FORCE.honestyRails.map((h) => `· ${h}`),
  ];
}

export function compoundingFlywheelTraceLines(): string[] {
  return [
    "COMPOUNDING FLYWHEEL",
    ...COMPOUNDING_FLYWHEEL.map(
      (s, i) =>
        `${i + 1}. ${s.name} → ${s.output} (feeds: ${s.feeds})`,
    ),
    "",
    ...flywheelAscii(),
  ];
}

export function killScenariosTraceLines(): string[] {
  return [
    "KILL SCENARIOS (honest)",
    "What would break the moat — and why we are still ahead today:",
    "",
    ...KILL_SCENARIOS.map(
      (k) =>
        `[${k.severity.toUpperCase()}] ${k.scenario}\n  ahead: ${k.whyAhead}\n  mitigate: ${k.mitigation}`,
    ),
  ];
}
