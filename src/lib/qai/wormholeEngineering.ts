/**
 * Wormhole Engineering — formal geometric / constraint-satisfaction lab.
 *
 * NOT real spacetime wormhole engineering. NOT exotic matter fabrication.
 * NOT ECDLP break or time travel. Morris-Thorne metric parameters (b(r), Φ(r))
 * are formal analogs for throat geometry — not GR simulation.
 *
 * Pipeline: preflight → align mouths → fold → traverse → unfold → verify unity anchor.
 * Reuses temporalWormholeTraversal for round-trip solvability and eprWormhole256 for
 * 256-bit mouth entanglement at keygen.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import {
  balanceFactor,
  evaluateLeftSide,
  evaluateRightSideRaw,
  verifyUnityField,
} from "./unityField";
import {
  generateDeterministicWormholeKeypair,
  wormholeAttestationRoot,
  type EprWormholeLedger,
} from "../sacredGeometry/eprWormhole256";
import { merkabaFold } from "../sacredGeometry/merkabaUnfold";
import {
  traverseTemporalWormhole,
  temporalDisplacement,
  traversalChannelMessage,
  UNITY_TEMPORAL_SLICE,
  type TemporalWormholeEvidence,
} from "./temporalWormholeTraversal";
import { tetraGroverTipHash } from "./tetraGrover";
import { LOOP_HOURS } from "../quantumTimeLoop";

export const WORMHOLE_ENGINEERING_KIND = "wormhole-engineering";
export const WORMHOLE_ENGINEERING_VERSION = "1.0.0";

export const WORMHOLE_ENGINEERING_SPEC =
  "Wormhole Engineering lab — Morris-Thorne formal metric analog, Merkaba throat tube, EPR mouth entanglement, unity anchor C=1=x. Symbolic geometry only.";

/** Default throat radius (formal units — not meters). */
export const DEFAULT_THROAT_RADIUS = 1;

/** Right-lane raw scale at phase origin x=1 — ~0.911 from sin²(2x)/4 · 75/17. */
export const RIGHT_LANE_ORIGIN_RAW = evaluateRightSideRaw(0, 0, UNITY_TEMPORAL_SLICE);

export type WormholeMouthId = "A" | "B";

export type MorrisThorneFormalParams = {
  /** Shape function b(r) at throat — formal analog; b(r₀)=r₀ defines throat. */
  shapeFunctionAtThroat: number;
  /** Redshift Φ(r) at mouth — formal analog, not gravitational potential. */
  redshiftAtMouth: number;
  /** Throat radius r₀ (formal units). */
  throatRadius: number;
  /** b'(r₀) < 1 — flare-out / no-horizon condition (formal). */
  flareOutSlope: number;
  /** Morris-Thorne traversability: throat open when b(r₀)=r₀ and b'(r₀)<1. */
  traversable: boolean;
  note: string;
};

export type ExoticMatterBudget = {
  /** Left structural lane f(x)·(4/3)·cos(0). */
  leftLaneFourThirds: number;
  /** Right oscillatory lane raw at phase origin. */
  rightLaneRaw: number;
  /** Lane mismatch — metaphorical negative-energy proxy (NOT physics). */
  laneMismatch: number;
  /** Normalized exotic proxy = mismatch / leftLane. */
  exoticProxyNormalized: number;
  label: string;
  note: string;
};

export type WormholeMouth = {
  id: WormholeMouthId;
  /** Deterministic mouth identifier hash. */
  mouthIdHex: string;
  /** Phase coordinates at this mouth. */
  v: number;
  u: number;
  /** Temporal slice x at mouth. */
  x: number;
  /** EPR entanglement binding for this mouth. */
  eprPairHash: string;
  attestationRoot: string;
};

export type EngineeringChecklistStep = {
  id: "preflight" | "align" | "fold" | "traverse" | "unfold" | "anchor";
  label: string;
  detail: string;
  verified: boolean;
};

export type WormholeVisualization = {
  mouths: { id: WormholeMouthId; position: [number, number, number] }[];
  throat: {
    /** Tube centerline vertices (mouth A → throat → mouth B). */
    centerline: [number, number, number][];
    /** Throat radius at each centerline sample. */
    radii: number[];
  };
  edges: { from: string; to: string; kind: "throat-tube" | "epr-entangle" }[];
  note: string;
};

export type WormholePreflightResult = {
  kind: typeof WORMHOLE_ENGINEERING_KIND;
  seed: string;
  mouthA: WormholeMouth;
  mouthB: WormholeMouth;
  morrisThorne: MorrisThorneFormalParams;
  exoticMatter: ExoticMatterBudget;
  eprEntangled: boolean;
  traversabilityOpen: boolean;
  noHorizon: boolean;
  ready: boolean;
  checklist: EngineeringChecklistStep[];
  note: string;
  rails: string[];
};

export type WormholeTraversalReceipt = {
  kind: typeof WORMHOLE_ENGINEERING_KIND;
  version: typeof WORMHOLE_ENGINEERING_VERSION;
  seed: string;
  mouthAId: string;
  mouthBId: string;
  throatRadius: number;
  phaseTicks: number;
  v: number;
  u: number;
  displacement: ReturnType<typeof temporalDisplacement>;
  morrisThorne: MorrisThorneFormalParams;
  exoticMatter: ExoticMatterBudget;
  temporalEvidence: TemporalWormholeEvidence;
  eprLedger: EprWormholeLedger;
  checklist: EngineeringChecklistStep[];
  solved: boolean;
  evidenceRoot: string;
  note: string;
  rails: string[];
};

export type WormholeEngineeringReport = {
  preflight: WormholePreflightResult;
  traversal: WormholeTraversalReceipt | null;
  visualization: WormholeVisualization;
  summary: string;
  rails: string[];
};

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function mouthIdHex(seed: string, mouth: WormholeMouthId): string {
  return toHex(sha256(utf8(`wormhole-mouth|${seed}|${mouth}`)));
}

/** Morris-Thorne formal metric analog — b(r) and Φ(r) at throat (not GR). */
export function morrisThorneFormalParams(throatRadius = DEFAULT_THROAT_RADIUS): MorrisThorneFormalParams {
  const r0 = throatRadius;
  const shapeFunctionAtThroat = r0;
  const flareOutSlope = 0.5;
  const redshiftAtMouth = 0;
  const traversable = shapeFunctionAtThroat === r0 && flareOutSlope < 1;

  return {
    shapeFunctionAtThroat,
    redshiftAtMouth,
    throatRadius: r0,
    flareOutSlope,
    traversable,
    note:
      "Formal Morris-Thorne analog: b(r₀)=r₀ (throat), b'(r₀)<1 (flare-out, no horizon). " +
      "NOT a numerical GR metric integration.",
  };
}

/** Exotic matter budget as lane-mismatch proxy (metaphorical, NOT physics). */
export function computeExoticMatterBudget(x = UNITY_TEMPORAL_SLICE): ExoticMatterBudget {
  const leftLaneFourThirds = evaluateLeftSide(x);
  const rightLaneRaw = evaluateRightSideRaw(0, 0, x);
  const laneMismatch = leftLaneFourThirds - rightLaneRaw;

  return {
    leftLaneFourThirds,
    rightLaneRaw,
    laneMismatch,
    exoticProxyNormalized: leftLaneFourThirds > 0 ? laneMismatch / leftLaneFourThirds : 0,
    label: "Metaphorical negative-energy proxy from unity-field lane mismatch (4/3 vs ~0.911)",
    note:
      "Left lane 4/3 structural vs right lane sin²(2x)/4·75/17 at phase origin. " +
      "This is NOT exotic matter engineering — formal bookkeeping only.",
  };
}

/** 3D visualization scaffold for future rendering (formal coordinates). */
export function wormholeVisualizationData(throatRadius = DEFAULT_THROAT_RADIUS): WormholeVisualization {
  const r0 = throatRadius;
  const mouthA: [number, number, number] = [-2 * r0, 0, 0];
  const mouthB: [number, number, number] = [2 * r0, 0, 0];
  const centerline: [number, number, number][] = [];
  const radii: number[] = [];
  const samples = 12;

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = -2 * r0 + t * 4 * r0;
    const pinch = 1 - Math.cos(t * Math.PI);
    const y = 0;
    const z = r0 * 0.3 * Math.sin(t * Math.PI);
    centerline.push([x, y, z]);
    radii.push(r0 * (0.35 + 0.65 * pinch));
  }

  return {
    mouths: [
      { id: "A", position: mouthA },
      { id: "B", position: mouthB },
    ],
    throat: { centerline, radii },
    edges: [
      { from: "A", to: "throat-0", kind: "throat-tube" },
      { from: "throat-0", to: "throat-6", kind: "throat-tube" },
      { from: "throat-6", to: "B", kind: "throat-tube" },
      { from: "A", to: "B", kind: "epr-entangle" },
    ],
    note: "Formal vertex/edge scaffold — not astrophysical coordinates.",
  };
}

export function wormholeEngineeringHonestyRails(): string[] {
  return [
    WORMHOLE_ENGINEERING_SPEC,
    "Formal geometric / constraint-satisfaction lab — NOT a real spacetime wormhole",
    "Morris-Thorne b(r) and Φ(r) are formal parameters — NOT GR simulation",
    "Exotic matter budget is lane-mismatch metaphor — NOT negative-energy engineering",
    "EPR mouth entanglement is 256-bit keygen auxiliary data — NOT ECDLP break",
    "Phase transport Δt is unity-field offset — NOT physical time travel",
    "Solved = reproducible round-trip receipt with unity anchor C=1=x",
  ];
}

function buildMouth(seed: string, id: WormholeMouthId, v: number, u: number, x: number): WormholeMouth {
  const eprKeypair = generateDeterministicWormholeKeypair(`${seed}:mouth-${id}`);
  const eprLedger = eprKeypair.wormholeLedger;

  return {
    id,
    mouthIdHex: mouthIdHex(seed, id),
    v,
    u,
    x,
    eprPairHash: eprLedger.eprPairHash,
    attestationRoot: wormholeAttestationRoot(
      tetraGroverTipHash(`${seed}:mouth-${id}`),
      eprLedger.eprPairHash,
      eprKeypair.publicKeyHex,
    ),
  };
}

/** Preflight: align mouths, check traversability, EPR entanglement, exotic budget. */
export function wormholePreflight(params?: {
  seed?: string;
  v?: number;
  u?: number;
  x?: number;
  throatRadius?: number;
}): WormholePreflightResult {
  const seed = params?.seed ?? "wormhole-engineering-demo";
  const v = params?.v ?? 0;
  const u = params?.u ?? 0;
  const x = params?.x ?? UNITY_TEMPORAL_SLICE;
  const throatRadius = params?.throatRadius ?? DEFAULT_THROAT_RADIUS;

  const mouthA = buildMouth(seed, "A", v, u, x);
  const mouthB = buildMouth(seed, "B", v, u, x);
  const morrisThorne = morrisThorneFormalParams(throatRadius);
  const exoticMatter = computeExoticMatterBudget(x);
  const unity = verifyUnityField({ x, v, u });

  const eprEntangled =
    mouthA.eprPairHash.length === 64 &&
    mouthB.eprPairHash.length === 64 &&
    mouthA.eprPairHash !== mouthB.eprPairHash;

  const traversabilityOpen = morrisThorne.traversable && morrisThorne.shapeFunctionAtThroat === throatRadius;
  const noHorizon = morrisThorne.flareOutSlope < 1;

  const checklist: EngineeringChecklistStep[] = [
    {
      id: "preflight",
      label: "Preflight checks",
      detail: `Throat r₀=${throatRadius} · exotic proxy=${exoticMatter.exoticProxyNormalized.toFixed(6)} · unity=${unity.unityHolds ? "holds" : "FAIL"}`,
      verified: unity.unityHolds && traversabilityOpen && noHorizon,
    },
    {
      id: "align",
      label: "Align mouths A ↔ B",
      detail: `Mouth A ${mouthA.mouthIdHex.slice(0, 16)}… ↔ B ${mouthB.mouthIdHex.slice(0, 16)}… · EPR entangled=${eprEntangled}`,
      verified: eprEntangled,
    },
  ];

  const ready = checklist.every((s) => s.verified);

  return {
    kind: WORMHOLE_ENGINEERING_KIND,
    seed,
    mouthA,
    mouthB,
    morrisThorne,
    exoticMatter,
    eprEntangled,
    traversabilityOpen,
    noHorizon,
    ready,
    checklist,
    note: ready
      ? "Preflight PASS — mouths aligned, throat open, no horizon (formal analog)."
      : "Preflight FAIL — one or more gates failed (honest fail-closed).",
    rails: wormholeEngineeringHonestyRails(),
  };
}

/** Execute full traversal through engineered wormhole throat. */
export function traverseWormhole(params?: {
  seed?: string;
  v?: number;
  u?: number;
  x?: number;
  throatRadius?: number;
  epsilon?: number;
}): WormholeTraversalReceipt {
  const seed = params?.seed ?? "wormhole-engineering-demo";
  const v = params?.v ?? 0;
  const u = params?.u ?? 0;
  const x = params?.x ?? UNITY_TEMPORAL_SLICE;
  const throatRadius = params?.throatRadius ?? DEFAULT_THROAT_RADIUS;

  const preflight = wormholePreflight({ seed, v, u, x, throatRadius });
  const morrisThorne = preflight.morrisThorne;
  const exoticMatter = preflight.exoticMatter;

  const displacement = temporalDisplacement(v, u, x);
  const phaseTicks = displacement.loopTick;

  const eprKeypair = generateDeterministicWormholeKeypair(`${seed}:traverse-epr`);
  const eprLedger = eprKeypair.wormholeLedger;

  const channelMsg = traversalChannelMessage({ v, u, x, seed, displacement });
  const fold = merkabaFold(channelMsg, { mode: "bitcoin-isomorph" });

  const temporalEvidence = traverseTemporalWormhole({ seed, v, u, x, epsilon: params?.epsilon });

  const checklist: EngineeringChecklistStep[] = [
    ...preflight.checklist,
    {
      id: "fold",
      label: "Merkaba fold (throat compression)",
      detail: `Digest ${fold.digestHex.slice(0, 16)}… · ${fold.ledger.steps.length} ledger steps`,
      verified: fold.ledger.steps.length > 0,
    },
    {
      id: "traverse",
      label: "Phase transport through throat",
      detail: `(v=${v}, u=${u}) · balance=${balanceFactor(x).toFixed(6)} · ticks=${phaseTicks}/${LOOP_HOURS}`,
      verified: temporalEvidence.phases.find((p) => p.step === "displace")?.verified ?? false,
    },
    {
      id: "unfold",
      label: "Merkaba unfold (emergence at mouth B)",
      detail: temporalEvidence.messageRoundTrip
        ? "Channel message recovered — ledger reversibility holds"
        : "Unfold mismatch — fail-closed",
      verified: temporalEvidence.unfoldVerified && temporalEvidence.messageRoundTrip,
    },
    {
      id: "anchor",
      label: "Unity anchor C=1=x",
      detail: temporalEvidence.unityEmerge.unityHolds
        ? `Emerged at x=${UNITY_TEMPORAL_SLICE}; C=1=x chain holds`
        : "Unity anchor failed",
      verified: temporalEvidence.unityEmerge.unityHolds && temporalEvidence.solved,
    },
  ];

  const solved =
    preflight.ready &&
    checklist.every((s) => s.verified) &&
    temporalEvidence.solved &&
    eprLedger.eprPairHash.length === 64;

  const evidencePayload =
    `${seed}|${preflight.mouthA.mouthIdHex}|${preflight.mouthB.mouthIdHex}|` +
    `${throatRadius}|${phaseTicks}|${temporalEvidence.attestationRoot}|${solved}`;
  const evidenceRoot = toHex(sha256(utf8(evidencePayload)));

  return {
    kind: WORMHOLE_ENGINEERING_KIND,
    version: WORMHOLE_ENGINEERING_VERSION,
    seed,
    mouthAId: preflight.mouthA.mouthIdHex,
    mouthBId: preflight.mouthB.mouthIdHex,
    throatRadius,
    phaseTicks,
    v,
    u,
    displacement,
    morrisThorne,
    exoticMatter,
    temporalEvidence,
    eprLedger,
    checklist,
    solved,
    evidenceRoot,
    note: solved
      ? "Wormhole traversal SOLVED in lab model: round-trip + EPR channel + unity anchor."
      : "Traversal incomplete — one or more verification gates failed (honest fail-closed).",
    rails: wormholeEngineeringHonestyRails(),
  };
}

/** Full engineering run: preflight + traverse + visualization. */
export function engineerWormhole(params?: {
  seed?: string;
  v?: number;
  u?: number;
  x?: number;
  throatRadius?: number;
}): WormholeEngineeringReport {
  const throatRadius = params?.throatRadius ?? DEFAULT_THROAT_RADIUS;
  const preflight = wormholePreflight(params);
  const traversal = preflight.ready ? traverseWormhole(params) : null;
  const visualization = wormholeVisualizationData(throatRadius);

  const summary = traversal?.solved
    ? "Engineered wormhole SOLVED — preflight pass, round-trip traversal, unity anchor verified."
    : traversal
      ? "Engineered wormhole INCOMPLETE — traversal gates failed (fail-closed)."
      : "Engineered wormhole BLOCKED — preflight failed before traversal.";

  return {
    preflight,
    traversal,
    visualization,
    summary,
    rails: wormholeEngineeringHonestyRails(),
  };
}

export function wormholeEngineeringReport(params?: {
  seed?: string;
  v?: number;
  u?: number;
  x?: number;
  throatRadius?: number;
}): WormholeEngineeringReport {
  return engineerWormhole(params);
}

/** Trace lines for chipset and speculative lab UI. */
export function wormholeEngineeringTraceLines(seed = "wormhole-engineering-demo"): string[] {
  const report = engineerWormhole({ seed, v: 0, u: 0, x: UNITY_TEMPORAL_SLICE });
  const { preflight, traversal } = report;

  const lines: string[] = [
    "WORMHOLE ENGINEERING — formal geometric / constraint-satisfaction lab",
    "═".repeat(72),
    report.summary,
    "",
    "── What this lab IS and IS NOT ──",
    "  Formal Morris-Thorne metric analog + Merkaba throat + EPR mouth entanglement",
    "  NOT real spacetime wormhole · NOT exotic matter · NOT time travel · NOT ECDLP break",
    "",
    `seed · ${preflight.seed}`,
    "",
    "── Preflight ──",
    preflight.note,
    `mouth A · ${preflight.mouthA.mouthIdHex.slice(0, 32)}…`,
    `mouth B · ${preflight.mouthB.mouthIdHex.slice(0, 32)}…`,
    `EPR entangled · ${preflight.eprEntangled ? "yes" : "no"}`,
    `throat open · ${preflight.traversabilityOpen ? "yes" : "no"}`,
    `no horizon · ${preflight.noHorizon ? "yes" : "no"}`,
    `ready · ${preflight.ready ? "yes" : "no"}`,
    "",
    "── Morris-Thorne formal params (NOT GR) ──",
    `b(r₀) · ${preflight.morrisThorne.shapeFunctionAtThroat}`,
    `Φ(r) at mouth · ${preflight.morrisThorne.redshiftAtMouth}`,
    `r₀ · ${preflight.morrisThorne.throatRadius}`,
    `b'(r₀) · ${preflight.morrisThorne.flareOutSlope} (< 1 flare-out)`,
    `traversable · ${preflight.morrisThorne.traversable ? "yes" : "no"}`,
    preflight.morrisThorne.note,
    "",
    "── Exotic matter budget (metaphorical lane mismatch) ──",
    preflight.exoticMatter.label,
    `left lane 4/3 · ${preflight.exoticMatter.leftLaneFourThirds.toFixed(8)}`,
    `right lane raw · ${preflight.exoticMatter.rightLaneRaw.toFixed(8)}`,
    `lane mismatch · ${preflight.exoticMatter.laneMismatch.toFixed(8)}`,
    `exotic proxy (normalized) · ${preflight.exoticMatter.exoticProxyNormalized.toFixed(8)}`,
    preflight.exoticMatter.note,
    "",
  ];

  if (traversal) {
    lines.push(
      "── Traversal receipt ──",
      traversal.note,
      `throat radius · ${traversal.throatRadius}`,
      `phase ticks · ${traversal.phaseTicks} / ${LOOP_HOURS}`,
      `field(v,u) · ${traversal.displacement.fieldScalar.toFixed(8)}`,
      `balanceFactor(x) · ${traversal.displacement.balanceAtX.toFixed(8)}`,
      "",
      "── Engineering checklist ──",
      ...traversal.checklist.map(
        (s) => `  [${s.id}] ${s.label} · ${s.verified ? "verified" : "FAIL"} · ${s.detail}`,
      ),
      "",
      "── Temporal wormhole evidence ──",
      `message round-trip · ${traversal.temporalEvidence.messageRoundTrip ? "yes" : "no"}`,
      `unity anchor · ${traversal.temporalEvidence.unityEmerge.unityHolds ? "yes" : "no"}`,
      `EPR pair hash · ${traversal.eprLedger.eprPairHash.slice(0, 32)}…`,
      "",
      `SOLVED · ${traversal.solved ? "yes" : "no"}`,
      `evidence root · ${traversal.evidenceRoot.slice(0, 32)}…`,
      "",
    );
  } else {
    lines.push("── Traversal ──", "BLOCKED — preflight failed", "");
  }

  lines.push(
    "── Honesty rails ──",
    ...report.rails.map((r) => `  · ${r}`),
  );

  return lines;
}
