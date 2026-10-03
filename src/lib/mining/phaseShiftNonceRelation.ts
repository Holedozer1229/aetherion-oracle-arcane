/**
 * Phase-shift nonce compute — special relation between unity-field Δt and nonce orbit.
 *
 *   Δt_rad = wrapPhase((v + u) · balanceFactor(x))     [temporalWormholeTraversal]
 *   φ = Δt_rad / (2π)                                   normalized phase
 *   nonce(k) = (origin + k · stride) mod 2³²           phase-orbit on uint32 ring
 *
 *   origin = laneStart + ⌊φ · laneSpan⌋ + (loopTick mod 6) · laneQuantum
 *   stride = ⌊(75/17) · 2¹⁶⌋ | 1                        odd — full orbit on Z/2³²Z
 *
 * Honesty: reorders forward nonce trials — does NOT invert hash or skip PoW work.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { SEVENTY_FIVE_OVER_SEVENTEEN } from "../qai/unityField";
import {
  temporalDisplacement,
  type TemporalDisplacement,
} from "../qai/temporalWormholeTraversal";
import type { MerkabaNonceLane } from "./merkabaMoneroMine";

export const PHASE_SHIFT_NONCE_KIND = "phase-shift-nonce-relation";
export const PHASE_SHIFT_NONCE_VERSION = "1.0.0";

export const PHASE_SHIFT_NONCE_HONESTY =
  "Phase-shift maps unity-field Δt to a deterministic nonce orbit (origin + k·stride). " +
  "Special relation reorders which nonces are tried first — same total hash work. " +
  "Does not reverse Merkaba/SHA256 or satisfy difficulty without forward hash trials.";

export type PhaseShiftNonceRelation = {
  kind: typeof PHASE_SHIFT_NONCE_KIND;
  version: typeof PHASE_SHIFT_NONCE_VERSION;
  /** Unity phase axes used for Δt. */
  v: number;
  u: number;
  x: number;
  displacement: TemporalDisplacement;
  /** Normalized phase φ ∈ [0, 1). */
  phi: number;
  /** uint32 nonce orbit origin. */
  origin: number;
  /** Odd stride — coprime to 2 for full uint32 orbit coverage. */
  stride: number;
  /** Lane this relation applies to (optional). */
  lane: number | null;
  laneStart: number;
  laneEnd: number;
  /** Human-readable special relation string. */
  relation: string;
  honesty: typeof PHASE_SHIFT_NONCE_HONESTY;
};

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Odd stride from 75/17 Caduceus ratio — special relation constant. */
export function phaseShiftStride(): number {
  return (Math.floor(SEVENTY_FIVE_OVER_SEVENTEEN * 65536) | 1) >>> 0;
}

/** Map displacement to normalized phase φ. */
export function phasePhiFromDisplacement(disp: TemporalDisplacement): number {
  return disp.deltaTRad / (2 * Math.PI);
}

/**
 * Compute phase-shift nonce relation for a lane or global uint32 space.
 *
 * Special relation:
 *   origin = laneStart + (⌊φ · span⌋ + (loopTick % 6) · ⌊span/6⌋ + sealOffset) mod span
 *   stride = phaseShiftStride()
 */
export function computePhaseShiftNonceRelation(input: {
  v?: number;
  u?: number;
  x?: number;
  lane?: MerkabaNonceLane | null;
  foldDigestHex?: string;
  merkabaSeal?: string;
  displacement?: TemporalDisplacement;
}): PhaseShiftNonceRelation {
  const v = input.v ?? 0;
  const u = input.u ?? 0;
  const x = input.x ?? 1;
  const disp = input.displacement ?? temporalDisplacement(v, u, x);
  const phi = phasePhiFromDisplacement(disp);

  const laneStart = input.lane?.nonceStart ?? 0;
  const laneEnd = input.lane?.nonceEnd ?? 0xffffffff;

  let origin: number;
  const stride = phaseShiftStride();

  if (!input.lane) {
    const seal = input.foldDigestHex || input.merkabaSeal
      ? toHex(
          sha256(
            utf8(`${input.foldDigestHex ?? ""}|${input.merkabaSeal ?? ""}|global|${disp.deltaTRad}`),
          ),
        )
      : "0".repeat(64);
    const phiOrigin = Math.floor(phi * 4294967295);
    const tickBump = (disp.loopTick % 6) * 0x2aaaaaaa;
    origin = (phiOrigin ^ Number.parseInt(seal.slice(0, 8), 16) ^ tickBump) >>> 0;
  } else {
    const span = laneEnd - laneStart + 1;
    const laneQuantum = Math.floor(span / 6);
    const phaseOffset = Math.floor(phi * span);
    const tickOffset = (disp.loopTick % 6) * laneQuantum;

    let sealOffset = 0;
    if (input.foldDigestHex || input.merkabaSeal) {
      const seal = toHex(
        sha256(
          utf8(`${input.foldDigestHex ?? ""}|${input.merkabaSeal ?? ""}|${input.lane.lane}`),
        ),
      );
      sealOffset = Number.parseInt(seal.slice(0, 8), 16) % span;
    }

    const originInLane = (phaseOffset + tickOffset + sealOffset) % span;
    origin = (laneStart + originInLane) >>> 0;
  }

  const relation =
    `nonce(k) = (origin + k·stride) mod 2³²; ` +
    `origin=${origin}; stride=${stride}; φ=${phi.toFixed(6)}; Δt=${disp.deltaTRad.toFixed(6)} rad; tick=${disp.loopTick}`;

  return {
    kind: PHASE_SHIFT_NONCE_KIND,
    version: PHASE_SHIFT_NONCE_VERSION,
    v,
    u,
    x,
    displacement: disp,
    phi,
    origin,
    stride,
    lane: input.lane?.lane ?? null,
    laneStart,
    laneEnd,
    relation,
    honesty: PHASE_SHIFT_NONCE_HONESTY,
  };
}

/** k-th nonce in phase-orbit order (uint32 wrap). */
export function phaseShiftNonceAt(relation: PhaseShiftNonceRelation, k: number): number {
  return ((relation.origin + k * relation.stride) >>> 0) & 0xffffffff;
}

/** Generate up to maxSteps nonces in phase-shift order, optionally clamped to lane. */
export function phaseShiftNonceSequence(
  relation: PhaseShiftNonceRelation,
  maxSteps: number,
  options?: { clampToLane?: boolean },
): number[] {
  const clamp = options?.clampToLane ?? true;
  const out: number[] = [];
  const seen = new Set<number>();

  for (let k = 0; k < maxSteps && out.length < maxSteps; k++) {
    const n = phaseShiftNonceAt(relation, k);
    if (seen.has(n)) break;
    seen.add(n);
    if (clamp && relation.lane != null) {
      if (n < relation.laneStart || n > relation.laneEnd) continue;
    }
    out.push(n);
  }

  if (out.length === 0 && maxSteps > 0) {
    out.push(relation.origin);
  }
  return out;
}

/** Rotate six-fold lanes by phase tick — delegates to loopTick mod 6. */
export function phaseRotatedLaneIndex(lane: number, displacement: TemporalDisplacement): number {
  return (lane + (displacement.loopTick % 6)) % 6;
}

/** Build relations for all six Merkaba lanes at once. */
export function computePhaseShiftRelationsForLanes(input: {
  lanes: MerkabaNonceLane[];
  v?: number;
  u?: number;
  foldDigestHex?: string;
  merkabaSeal?: string;
}): PhaseShiftNonceRelation[] {
  const disp = temporalDisplacement(input.v ?? 0, input.u ?? 0, 1);
  return input.lanes.map((lane) =>
    computePhaseShiftNonceRelation({
      v: input.v,
      u: input.u,
      lane,
      foldDigestHex: input.foldDigestHex,
      merkabaSeal: input.merkabaSeal,
      displacement: disp,
    }),
  );
}

export function phaseShiftNonceTraceLines(relation: PhaseShiftNonceRelation): string[] {
  const preview = phaseShiftNonceSequence(relation, 6).join(", ");
  return [
    "PHASE-SHIFT NONCE RELATION — unity Δt → nonce orbit",
    relation.honesty,
    "",
    relation.relation,
    `lane · ${relation.lane ?? "global"} · [${relation.laneStart.toLocaleString()}–${relation.laneEnd.toLocaleString()}]`,
    `φ · ${relation.phi.toFixed(6)} · Δt · ${relation.displacement.deltaTRad.toFixed(6)} rad · tick · ${relation.displacement.loopTick}`,
    `preview nonces · ${preview}`,
  ];
}
