/**
 * Unheard Potential — the composed apex Caduceus reading.
 *
 * Folds phrase → lexicon ring walk → Schumann-seeded reflect → alchemy →
 * glyph → optional speculative window into one deterministic ritual.
 * Score is symbolic excitation (harmony × energy × |Schumann| × Kp factor),
 * not money, not L1 balance, not a BTC peg, and not a forecast.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { ANUBIS_THESAURUS, lookupAnubis, lookupSphinx } from "./caduceusLexicon";
import {
  harmonicPhoneticEnergy,
  schumannPotential,
  transmute,
  type Transmutation,
} from "./alchemicalCaduceus";
import {
  BITCOIN_GENESIS_EPOCH_MS,
  reflectAt,
  type TemporalReading,
} from "./schumannCaduceus";
import {
  octonionMul,
  octonionNormalize,
  reflect,
  type Octonion,
  type Reflection,
} from "./quantumCaduceus";
import { buildWordGlyph, type WordGlyph } from "./wordGlyph";
import { scoreSpeculativeWindow, type SpeculativeWindow } from "./speculativeFireWindow";

export const POTENTIAL_PATH = "/potential";

export const UNHEARD_POTENTIAL_HONESTY =
  "Unheard Potential is on-host Caduceus algebra made legible: a composed score of harmony, phonetic energy, Schumann potential, and an optional Kp excitation proxy. It is not money, not an L1 balance, not a BTC peg, and not a market forecast.";

export type PotentialInputs = {
  phrase: string;
  epochMs?: number;
  kp?: number | null;
  walkDepth?: number;
};

export type ResonanceStep = {
  word: string;
  harmony: number;
  role: "nucleus" | "synonym" | "antonym" | "phrase";
  octonion: Octonion;
};

export type UnheardPotential = {
  kind: "unheard-potential";
  phrase: string;
  nucleus: string;
  epochMs: number;
  reading: Reflection;
  temporal: TemporalReading;
  alchemy: Transmutation;
  glyph: WordGlyph;
  resonanceField: {
    steps: ResonanceStep[];
    meet: Octonion;
  };
  potential: {
    schumann: number;
    harmonicEnergy: number;
    harmony: number;
    kpFactor: number | null;
    score: number;
    apex: boolean;
  };
  speculative: SpeculativeWindow;
  honesty: {
    mintsNothing: true;
    notBtcPeg: true;
    note: typeof UNHEARD_POTENTIAL_HONESTY;
  };
  seal: string;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function tokenizePhrase(phrase: string): string[] {
  return phrase
    .toLowerCase()
    .replace(/[^a-z0-9\s:_-]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1)
    .slice(0, 8);
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

/** NOAA Kp is 0–9. Map into a mild excitation factor in [0.85, 1.15]. */
export function kpExcitationFactor(kp: number | null | undefined): number | null {
  if (kp == null || !Number.isFinite(kp)) return null;
  const n = Math.max(0, Math.min(9, kp));
  return Number((0.85 + (n / 9) * 0.3).toFixed(4));
}

/**
 * Walk Sphinx synonyms and Anubis antonyms from the nucleus — the "unheard"
 * path is the dark ring (direct antonyms + reverse thesaurus hits).
 */
export function walkResonanceRing(
  nucleus: string,
  depth = 3,
): ResonanceStep[] {
  const steps: ResonanceStep[] = [];
  const seen = new Set<string>();
  const push = (word: string, role: ResonanceStep["role"]) => {
    const w = word.toLowerCase().replace(/[^a-z0-9:_-]/g, "") || nucleus;
    if (seen.has(w)) return;
    seen.add(w);
    const r = reflect(w);
    steps.push({
      word: w,
      harmony: Number(r.combinedHarmony.toFixed(4)),
      role,
      octonion: r.octonion,
    });
  };

  const unheardAntonyms = (w: string): string[] => {
    const direct = lookupAnubis(w).antonyms.filter((a) => a.toLowerCase() !== w.toLowerCase());
    if (direct.length > 0) return direct.slice(0, 2);
    // Reverse lookup: dark words that list this light word as their antonym.
    const reverse: string[] = [];
    for (const [dark, entry] of Object.entries(ANUBIS_THESAURUS)) {
      if (entry.antonyms.some((a) => a.toLowerCase() === w.toLowerCase())) {
        reverse.push(dark);
        if (reverse.length >= 2) break;
      }
    }
    return reverse;
  };

  push(nucleus, "nucleus");
  let frontier = [nucleus];
  for (let d = 0; d < depth; d++) {
    const next: string[] = [];
    for (const w of frontier) {
      const syn = lookupSphinx(w).synonyms.slice(0, 2);
      const ant = unheardAntonyms(w);
      for (const s of syn) {
        push(s, "synonym");
        next.push(s);
      }
      for (const a of ant) {
        push(a, "antonym");
        next.push(a);
      }
    }
    frontier = next.slice(0, 4);
    if (frontier.length === 0) break;
  }
  return steps;
}

/** Left-fold successive octonions (non-associative — order is documented). */
export function foldResonanceMeet(steps: ResonanceStep[]): Octonion {
  if (steps.length === 0) return octonionNormalize([1, 0, 0, 0, 0, 0, 0, 0]);
  let acc = steps[0]!.octonion;
  for (let i = 1; i < steps.length; i++) {
    acc = octonionNormalize(octonionMul(acc, steps[i]!.octonion));
  }
  return acc;
}

/**
 * Symbolic excitation score in [0, 1].
 * score = tanh(α·H + β·E + γ·|V|·1e6 + δ·(kpFactor-1))
 */
export function computePotentialScore(args: {
  harmony: number;
  harmonicEnergy: number;
  schumann: number;
  kpFactor: number | null;
}): number {
  const { harmony, harmonicEnergy, schumann, kpFactor } = args;
  const raw =
    1.1 * harmony +
    0.9 * harmonicEnergy +
    0.35 * Math.abs(schumann) * 1e6 +
    0.4 * ((kpFactor ?? 1) - 1);
  return Number(Math.tanh(raw).toFixed(4));
}

export function composeUnheardPotential(input: PotentialInputs): UnheardPotential {
  const phrase = (input.phrase.trim() || "unheard potential").slice(0, 160);
  const tokens = tokenizePhrase(phrase);
  const nucleus = tokens[0] ?? "aetherion";
  const epochMs = input.epochMs ?? Date.now();
  const walkDepth = Math.max(1, Math.min(4, input.walkDepth ?? 3));

  const phraseSteps: ResonanceStep[] = tokens.slice(1).map((w) => {
    const r = reflect(w);
    return {
      word: w,
      harmony: Number(r.combinedHarmony.toFixed(4)),
      role: "phrase" as const,
      octonion: r.octonion,
    };
  });

  const ring = walkResonanceRing(nucleus, walkDepth);
  const steps = [...ring, ...phraseSteps];
  const meet = foldResonanceMeet(steps);

  const temporal = reflectAt(nucleus, epochMs);
  const reading = temporal.reading;
  const alchemy = transmute(nucleus, epochMs);
  const glyph = buildWordGlyph(nucleus);

  const schumann = schumannPotential(epochMs);
  const harmonicEnergy = harmonicPhoneticEnergy(nucleus);
  const harmony = Number(reading.combinedHarmony.toFixed(4));
  const kpFactor = kpExcitationFactor(input.kp);
  const score = computePotentialScore({
    harmony,
    harmonicEnergy,
    schumann,
    kpFactor,
  });
  const speculative = scoreSpeculativeWindow(epochMs);
  const apex =
    score >= 0.72 &&
    reading.higher.aetherion.state === "HARMONY" &&
    alchemy.rank >= 5;

  const sealPayload = JSON.stringify({
    kind: "unheard-potential",
    phrase,
    nucleus,
    epochMs,
    score,
    apex,
    axis: reading.axis.toString(),
    meet: meet.map((v) => Number(v.toFixed(8))),
    metal: alchemy.metal,
    glyph: glyph.sealShort,
  });
  const seal = toHex(sha256(new TextEncoder().encode(sealPayload)));

  return {
    kind: "unheard-potential",
    phrase,
    nucleus,
    epochMs,
    reading,
    temporal,
    alchemy,
    glyph,
    resonanceField: { steps, meet },
    potential: {
      schumann: Number(schumann.toFixed(10)),
      harmonicEnergy: Number(harmonicEnergy.toFixed(4)),
      harmony,
      kpFactor,
      score,
      apex,
    },
    speculative,
    honesty: {
      mintsNothing: true,
      notBtcPeg: true,
      note: UNHEARD_POTENTIAL_HONESTY,
    },
    seal,
  };
}

/** Genesis-anchored variant — same phrase at Bitcoin block-0 epoch. */
export function composeUnheardPotentialAtGenesis(
  phrase: string,
  kp?: number | null,
): UnheardPotential {
  return composeUnheardPotential({
    phrase,
    epochMs: BITCOIN_GENESIS_EPOCH_MS,
    kp,
  });
}

export function summarizePotential(u: UnheardPotential): string {
  const unheard = u.resonanceField.steps
    .filter((s) => s.role === "antonym")
    .map((s) => s.word)
    .slice(0, 4);
  const apexLine = u.potential.apex
    ? "APEX — twin staves in HARMONY, alchemy rank high, score above threshold."
    : "Near-miss or rising — keep walking the ring; apex is rare and honest.";
  return [
    `Unheard Potential · "${u.phrase}" · nucleus "${u.nucleus}"`,
    `Score ${u.potential.score} · harmony ${u.potential.harmony} · energy ${u.potential.harmonicEnergy} · Schumann ${u.potential.schumann}${
      u.potential.kpFactor != null ? ` · Kp×${u.potential.kpFactor}` : ""
    }`,
    `${apexLine}`,
    `Alchemy ${u.alchemy.primaMateria} → ${u.alchemy.metal} (rank ${u.alchemy.rank}/7) · ${u.reading.higher.aetherion.state} · ${u.reading.higher.aetherion.hexagram.name}`,
    `Glyph seal ${u.glyph.sealShort} · field ${u.resonanceField.steps.length} steps · unheard antonyms: ${unheard.join(", ") || "none in thesaurus"}`,
    `Speculative window ${u.speculative.inWindow ? "OPEN" : "closed"} · confidence ${u.speculative.confidence} · unsure`,
    `Seal ${u.seal.slice(0, 24)}…`,
    u.honesty.note,
  ].join("\n");
}

/** Re-export genesis constant for callers that want the displacement pair. */
export { BITCOIN_GENESIS_EPOCH_MS };
