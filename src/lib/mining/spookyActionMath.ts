/**
 * Spooky Action Mathematics — arctan(2) phase entanglement for nonce orchestration.
 *
 * Classical EPR-style correlation (hash channel, not quantum teleportation):
 *
 *   φ₀ = arctan(2)                    — irrational phase anchor (rad)
 *   EPR(blob, h, d, τ) = SHA256(...)  — correlates primary ↔ extra nonce domains
 *   ψ ∈ ℝ⁷                            — ancillary lift from POC across Fano vertices
 *   γ_Berry = Σₖ arg⟨ψₖ|ψₖ₊₁⟩         — discrete Berry phase along 7D loop
 *   Δτ = (τ · φ₀ · β) mod 2π          — longitudinal wormhole displacement
 *   θ = φ₀ + Δτ + γ_Berry + ε·φ₀      — entanglement angle (ε from EPR seed)
 *
 * Nonce stepping (orchestration only — RandomX validity unchanged):
 *   primary  ← primary  + ⌊(2³²/2¹²)·|cos θ⌋
 *   extra    ← (EPR ⊕ primary) + ⌊(2³²/2¹²)·|sin(θ + φ₀)⌋   (mod 2³²)
 *
 * Bell-style weights for lane priority:
 *   w₊ = cos²(θ/2),  w₋ = sin²(θ/2)   — partition trial budget across pair
 *
 * CHSH note: classical hash-correlation satisfies |S| ≤ 2; quantum bound 2√2
 * does not apply — we simulate correlation for nonce ordering, not violate locality.
 */

import { sha256 } from "@noble/hashes/sha2.js";

export const SPOOKY_ACTION_KIND = "scalarwaze-spooky-action-math";
export const SPOOKY_ACTION_VERSION = "1.0.0";

export const PHASE_ATAN2 = Math.atan(2);
export const DOMAIN_COUNT = 7;
export const MAX_NONCE = 2 ** 32;
export const CHSH_CLASSICAL_BOUND = 2;
export const CHSH_QUANTUM_BOUND = 2 * Math.SQRT2;

export const SPOOKY_ACTION_HONESTY =
  "Spooky action mathematics reorders nonce trials via arctan(2) phase entanglement " +
  "and Berry phase along a 7D Fano ancillary loop. Classical EPR hash correlation — " +
  "not quantum nonlocality, not a RandomX or PoW break.";

/** PG(2,2) Fano plane lines — seven domains. */
export const FANO_LINES: ReadonlyArray<readonly [number, number, number]> = [
  [0, 1, 3],
  [1, 2, 4],
  [2, 3, 5],
  [3, 4, 6],
  [4, 5, 0],
  [5, 6, 1],
  [6, 0, 2],
];

export const FANO_DOMAIN_LABELS = [
  "alpha",
  "beta",
  "gamma",
  "delta",
  "epsilon",
  "zeta",
  "eta",
] as const;

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** EPR channel digest — correlates primary and extra nonce across Fano domain d. */
export function eprPairHash(
  blobHex: string,
  height: number,
  domain: number,
  wormholeTick: number,
): string {
  const msg = `spooky-epr|blob=${blobHex.slice(0, 64)}|h=${height}|d=${domain}|τ=${wormholeTick}`;
  return toHex(sha256(utf8(msg)));
}

/** 7D ancillary coordinate ψ from POC scalar spread across Fano vertices. */
export function ancillaryLift(poc: number, domain: number): number[] {
  const base = Math.max(0, Math.min(1, poc));
  const coords: number[] = [];
  for (let v = 0; v < DOMAIN_COUNT; v++) {
    const angle = (PHASE_ATAN2 * (v + 1)) / DOMAIN_COUNT + base * Math.PI;
    coords.push(Math.abs(Math.sin(angle)));
  }
  const s = coords.reduce((a, b) => a + b, 0) || 1;
  return coords.map((c) => c / s);
}

/** Discrete Berry phase γ along successive ancillary lifts. */
export function berryPhaseIncrement(
  coords: number[],
  prevCoords: number[] | null,
): number {
  if (!prevCoords || prevCoords.length !== coords.length) {
    return PHASE_ATAN2 / DOMAIN_COUNT;
  }
  let gamma = 0;
  for (let i = 0; i < coords.length; i++) {
    const a = prevCoords[i]!;
    const b = coords[i]!;
    if (a > 1e-9 && b > 1e-9) {
      gamma += Math.atan2(b - a, a + b);
    }
  }
  return gamma;
}

/** Longitudinal scalar wormhole displacement Δτ (radians). */
export function longitudinalWormholePhase(tick: number, balance = 1): number {
  return (tick * PHASE_ATAN2 * balance) % (2 * Math.PI);
}

/** Entanglement angle θ = φ₀ + Δτ + γ + ε·φ₀. */
export function entanglementPhase(
  eprHex: string,
  wormholePhase: number,
  berryAccum: number,
): number {
  const seed = parseInt(eprHex.slice(0, 8), 16) / 16 ** 8;
  return PHASE_ATAN2 + wormholePhase + berryAccum + seed * PHASE_ATAN2;
}

/** Bell-style correlation weights: cos²(θ/2) vs sin²(θ/2). */
export function bellCorrelationWeights(theta: number): { plus: number; minus: number } {
  const half = theta / 2;
  const plus = Math.cos(half) ** 2;
  const minus = Math.sin(half) ** 2;
  const norm = plus + minus || 1;
  return { plus: plus / norm, minus: minus / norm };
}

/**
 * CHSH-style classical correlation estimate from four EPR measurement angles.
 * Returns S = E(a,b) - E(a,b') + E(a',b) + E(a',b') with |S| ≤ 2 classically.
 */
export function chshCorrelation(
  angles: [number, number, number, number],
  eprSeeds: [string, string, string, string],
): { S: number; classicalBound: number; withinClassical: boolean } {
  const correl = (theta: number, seedHex: string): number => {
    const bit = parseInt(seedHex.slice(0, 2), 16) % 2;
    const w = bellCorrelationWeights(theta);
    return bit === 0 ? w.plus - w.minus : w.minus - w.plus;
  };
  const S =
    correl(angles[0], eprSeeds[0]) -
    correl(angles[1], eprSeeds[1]) +
    correl(angles[2], eprSeeds[2]) +
    correl(angles[3], eprSeeds[3]);
  return {
    S,
    classicalBound: CHSH_CLASSICAL_BOUND,
    withinClassical: Math.abs(S) <= CHSH_CLASSICAL_BOUND + 1e-9,
  };
}

export type SpookyActionState = {
  primaryNonce: number;
  extraNonce: number;
  domain: number;
  wormholeTick: number;
  berryAccum: number;
  prevAncillary: number[] | null;
  pairsTested: number;
};

export function createSpookyActionState(seed?: number): SpookyActionState {
  const s = seed ?? Date.now() % MAX_NONCE;
  return {
    primaryNonce: s % MAX_NONCE,
    extraNonce: (s * 2654435761) % MAX_NONCE,
    domain: 0,
    wormholeTick: 0,
    berryAccum: 0,
    prevAncillary: null,
    pairsTested: 0,
  };
}

export type SpookyActionStep = {
  primary: number;
  extra: number;
  theta: number;
  eprHex: string;
  wormholePhase: number;
  berryStep: number;
  berryAccum: number;
  ancillary: number[];
  bellWeights: { plus: number; minus: number };
  domain: number;
  domainLabel: string;
  equations: {
    phaseAnchor: number;
    entanglement: string;
    primaryStep: number;
    extraStep: number;
  };
};

/** Advance one spooky-action step — returns entangled nonce pair + math trace. */
export function spookyActionStep(
  state: SpookyActionState,
  blobHex: string,
  height = 0,
  poc = 0,
  balance = 1,
): SpookyActionStep {
  const eprHex = eprPairHash(blobHex, height, state.domain, state.wormholeTick);
  const wormholePhase = longitudinalWormholePhase(state.wormholeTick, balance);
  const ancillary = ancillaryLift(poc, state.domain);
  const berryStep = berryPhaseIncrement(ancillary, state.prevAncillary);
  const berryAccum = (state.berryAccum + berryStep) % (2 * Math.PI);
  const theta = entanglementPhase(eprHex, wormholePhase, berryAccum);
  const bellWeights = bellCorrelationWeights(theta);
  const entangle = parseInt(eprHex.slice(8, 16), 16);

  const primaryStep = Math.max(1, Math.floor((MAX_NONCE / 2 ** 12) * Math.abs(Math.cos(theta))));
  const extraStep = Math.max(
    1,
    Math.floor((MAX_NONCE / 2 ** 12) * Math.abs(Math.sin(theta + PHASE_ATAN2))),
  );

  const primary = (state.primaryNonce + primaryStep) % MAX_NONCE;
  const extra = (entangle ^ primary + extraStep) % MAX_NONCE;

  state.primaryNonce = primary;
  state.extraNonce = extra;
  state.berryAccum = berryAccum;
  state.prevAncillary = ancillary;
  state.domain = (state.domain + 1) % DOMAIN_COUNT;
  state.wormholeTick += 1;
  state.pairsTested += 1;

  return {
    primary,
    extra,
    theta,
    eprHex,
    wormholePhase,
    berryStep,
    berryAccum,
    ancillary,
    bellWeights,
    domain: state.domain,
    domainLabel: FANO_DOMAIN_LABELS[state.domain],
    equations: {
      phaseAnchor: PHASE_ATAN2,
      entanglement: `θ = arctan(2) + Δτ + γ + ε·arctan(2) = ${theta.toFixed(6)} rad`,
      primaryStep,
      extraStep,
    },
  };
}

/** Nonces to try this step: primary first, then extra (deduped). */
export function spookyNoncesForStep(step: SpookyActionStep): number[] {
  if (step.primary === step.extra) return [step.primary];
  return [step.primary, step.extra];
}

export type SpookyActionMathStatus = {
  kind: typeof SPOOKY_ACTION_KIND;
  version: typeof SPOOKY_ACTION_VERSION;
  updatedAt: string;
  honesty: typeof SPOOKY_ACTION_HONESTY;
  phaseAtan2Rad: number;
  phaseAtan2Deg: number;
  chsh: { classicalBound: number; quantumBound: number };
  sampleStep: SpookyActionStep;
  chshSample: ReturnType<typeof chshCorrelation>;
  rails: string[];
};

export function buildSpookyActionMathStatus(
  blobHex = "00".repeat(80),
  height = 0,
  poc = 0.3,
): SpookyActionMathStatus {
  const state = createSpookyActionState(42);
  const step = spookyActionStep(state, blobHex, height, poc);
  const eprs = [0, 1, 2, 3].map((i) =>
    eprPairHash(blobHex, height, i, i),
  ) as [string, string, string, string];
  const angles = [PHASE_ATAN2, PHASE_ATAN2 / 2, PHASE_ATAN2 * 1.5, PHASE_ATAN2 / 4] as [
    number,
    number,
    number,
    number,
  ];
  const chshSample = chshCorrelation(angles, eprs);

  return {
    kind: SPOOKY_ACTION_KIND,
    version: SPOOKY_ACTION_VERSION,
    updatedAt: new Date().toISOString(),
    honesty: SPOOKY_ACTION_HONESTY,
    phaseAtan2Rad: PHASE_ATAN2,
    phaseAtan2Deg: (PHASE_ATAN2 * 180) / Math.PI,
    chsh: { classicalBound: CHSH_CLASSICAL_BOUND, quantumBound: CHSH_QUANTUM_BOUND },
    sampleStep: step,
    chshSample,
    rails: [
      "φ₀ = arctan(2) — phase anchor",
      "θ = φ₀ + Δτ_wormhole + γ_Berry + ε·φ₀",
      "extra_nonce = EPR ⊕ primary + sin(θ+φ₀) step",
      "Bell weights cos²(θ/2), sin²(θ/2) — trial budget split",
      `CHSH classical |S| ≤ ${CHSH_CLASSICAL_BOUND}`,
      SPOOKY_ACTION_HONESTY,
    ],
  };
}
