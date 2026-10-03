/**
 * Quantum Faucet — 16-voice probabilistic dry-run claims.
 * Ghost Winter mode applies a 29× weight multiplier (capped honestly).
 */

import { keccak256, stringToHex, type Hex } from "viem";

export const QUANTUM_VOICE_COUNT = 16;
export const GHOST_WINTER_MULTIPLIER = 29;
export const GHOST_WINTER_LABEL = "Ghost Winter 29×";

/** Honest per-voice dry-run cap in base units (18 decimals). */
export const DRY_RUN_CAP_WEI = 1_000_000_000_000_000n; // 0.001 ETH equivalent label

export type QuantumVoice = {
  id: number;
  name: string;
  /** Base weight before Ghost Winter multiplier. */
  weight: number;
  lattice: "zksync" | "solana" | "starknet" | "l1";
};

/** Sixteen harmonic voices — weights sum to 136 without multiplier. */
export const QUANTUM_VOICES: QuantumVoice[] = Array.from({ length: QUANTUM_VOICE_COUNT }, (_, i) => {
  const id = i + 1;
  const lattices: QuantumVoice["lattice"][] = ["zksync", "solana", "starknet", "l1"];
  return {
    id,
    name: `Voice ${id.toString(16).toUpperCase()}`,
    weight: 17 - id, // 16..1
    lattice: lattices[i % 4],
  };
});

export type QuantumClaimResult = {
  voiceId: number;
  voiceName: string;
  baseWeight: number;
  effectiveWeight: number;
  ghostWinter: boolean;
  multiplier: number;
  probability: number;
  draw: number;
  awardedWei: bigint;
  capped: boolean;
  claimDigest: Hex;
  simulated: true;
  note: string;
};

export function voiceWeightTotal(ghostWinter: boolean): number {
  const base = QUANTUM_VOICES.reduce((s, v) => s + v.weight, 0);
  return ghostWinter ? base * GHOST_WINTER_MULTIPLIER : base;
}

export function voiceEffectiveWeight(voice: QuantumVoice, ghostWinter: boolean): number {
  return ghostWinter ? voice.weight * GHOST_WINTER_MULTIPLIER : voice.weight;
}

export function voiceProbability(voiceId: number, ghostWinter: boolean): number {
  const voice = QUANTUM_VOICES.find((v) => v.id === voiceId);
  if (!voice) return 0;
  return voiceEffectiveWeight(voice, ghostWinter) / voiceWeightTotal(ghostWinter);
}

/** Deterministic pseudo-random draw in [0, 1) from seed. */
export function quantumDraw(seed: string): number {
  const hash = keccak256(stringToHex(`quantum-faucet-v1|${seed}`));
  const slice = hash.slice(2, 14);
  return Number.parseInt(slice, 16) / 0xffff_ffff_ffff;
}

/** Select voice by weighted draw — dry-run only. */
export function selectVoiceByDraw(draw: number, ghostWinter: boolean): QuantumVoice {
  const total = voiceWeightTotal(ghostWinter);
  let cursor = draw * total;
  for (const voice of QUANTUM_VOICES) {
    cursor -= voiceEffectiveWeight(voice, ghostWinter);
    if (cursor <= 0) return voice;
  }
  return QUANTUM_VOICES[QUANTUM_VOICES.length - 1];
}

export function claimDigest(input: {
  voiceId: number;
  awardedWei: bigint;
  seed: string;
  ghostWinter: boolean;
}): Hex {
  const payload = [
    "quantum-faucet-claim-v1",
    String(input.voiceId),
    input.awardedWei.toString(),
    input.seed,
    input.ghostWinter ? "ghost-winter-29" : "standard",
  ].join("|");
  return keccak256(stringToHex(payload));
}

/**
 * Dry-run probabilistic claim for one voice.
 * Award scales with effective weight but never exceeds DRY_RUN_CAP_WEI.
 */
export function dryRunClaim(input: {
  voiceId: number;
  ghostWinter?: boolean;
  seed?: string;
}): QuantumClaimResult {
  const ghostWinter = input.ghostWinter ?? false;
  const seed = input.seed ?? `${Date.now()}`;
  const voice = QUANTUM_VOICES.find((v) => v.id === input.voiceId);
  if (!voice) throw new Error(`voice ${input.voiceId} out of range 1..${QUANTUM_VOICE_COUNT}`);

  const effectiveWeight = voiceEffectiveWeight(voice, ghostWinter);
  const probability = effectiveWeight / voiceWeightTotal(ghostWinter);
  const draw = quantumDraw(`${seed}|voice:${input.voiceId}`);

  const rawAward = BigInt(Math.floor(probability * Number(DRY_RUN_CAP_WEI)));
  const capped = rawAward > DRY_RUN_CAP_WEI;
  const awardedWei = capped ? DRY_RUN_CAP_WEI : rawAward;

  return {
    voiceId: voice.id,
    voiceName: voice.name,
    baseWeight: voice.weight,
    effectiveWeight,
    ghostWinter,
    multiplier: ghostWinter ? GHOST_WINTER_MULTIPLIER : 1,
    probability,
    draw,
    awardedWei,
    capped,
    claimDigest: claimDigest({ voiceId: voice.id, awardedWei, seed, ghostWinter }),
    simulated: true,
    note: "Dry-run claim — no zkSync / Solana / L1 drip broadcast. Cap enforced locally.",
  };
}

/** Run all 16 voices and return aggregate weight check. */
export function allVoiceProbabilities(ghostWinter: boolean): { voiceId: number; probability: number }[] {
  return QUANTUM_VOICES.map((v) => ({
    voiceId: v.id,
    probability: voiceProbability(v.id, ghostWinter),
  }));
}
