/**
 * Temporal Displacement Wormhole Traversal — symbolic geometric lab.
 *
 * NOT real spacetime wormhole engineering. This lane models constraint-satisfaction
 * and verifiable round-trip closure across existing motifs:
 *
 *   · Phase displacement Δt from unity field axes (v, u) at temporal slice x
 *   · x = 1 as unity anchor where C = 1 = x (temporal slice)
 *   · Merkaba fold = spatial compression into wormhole tube
 *   · Merkaba unfold = traversal emergence back to readable state
 *   · EPR wormhole ledger = 256-bit entangled channel captured at keygen
 *   · Regal loop motif = cyclic clock fidelity after N ticks
 *
 * "Solved" in this model: enter wormhole → fold → emerge at unity anchor with
 *   unfold.verified && unityField.unityHolds && loopFidelityClose ≈ 1
 * — a reproducible geometric receipt, not a physics claim.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import {
  balanceFactor,
  fieldVu,
  verifyUnityField,
  type UnityFieldVerification,
} from "./unityField";
import { merkabaFold, merkabaUnfold } from "../sacredGeometry/merkabaUnfold";
import {
  generateDeterministicWormholeKeypair,
  wormholeAttestationRoot,
  type EprWormholeLedger,
} from "../sacredGeometry/eprWormhole256";
import { computeRegalLoop, LOOP_HOURS } from "../quantumTimeLoop";
import { tetraGroverTipHash } from "./tetraGrover";

export const TEMPORAL_WORMHOLE_KIND = "temporal-wormhole-traversal";
export const TEMPORAL_WORMHOLE_VERSION = "1.0.0";
export const UNITY_TEMPORAL_SLICE = 1;

export const TEMPORAL_WORMHOLE_SPEC =
  "Temporal wormhole lab — phase displacement + Merkaba fold/unfold round-trip at unity anchor x=1. Symbolic geometry, not spacetime engineering.";

export type TemporalDisplacement = {
  /** Radians — combined phase offset from (v, u) scaled by unity balance at x. */
  deltaTRad: number;
  /** Unit interval — maps displacement to one regal-loop dynasty. */
  deltaTNormalized: number;
  /** Discrete court-hour tick on the 12-site regal loop ring. */
  loopTick: number;
  /** Euclidean distance from phase origin in (v, u). */
  phaseOriginDistance: number;
  /** Unity field balance factor at slice x. */
  balanceAtX: number;
  /** field(v,u) scalar at entry. */
  fieldScalar: number;
};

export type TraversalPhase = {
  step: "enter" | "fold" | "displace" | "emerge" | "anchor";
  label: string;
  detail: string;
  verified: boolean;
};

export type TemporalWormholeEvidence = {
  kind: typeof TEMPORAL_WORMHOLE_KIND;
  version: typeof TEMPORAL_WORMHOLE_VERSION;
  seed: string;
  x: number;
  v: number;
  u: number;
  displacement: TemporalDisplacement;
  unityEntry: UnityFieldVerification;
  unityEmerge: UnityFieldVerification;
  foldDigestHex: string;
  unfoldVerified: boolean;
  messageRoundTrip: boolean;
  eprPairHash: string;
  attestationRoot: string;
  loopFidelityClose: number;
  loopMixing: string;
  phases: TraversalPhase[];
  solved: boolean;
  note: string;
  rails: string[];
};

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function wrapPhase(rad: number): number {
  const twoPi = 2 * Math.PI;
  let r = rad % twoPi;
  if (r < 0) r += twoPi;
  return r;
}

/**
 * Temporal displacement Δt from unity field phase axes (v, u) at slice x.
 * Δt_rad = (v + u) · balanceFactor(x) — phase offset scaled to structural balance.
 */
export function temporalDisplacement(v: number, u: number, x = UNITY_TEMPORAL_SLICE): TemporalDisplacement {
  const balanceAtX = balanceFactor(x);
  const deltaTRad = wrapPhase((v + u) * balanceAtX);
  const deltaTNormalized = deltaTRad / (2 * Math.PI);
  const loopTick = Math.min(LOOP_HOURS, Math.round(deltaTNormalized * LOOP_HOURS));
  const phaseOriginDistance = Math.hypot(v, u);

  return {
    deltaTRad,
    deltaTNormalized,
    loopTick,
    phaseOriginDistance,
    balanceAtX,
    fieldScalar: fieldVu(v, u),
  };
}

/** Canonical wormhole channel message — reproducible from phase state + seed. */
export function traversalChannelMessage(params: {
  v: number;
  u: number;
  x: number;
  seed: string;
  displacement: TemporalDisplacement;
}): string {
  const { v, u, x, seed, displacement } = params;
  return (
    `temporal-wormhole|v=${v.toFixed(8)}|u=${u.toFixed(8)}|x=${x}|` +
    `deltaT=${displacement.deltaTRad.toFixed(8)}|tick=${displacement.loopTick}|` +
    `balance=${displacement.balanceAtX.toFixed(8)}|seed=${seed}|anchor=C=1=x`
  );
}

function evidenceRoot(payload: string): string {
  return toHex(sha256(utf8(payload)));
}

/**
 * Execute symbolic wormhole traversal: enter → fold → displace → emerge → anchor.
 * Round-trip holds when Merkaba unfold recovers the channel and unity chain closes at x=1.
 */
export function traverseTemporalWormhole(params?: {
  v?: number;
  u?: number;
  x?: number;
  seed?: string;
  epsilon?: number;
}): TemporalWormholeEvidence {
  const v = params?.v ?? 0;
  const u = params?.u ?? 0;
  const x = params?.x ?? UNITY_TEMPORAL_SLICE;
  const seed = params?.seed ?? "temporal-wormhole-demo";
  const epsilon = params?.epsilon ?? 1e-10;

  const displacement = temporalDisplacement(v, u, x);
  const unityEntry = verifyUnityField({ x, v, u, epsilon });
  const channelMsg = traversalChannelMessage({ v, u, x, seed, displacement });

  const phases: TraversalPhase[] = [];

  // Enter wormhole — phase state committed
  phases.push({
    step: "enter",
    label: "Enter wormhole mouth",
    detail: `Phase (v=${v}, u=${u}) at temporal slice x=${x}; Δt=${displacement.deltaTRad.toFixed(6)} rad`,
    verified: true,
  });

  // Fold — spatial compression via Merkaba dual-tetrahedron
  const fold = merkabaFold(channelMsg, { mode: "bitcoin-isomorph" });
  phases.push({
    step: "fold",
    label: "Merkaba fold (spatial compression)",
    detail: `Digest ${fold.digestHex.slice(0, 16)}… · ${fold.ledger.steps.length} ledger steps`,
    verified: fold.ledger.steps.length > 0,
  });

  // Displace — unity field balance carries phase through wormhole tube
  const displaceVerified =
    Math.abs(displacement.balanceAtX - balanceFactor(x)) < epsilon &&
    Number.isFinite(displacement.deltaTRad);
  phases.push({
    step: "displace",
    label: "Temporal displacement",
    detail:
      `Δt_norm=${displacement.deltaTNormalized.toFixed(6)} · loop tick ${displacement.loopTick}/${LOOP_HOURS} · ` +
      `field=${displacement.fieldScalar.toFixed(6)}`,
    verified: displaceVerified,
  });

  // Emerge — Merkaba unfold recovers channel message
  const unfold = merkabaUnfold(fold.digestHex, fold.ledger);
  const emergedText = unfold.messageText ?? new TextDecoder().decode(unfold.message);
  const messageRoundTrip = emergedText === channelMsg;
  phases.push({
    step: "emerge",
    label: "Merkaba unfold (traversal emergence)",
    detail: messageRoundTrip
      ? "Channel message recovered exactly — ledger reversibility holds"
      : "Unfold mismatch — fail-closed",
    verified: unfold.verified && messageRoundTrip,
  });

  // Anchor — unity field at C=1=x after emergence (return to phase origin at temporal slice)
  const unityEmerge = verifyUnityField({ x: UNITY_TEMPORAL_SLICE, v: 0, u: 0, epsilon });
  const anchorVerified = unityEmerge.unityHolds && Math.abs(x - UNITY_TEMPORAL_SLICE) < epsilon;
  phases.push({
    step: "anchor",
    label: "Unity anchor C=1=x",
    detail: anchorVerified
      ? `Emerged at temporal slice x=${UNITY_TEMPORAL_SLICE}; C=1=x chain holds`
      : "Unity anchor failed — fail-closed",
    verified: anchorVerified,
  });

  // EPR wormhole ledger entanglement at keygen (256-bit binding)
  const eprKeypair = generateDeterministicWormholeKeypair(`${seed}:epr`);
  const eprLedger: EprWormholeLedger = eprKeypair.wormholeLedger;
  const attestationRoot = wormholeAttestationRoot(
    tetraGroverTipHash(`${seed}:temporal`),
    eprLedger.eprPairHash,
    eprKeypair.publicKeyHex,
  );

  // Regal loop — cyclic clock fidelity motif
  const loop = computeRegalLoop(`${seed}:loop`);
  const loopFidelityClose = loop.fidelityClose;

  const solved =
    messageRoundTrip &&
    unfold.verified &&
    unityEntry.unityHolds &&
    unityEmerge.unityHolds &&
    anchorVerified &&
    displaceVerified &&
    loopFidelityClose >= 1 - 1e-6;

  return {
    kind: TEMPORAL_WORMHOLE_KIND,
    version: TEMPORAL_WORMHOLE_VERSION,
    seed,
    x,
    v,
    u,
    displacement,
    unityEntry,
    unityEmerge,
    foldDigestHex: fold.digestHex,
    unfoldVerified: unfold.verified,
    messageRoundTrip,
    eprPairHash: eprLedger.eprPairHash,
    attestationRoot,
    loopFidelityClose,
    loopMixing: loop.mixing,
    phases,
    solved,
    note: solved
      ? "Temporal wormhole traversal SOLVED in lab model: round-trip + unity anchor + loop fidelity close."
      : "Traversal incomplete — one or more verification gates failed (honest fail-closed).",
    rails: temporalWormholeHonestyRails(),
  };
}

export function temporalWormholeHonestyRails(): string[] {
  return [
    TEMPORAL_WORMHOLE_SPEC,
    "NOT real spacetime wormhole engineering — symbolic constraint-satisfaction lab",
    "Δt is phase offset from (v,u) scaled by unity balanceFactor(x), not physical time travel",
    "Merkaba fold/unfold round-trip uses ledger reversibility — auxiliary fold ledger required",
    "EPR wormhole 256-bit channel is entangled keygen auxiliary data, not ECDLP break",
    "Regal loop fidelity is linear-algebra myth on a 12-site ring — not a machine rewriting clocks",
    "Solved = verifiable round-trip at unity anchor C=1=x, reproducible from seed",
  ];
}

/** Trace lines for /chipset and /caduceus/speculative lab runs. */
export function temporalWormholeTraceLines(seed = "temporal-wormhole-demo"): string[] {
  const evidence = traverseTemporalWormhole({ seed, v: 0, u: 0, x: UNITY_TEMPORAL_SLICE });

  return [
    "TEMPORAL DISPLACEMENT WORMHOLE TRAVERSAL — symbolic geometric lab",
    "═".repeat(72),
    evidence.note,
    "",
    "── What SOLVED means in this model ──",
    "  enter → Merkaba fold → phase Δt → unfold → emerge at C=1=x",
    "  round-trip verified · unity chain holds · loop fidelity closes",
    "  NOT a claim of real spacetime wormhole engineering",
    "",
    `seed · ${evidence.seed}`,
    `temporal slice x · ${evidence.x} (anchor ${UNITY_TEMPORAL_SLICE})`,
    `phase (v, u) · (${evidence.v}, ${evidence.u})`,
    "",
    "── Temporal displacement Δt ──",
    `Δt_rad · ${evidence.displacement.deltaTRad.toFixed(8)}`,
    `Δt_norm · ${evidence.displacement.deltaTNormalized.toFixed(8)}`,
    `loop tick · ${evidence.displacement.loopTick} / ${LOOP_HOURS}`,
    `balanceFactor(x) · ${evidence.displacement.balanceAtX.toFixed(8)}`,
    `field(v,u) · ${evidence.displacement.fieldScalar.toFixed(8)}`,
    "",
    "── Traversal phases ──",
    ...evidence.phases.map(
      (p) => `  [${p.step}] ${p.label} · ${p.verified ? "verified" : "FAIL"} · ${p.detail}`,
    ),
    "",
    "── Unity field at anchor ──",
    `entry unityHolds · ${evidence.unityEntry.unityHolds ? "yes" : "no"}`,
    `emerge unityHolds · ${evidence.unityEmerge.unityHolds ? "yes" : "no"}`,
    `message round-trip · ${evidence.messageRoundTrip ? "yes" : "no"}`,
    `fold digest · ${evidence.foldDigestHex.slice(0, 32)}…`,
    "",
    "── EPR wormhole ledger (256-bit entanglement at keygen) ──",
    `epr pair hash · ${evidence.eprPairHash.slice(0, 32)}…`,
    `attestation root · ${evidence.attestationRoot.slice(0, 32)}…`,
    "",
    "── Regal loop (chronoloan / time-loop motif) ──",
    `fidelity close · ${evidence.loopFidelityClose.toFixed(8)}`,
    `court mixing · ${evidence.loopMixing}`,
    "",
    `SOLVED · ${evidence.solved ? "yes" : "no"}`,
    `evidence root · ${evidenceRoot(`${evidence.seed}:${evidence.attestationRoot}`).slice(0, 32)}…`,
    "",
    "── Honesty rails ──",
    ...evidence.rails.map((r) => `  · ${r}`),
  ];
}
