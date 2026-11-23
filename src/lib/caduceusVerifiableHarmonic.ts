/**
 * Caduceus Verifiable Harmonic Adapter v1.
 *
 * Composes the repository's existing Caduceus reflection, Sphinx/Anubis
 * lexicons, I Ching dataset, and Riemann-zero table. It does not replace
 * those engines and does not claim physical quantum computation or RH proof.
 *
 * Kernel grammar: -1, 0, +1 are scalar trits; 3 is a macro token which
 * expands to the ordered vector [-1, 0, +1]. It is never numeric 3.
 */
import { sha256 } from "@noble/hashes/sha2.js";
import { reflect, RIEMANN_ZEROS_128 } from "./quantumCaduceus";
import { lookupAnubis, lookupSphinx } from "./caduceusLexicon";
import { HEXAGRAMS_MAP } from "./iChingEngine";

export const CADUCEUS_ADAPTER_SCHEMA = "aetherion.caduceus.harmonic.v1" as const;
export const TERNARY_KERNEL_GRAMMAR = [-1, 0, 1, 3] as const;
export const KERNEL_MACRO_3 = [-1, 0, 1] as const;

export type KernelSymbol = -1 | 0 | 1 | 3;

const Q = 1_000_000;
// Fixed 8th-root twiddle table, scaled by Q. DFT values are rounded integers.
const TWIDDLE_8: ReadonlyArray<readonly [number, number]> = [
  [Q, 0], [707107, -707107], [0, -Q], [-707107, -707107],
  [-Q, 0], [-707107, 707107], [0, Q], [707107, 707107],
];

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hashBytes(value: string): Uint8Array {
  return sha256(new TextEncoder().encode(value));
}

function canonical(value: unknown): string {
  const encoded = JSON.stringify(value, (_key, item) => {
    if (typeof item === "bigint") return item.toString();
    if (item && typeof item === "object" && !Array.isArray(item)) {
      return Object.fromEntries(Object.keys(item).sort().map((key) => [key, (item as Record<string, unknown>)[key]]));
    }
    if (typeof item === "number" && !Number.isSafeInteger(item)) {
      throw new TypeError("Canonical AVTA payload accepts integers only; quantize measurements first.");
    }
    return item;
  });
  if (encoded === undefined) throw new TypeError("Canonical serialization returned no JSON value.");
  return encoded;
}

export function expandTernaryKernel(symbols: readonly number[]): number[] {
  if (!Array.isArray(symbols) || symbols.length === 0 || symbols.length > 4096) {
    throw new TypeError("Kernel must contain 1..4096 symbols.");
  }
  const out: number[] = [];
  for (const symbol of symbols) {
    if (symbol === 3) out.push(-1, 0, 1);
    else if (symbol === -1 || symbol === 0 || symbol === 1) out.push(symbol);
    else throw new TypeError("Kernel symbols must be exactly -1, 0, 1, or macro 3.");
  }
  return out;
}

function phonemeBins(tokens: readonly string[]): number[] {
  const bins = Array(8).fill(0) as number[];
  for (const token of tokens) {
    const bytes = new TextEncoder().encode(token);
    let h = 2166136261;
    for (const b of bytes) h = Math.imul(h ^ b, 16777619) >>> 0;
    const bin = h & 7;
    const amplitude = Math.max(1, bytes.length);
    bins[bin] += amplitude;
  }
  return bins;
}

/**
 * Deterministic 8-point finite DFT over integer phoneme-bin amplitudes.
 * This is a fixed-point harmonic feature transform, not a physical QFT.
 */
export function phoneticHarmonicTransform(tokens: readonly string[], kernel: readonly number[] = [1]) {
  if (!kernel.length || kernel.some((v) => v !== -1 && v !== 0 && v !== 1)) {
    throw new TypeError("Harmonic kernel must be a non-empty expanded trit vector {-1,0,+1}.");
  }
  const input = phonemeBins(tokens);
  const modulatedInput = input.map((v, i) => v * kernel[i % kernel.length]);
  const spectrum = Array.from({ length: 8 }, (_, k) => {
    let real = 0;
    let imag = 0;
    for (let n = 0; n < 8; n++) {
      const [c, s] = TWIDDLE_8[(k * n) & 7];
      real += modulatedInput[n] * c;
      imag += modulatedInput[n] * s;
    }
    const re = Math.round(real / Q);
    const im = Math.round(imag / Q);
    const energy = (BigInt(real) * BigInt(real) + BigInt(imag) * BigInt(imag)) / BigInt(Q * Q);
    return {
      bin: k,
      real: re,
      imag: im,
      magnitudeSquared: Number(energy),
    };
  });
  return { transform: "fixed-point-dft8", scale: Q, input, kernel: [...kernel], modulatedInput, spectrum };
}

function deterministicHexagram(seed: string) {
  const bytes = hashBytes(seed);
  // Six deterministic line outcomes from 6/7/8/9, bottom to top.
  const cast = Array.from({ length: 6 }, (_, i) => 6 + (bytes[i] & 3));
  const primaryLines = cast.map((v) => (v === 6 || v === 8 ? "0" : "1")).join("");
  const transformedLines = cast.map((v) => (v === 6 || v === 7 ? "1" : "0")).join("");
  const primary = Object.values(HEXAGRAMS_MAP).find((h) => h.lines === primaryLines);
  const transformed = Object.values(HEXAGRAMS_MAP).find((h) => h.lines === transformedLines);
  if (!primary) throw new Error("I Ching primary hexagram lookup failed.");
  return {
    method: "sha256-seeded-coin-equivalent-v1",
    lineValues: cast,
    primary: { number: primary.number, name: primary.name, lines: primary.lines, glyph: primary.glyph },
    transformed: transformed
      ? { number: transformed.number, name: transformed.name, lines: transformed.lines, glyph: transformed.glyph }
      : null,
    changingLines: cast.flatMap((v, i) => (v === 6 || v === 9 ? [i + 1] : [])),
  };
}

export interface CaduceusHarmonicInput {
  text: string;
  kernel?: readonly KernelSymbol[];
  higherSeed?: string;
  lowerSeed?: string;
}

export function computeCaduceusHarmonic(input: CaduceusHarmonicInput) {
  if (!input || typeof input.text !== "string" || !input.text.trim()) {
    throw new TypeError("text must be a non-empty string.");
  }
  if (input.text.length > 4096) throw new TypeError("text exceeds 4096 characters.");

  const normalized = input.text.normalize("NFKC").trim().toLowerCase();
  const kernel = expandTernaryKernel(input.kernel ?? [-1, 0, 1, 3]);
  const sphinx = lookupSphinx(normalized);
  const anubis = lookupAnubis(normalized);
  const reflection = reflect(
    normalized,
    input.higherSeed ?? "InG0DweTrust",
    input.lowerSeed ?? "0xbf58476d1ce4e5b9",
  );
  const phonemes = [...sphinx.phonemes, ...anubis.phonemes];
  const harmonic = phoneticHarmonicTransform(phonemes, kernel);
  const kernelSeed = kernel.join(",");
  const seed = `${normalized}|kernel:${kernelSeed}|${reflection.axis.toString()}`;
  const iching = deterministicHexagram(seed);
  const zeroIndex = Number(reflection.axis % BigInt(RIEMANN_ZEROS_128.length));
  const zeroMicro = Math.round(RIEMANN_ZEROS_128[zeroIndex] * 1_000_000);

  const result = {
    schema: CADUCEUS_ADAPTER_SCHEMA,
    engine: {
      id: "quantumCaduceus.reflect",
      source: "src/lib/quantumCaduceus.ts",
      higherSeed: input.higherSeed ?? "InG0DweTrust",
      lowerSeed: input.lowerSeed ?? "0xbf58476d1ce4e5b9",
    },
    input: { normalizedText: normalized, kernelSymbols: input.kernel ?? [-1, 0, 1, 3], expandedKernel: kernel },
    pillars: {
      sphinx: { phonemes: sphinx.phonemes, synonyms: sphinx.synonyms },
      anubis: { phonemes: anubis.phonemes, antonyms: anubis.antonyms },
    },
    reflection: {
      axisHex: reflection.axis.toString(16),
      higherState: reflection.higher.aetherion.state,
      lowerState: reflection.lower.aetherion.state,
      higherHexagram: reflection.higher.aetherion.hexagram.number,
      lowerHexagram: reflection.lower.aetherion.hexagram.number,
      harmonyMicro: Math.round(reflection.combinedHarmony * 1_000_000),
      vibrationMicro: Math.round(reflection.vibration * 1_000_000),
    },
    riemannReference: {
      dataset: "RIEMANN_ZEROS_128",
      index: zeroIndex,
      ordinateMicro: zeroMicro,
      note: "Reference lookup only; not an RH proof or spectral verification.",
    },
    iching,
    phoneticHarmonic: harmonic,
    kernel: {
      grammar: TERNARY_KERNEL_GRAMMAR,
      macro3: KERNEL_MACRO_3,
      expandedLength: kernel.length,
      checksum: hex(sha256(new TextEncoder().encode(kernel.join(",")))),
    },
    interpretationStatus: "symbolic-hypothesis-only",
    verificationBoundary: "Deterministic computation is reproducible; symbolic meaning is not established as objective fact.",
  };
  const canonicalResult = canonical(result);
  return {
    ...result,
    resultSha256: hex(sha256(new TextEncoder().encode(canonicalResult))),
  };
}
