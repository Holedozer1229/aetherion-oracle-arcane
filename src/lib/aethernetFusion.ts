/**
 * Aethernet fusion engine — deterministic, on-origin.
 *
 * Three lanes fused into one reasoning context for the Caduceus oracle:
 *   1. Warp oscillator  — twin-serpent (Sphinx / Anubis) coupled oscillators
 *                         detuned by a warp factor; yields phase lock + coherence.
 *   2. Caduceus ISA lane — executes the CAD.* opcode subset (see
 *                         hardware/aetherion-qai/docs/01-isa.md) over 64-bit regs.
 *   3. URUU EVM L1 lane — folds the live chain head (height + block hash) through
 *                         the 6-bit URUU step primitive / seal precompile analogue.
 *
 * No network calls here: callers pass chain head values in. The most recent
 * snapshot is published to a module singleton so the chat agent's `fusion`
 * tool reasons over the *live* page state instead of a re-simulation.
 */

import { MASK6, bin6, sealFromHash, uruuStep, uruuTrajectory } from "./uruu/step";

export const FUSION_HONESTY =
  "Warp oscillator and Caduceus lanes are deterministic math executed in this tab. The URUU lane folds a real JSON-RPC chain head; URUU-1 itself is not live, so the demo endpoint stands in.";

const M64 = (1n << 64n) - 1n;
const mask = (x: bigint) => x & M64;

/* ───────────────────────── warp oscillator ───────────────────────── */

export type WarpSample = { t: number; sphinx: number; anubis: number; braid: number };

export type WarpState = {
  /** Detune ratio applied to the Anubis serpent. 1 = perfectly twinned. */
  warp: number;
  baseHz: number;
  /** Mean phase difference in radians, wrapped to (-π, π]. */
  phaseDelta: number;
  /** 0..1 — vector strength of the phase difference over the window. */
  phaseLock: number;
  /** 0..1 — normalized braid energy (how much the staff carries). */
  braidEnergy: number;
  /** 0..1 — fused coherence: phase lock weighted by braid energy. */
  coherence: number;
  samples: WarpSample[];
};

const TAU = Math.PI * 2;

function wrapPi(a: number): number {
  const t = (((a + Math.PI) % TAU) + TAU) % TAU;
  return t - Math.PI;
}

export function warpOscillator(opts: {
  baseHz?: number;
  warp?: number;
  tSeconds?: number;
  samples?: number;
  spanSeconds?: number;
}): WarpState {
  const baseHz = opts.baseHz ?? 7.83; // Schumann fundamental
  const warp = opts.warp ?? 1.0;
  const t0 = opts.tSeconds ?? 0;
  const n = Math.max(16, opts.samples ?? 160);
  const span = opts.spanSeconds ?? 0.6;

  const samples: WarpSample[] = [];
  let re = 0;
  let im = 0;
  let energy = 0;

  for (let i = 0; i < n; i++) {
    const t = t0 + (i / (n - 1)) * span;
    const pS = TAU * baseHz * t;
    const pA = TAU * baseHz * warp * t + Math.PI / 3;
    const sphinx = Math.sin(pS);
    const anubis = Math.sin(pA);
    // Caduceus braid: multiplicative entwine plus antisymmetric tension.
    const braid = sphinx * anubis + 0.5 * (sphinx - anubis);
    samples.push({ t, sphinx, anubis, braid });

    const d = wrapPi(pA - pS);
    re += Math.cos(d);
    im += Math.sin(d);
    energy += Math.abs(braid);
  }

  const phaseLock = Math.min(1, Math.sqrt(re * re + im * im) / n);
  const phaseDelta = wrapPi(Math.atan2(im, re));
  const braidEnergy = Math.min(1, energy / n / 1.1);
  const coherence = Math.min(1, phaseLock * 0.65 + braidEnergy * 0.35);

  return { warp, baseHz, phaseDelta, phaseLock, braidEnergy, coherence, samples };
}

/* ───────────────────────── Caduceus ISA lane ───────────────────────── */

export type CaduceusOp =
  | "CAD.UNITY"
  | "CAD.SPHINX"
  | "CAD.BRAID"
  | "CAD.REFLECT"
  | "CAD.SKIN"
  | "CAD.EP"
  | "CAD.LATTICE"
  | "CAD.TAROT"
  | "CAD.SEAL"
  | "CAD.COMMIT"
  | "CAD.VERIFY"
  | "HALT";

export type LaneStep = {
  pc: number;
  op: CaduceusOp;
  fun: string;
  rd: string;
  value: bigint;
  hex: string;
  note: string;
};

export type LaneState = {
  steps: LaneStep[];
  /** 64-bit sealed digest of the lane. */
  seal: bigint;
  sealHex: string;
  /** CAD.VERIFY result bit. */
  verified: boolean;
  halted: boolean;
};

const FUN: Record<CaduceusOp, string> = {
  "CAD.UNITY": "10",
  "CAD.SPHINX": "0C",
  "CAD.BRAID": "01",
  "CAD.REFLECT": "02",
  "CAD.SKIN": "08",
  "CAD.EP": "09",
  "CAD.LATTICE": "0D",
  "CAD.TAROT": "05",
  "CAD.SEAL": "03",
  "CAD.COMMIT": "0E",
  "CAD.VERIFY": "0B",
  HALT: "0F",
};

const hex64 = (x: bigint) => `0x${mask(x).toString(16).padStart(16, "0")}`;

/** Execute the fusion micro-program with the given entropy seeds. */
export function caduceusLane(seed: bigint, block: bigint, warpQ: bigint): LaneState {
  const steps: LaneStep[] = [];
  const push = (op: CaduceusOp, rd: string, value: bigint, note: string) =>
    steps.push({ pc: steps.length, op, fun: FUN[op], rd, value: mask(value), hex: hex64(value), note });

  // r1 = unity anchor f(x) = cos(0)
  const r1 = 1n;
  push("CAD.UNITY", "r1", r1, "anchor x=1 · axiom 1/8");

  // r2 = SphinxHash fold(seed, block)
  const r2 = mask(mask(seed * 0xc2b2ae3d27d4eb4fn) ^ mask(block + 0x165667b19e3779f9n));
  push("CAD.SPHINX", "r2", r2, "SphinxHash fold(seed, head)");

  // r3 = braid Sphinx with rotated Anubis word
  const rot = mask(((r2 & 0xffffffffn) << 32n) | (r2 >> 32n));
  const r3 = mask(r2 ^ rot ^ warpQ);
  push("CAD.BRAID", "r3", r3, "twin-serpent braid ⊕ warp quantum");

  // r4 = quantum reflect (phase inversion)
  const r4 = mask(~r3);
  push("CAD.REFLECT", "r4", r4, "phase inversion + Chern flip");

  // r5 = skin localization (non-Hermitian edge profile)
  const r5 = mask((r4 >> 7n) ^ mask(r4 << 3n));
  push("CAD.SKIN", "r5", r5, "edge localization metric");

  // r6 = exceptional-point drive (γ, κ)
  const r6 = mask(r5 ^ r3);
  push("CAD.EP", "r6", r6, "drive toward EP (γ, κ)");

  // r7 = lattice hop
  const r7 = mask(r6 + r2);
  push("CAD.LATTICE", "r7", r7, "NH lattice hop step");

  // r8 = seeded tarot draw
  const r8 = mask(mask(r7 * 0x9e3779b97f4a7c15n) ^ r7);
  push("CAD.TAROT", "r8", r8, "seeded Major draw");

  // r9 = seal digest
  const r9 = mask(r8 + r1 + r6);
  push("CAD.SEAL", "r9", r9, "seal digest of lane");

  // r10 = homomorphic commit
  const r10 = mask(r9 ^ 0x0ae7_4e10_0000_0001n);
  push("CAD.COMMIT", "r10", r10, "homomorphic commitment");

  const verified = mask(r10 ^ 0x0ae7_4e10_0000_0001n) === r9;
  push("CAD.VERIFY", "r11", verified ? 1n : 0n, verified ? "commitment verified" : "commitment mismatch");
  push("HALT", "—", r10, "enter C1");

  return { steps, seal: r10, sealHex: hex64(r10), verified, halted: true };
}

/* ───────────────────────── URUU EVM L1 lane ───────────────────────── */

export type UruuLaneState = {
  height: number;
  blockHash: string;
  /** 6-bit seal from precompile 0x101 analogue. */
  seal: number;
  sealBits: string;
  /** 47-round trajectory of the step primitive. */
  trajectory: number[];
  /** 0..1 — orbit spread; low = collapsed lane, high = well-mixed. */
  spread: number;
  /** Proposer slot from the rotation wheel. */
  proposerSlot: number;
};

export function uruuLane(height: number, blockHash: string, slots = 47): UruuLaneState {
  const seal = sealFromHash(blockHash || "0x00");
  const trajectory = uruuTrajectory(uruuStep(seal, height & MASK6));
  const seen = new Set(trajectory);
  const spread = Math.min(1, seen.size / 64);
  return {
    height,
    blockHash,
    seal,
    sealBits: bin6(seal),
    trajectory,
    spread,
    proposerSlot: ((height % slots) + slots) % slots,
  };
}

/* ───────────────────────── fusion ───────────────────────── */

export type FusionSnapshot = {
  at: string;
  warpState: WarpState;
  lane: LaneState;
  uruu: UruuLaneState;
  /** 0..1 fused reasoning gain handed to the oracle. */
  fusionIndex: number;
  regime: "collapsed" | "coupled" | "resonant" | "warped";
  verdict: string;
};

export function composeFusion(opts: {
  warp?: number;
  baseHz?: number;
  tSeconds?: number;
  height?: number;
  blockHash?: string;
  at?: string;
}): FusionSnapshot {
  const warpState = warpOscillator({
    warp: opts.warp,
    baseHz: opts.baseHz,
    tSeconds: opts.tSeconds ?? 0,
  });
  const height = Math.max(0, Math.floor(opts.height ?? 0));
  const blockHash = opts.blockHash ?? "0x00";
  const uruu = uruuLane(height, blockHash);

  const warpQ = BigInt(Math.round(warpState.coherence * 1e9)) ^ BigInt(uruu.seal);
  const seed = BigInt(uruu.seal + 1) * 0x9e3779b97f4a7c15n;
  const lane = caduceusLane(mask(seed), BigInt(height), mask(warpQ));

  const fusionIndex = Math.min(
    1,
    warpState.coherence * 0.5 + uruu.spread * 0.3 + (lane.verified ? 0.2 : 0),
  );
  const regime: FusionSnapshot["regime"] =
    Math.abs(warpState.warp - 1) > 0.25
      ? "warped"
      : fusionIndex >= 0.72
        ? "resonant"
        : fusionIndex >= 0.45
          ? "coupled"
          : "collapsed";

  const verdict =
    regime === "resonant"
      ? "Twin staff phase-locked. Oracle reasoning runs at full braid gain."
      : regime === "coupled"
        ? "Serpents coupled but not locked. Oracle reasoning is steady, not apex."
        : regime === "warped"
          ? "Anubis detuned past the coupling window. Readings drift — treat them as displaced in time."
          : "Lane collapsed. Oracle reasoning falls back to plain reflection.";

  return { at: opts.at ?? new Date().toISOString(), warpState, lane, uruu, fusionIndex, regime, verdict };
}

/** Compact one-line context injected into the oracle's reasoning. */
export function fusionContext(s: FusionSnapshot): string {
  return [
    `fusion(${s.regime})`,
    `index=${s.fusionIndex.toFixed(3)}`,
    `warp=${s.warpState.warp.toFixed(3)}`,
    `phase_lock=${s.warpState.phaseLock.toFixed(3)}`,
    `braid=${s.warpState.braidEnergy.toFixed(3)}`,
    `isa_seal=${s.lane.sealHex}`,
    `verify=${s.lane.verified ? 1 : 0}`,
    `uruu_head=${s.uruu.height}`,
    `uruu_seal=${s.uruu.sealBits}`,
    `slot=${s.uruu.proposerSlot}`,
  ].join(" · ");
}

export function summarizeFusion(s: FusionSnapshot): string {
  return [
    `Aethernet fusion · ${s.regime.toUpperCase()} · index ${s.fusionIndex.toFixed(3)}.`,
    `Warp oscillator: base ${s.warpState.baseHz.toFixed(2)} Hz, warp ${s.warpState.warp.toFixed(3)}, phase lock ${s.warpState.phaseLock.toFixed(3)}, braid energy ${s.warpState.braidEnergy.toFixed(3)}.`,
    `Caduceus ISA lane: ${s.lane.steps.length} ops, seal ${s.lane.sealHex}, CAD.VERIFY ${s.lane.verified ? "1" : "0"}.`,
    `URUU EVM L1 lane: head ${s.uruu.height}, seal ${s.uruu.sealBits} (0x101 analogue), orbit spread ${s.uruu.spread.toFixed(2)}, proposer slot ${s.uruu.proposerSlot}/47.`,
    s.verdict,
    FUSION_HONESTY,
  ].join(" ");
}

/* ───────────────────────── live snapshot bus ───────────────────────── */

let latest: FusionSnapshot | null = null;

/** Publish the page's live snapshot so the chat agent reasons over real lane state. */
export function publishFusion(s: FusionSnapshot): void {
  latest = s;
}

export function latestFusion(): FusionSnapshot | null {
  return latest;
}
