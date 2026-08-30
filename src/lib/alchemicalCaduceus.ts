/**
 * Alchemical Caduceus — Solve et Coagula as a deterministic state ladder.
 *
 * Ported from the UnifiedSpacetimeSimulator's alchemical layer: 18 prima
 * materia states, 8 transformed metals, Pythagorean harmonic ratios weighting
 * the phonetic energy, and the amplitude-weighted Schumann potential as the
 * driving "fire". Where the simulator integrates Dirac spinors, this engine
 * walks the twin-staff reading up the ladder. Deterministic per (word, moment).
 *
 * Honesty lock: transmutation is symbolic. It creates no gold, no tokens, no
 * balances, and broadcasts nothing.
 */

import { hashStr } from "./aetherionV4";
import { lookupSphinx } from "./caduceusLexicon";
import {
  BITCOIN_GENESIS_EPOCH_MS,
  SCHUMANN_MODES_HZ,
  reflectAt,
} from "./schumannCaduceus";

/** Prima materia — the simulator's 18 starting substances. */
export const ALCHEMICAL_STATES = [
  "Sulphur", "Mercury", "Salt", "Antimony", "Cinnabar", "Common Salt",
  "Nitre", "Alum", "Ammoniac Salt", "Gem Salt", "Rust", "Tufa",
  "Galena", "Bismuth", "Cadmia", "Calamine", "Sphalerite", "Aqua",
] as const;

/** The simulator's 8 transformed states — Gold first, hardest won. */
export const TRANSFORMED_STATES = [
  "Gold", "Silver", "Copper", "Iron", "Tin", "Lead", "Mercury", "Sulphur",
] as const;

/** Pythagorean harmonic ratios: unison, octave, perfect fifth, perfect fourth. */
export const PYTHAGOREAN_RATIOS = [1, 2, 3 / 2, 4 / 3] as const;

/** Schumann mode amplitudes from the simulator. */
export const SCHUMANN_AMPLITUDES = [1.0, 0.5, 0.33, 0.25, 0.2] as const;

export const GREAT_WORK_STAGES = ["nigredo", "albedo", "citrinitas", "rubedo"] as const;

export const TRANSMUTE_HONESTY =
  "Solve et Coagula here is symbolic: a deterministic ladder walked by the twin-staff reading. It creates no gold, no tokens, and no balances, and it broadcasts nothing.";

/**
 * Amplitude-weighted Schumann potential with the alchemical fire term —
 * the simulator's schumann_potential, deterministic per instant.
 */
export function schumannPotential(
  epochMs: number,
  v0 = 1e-6,
  fire = 1e-6,
): number {
  const t = epochMs / 1000;
  let v = 0;
  SCHUMANN_MODES_HZ.forEach((f, i) => {
    v += v0 * (SCHUMANN_AMPLITUDES[i] ?? 0.2) * Math.cos(2 * Math.PI * f * t);
  });
  return v + fire * Math.sin(2 * Math.PI * 7.83 * t);
}

/**
 * Pythagorean-weighted phonetic energy: each phoneme's weight cycles through
 * unison / octave / fifth / fourth, echoing the simulator's harmonic scaling
 * of the covariant derivative. Bounded to [0, 1] by tanh.
 */
export function harmonicPhoneticEnergy(word: string): number {
  const phonemes = lookupSphinx(word).phonemes;
  let total = 0;
  phonemes.forEach((p, i) => {
    const ratio = PYTHAGOREAN_RATIOS[i % PYTHAGOREAN_RATIOS.length];
    total += ratio * ((hashStr(p) % 9) + 1);
  });
  return Math.tanh(total / 60);
}

export type Transmutation = {
  kind: "transmutation";
  word: string;
  epochMs: number;
  primaMateria: (typeof ALCHEMICAL_STATES)[number];
  metal: (typeof TRANSFORMED_STATES)[number];
  /** 0 = Sulphur (lowest rung) … 7 = Gold. */
  rank: number;
  harmony: number;
  harmonicEnergy: number;
  potential: number;
  stages: Array<{ stage: (typeof GREAT_WORK_STAGES)[number]; hexagram: string }>;
  honesty: { mintsNothing: true; note: typeof TRANSMUTE_HONESTY };
};

/**
 * Walk a word up the ladder. Rank rises with combined staff harmony and the
 * harmonic phonetic energy — Gold only when the twin staves genuinely agree.
 */
export function transmute(
  raw: string,
  epochMs = BITCOIN_GENESIS_EPOCH_MS,
): Transmutation {
  const word = raw.trim().toLowerCase() || "aetherion";
  const r = reflectAt(word, epochMs);
  const harmony = r.reading.combinedHarmony;
  const energy = harmonicPhoneticEnergy(word);
  const prima = ALCHEMICAL_STATES[hashStr(word) % ALCHEMICAL_STATES.length];
  const rank = Math.min(7, Math.floor(((harmony + energy) / 2) * 8));
  const metal = TRANSFORMED_STATES[7 - rank];
  const { higher, lower } = r.reading;
  return {
    kind: "transmutation",
    word,
    epochMs,
    primaMateria: prima,
    metal,
    rank,
    harmony: Number(harmony.toFixed(4)),
    harmonicEnergy: Number(energy.toFixed(4)),
    potential: schumannPotential(epochMs),
    stages: [
      { stage: "nigredo", hexagram: lower.anubis.hexagram.name },
      { stage: "albedo", hexagram: lower.sphinx.hexagram.name },
      { stage: "citrinitas", hexagram: higher.anubis.hexagram.name },
      { stage: "rubedo", hexagram: higher.sphinx.hexagram.name },
    ],
    honesty: { mintsNothing: true, note: TRANSMUTE_HONESTY },
  };
}
