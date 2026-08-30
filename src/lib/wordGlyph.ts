/**
 * Word glyph — the canonical portrait of a word.
 *
 * Every reflection already computes a unit octonion: eight coordinates, one
 * geometric signature per word. This renders that signature as deterministic
 * SVG geometry. Same word → same glyph, on every machine, forever. Glyphs are
 * discovered, not designed: no AI draws them, the algebra does.
 */

import { reflect } from "./quantumCaduceus";
import { lookupSphinx } from "./caduceusLexicon";

export const GLYPH_PATH = "/glyph";

export type GlyphPoint = { x: number; y: number };

export type WordGlyph = {
  kind: "word-glyph";
  word: string;
  /** Eight octonion vertices, radially mapped. */
  points: GlyphPoint[];
  hue: number;
  hue2: number;
  state: string;
  hexagram: string;
  hexagramSymbol: string;
  /** Six lines of the hexagram, bottom-up: true = solid yang, false = broken yin. */
  hexagramLines: boolean[];
  harmony: number;
  phonemes: string[];
  sealShort: string;
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function buildWordGlyph(raw: string): WordGlyph {
  const word = (raw.trim().toLowerCase().slice(0, 32) || "aetherion").replace(/\s+/g, " ");
  const r = reflect(word);
  const rotation = (Number(r.axis % 360n) * Math.PI) / 180;
  const points = r.octonion.map((v, i) => {
    const angle = rotation + (i * Math.PI) / 4;
    const radius = 55 + 38 * clamp(v, -1, 1);
    return {
      x: Number((Math.cos(angle) * radius).toFixed(2)),
      y: Number((Math.sin(angle) * radius).toFixed(2)),
    };
  });
  const hex = r.higher.aetherion.hexagram;
  const bits = hex.number - 1;
  const hexagramLines = Array.from({ length: 6 }, (_, i) => ((bits >> i) & 1) === 1);
  return {
    kind: "word-glyph",
    word,
    points,
    hue: Number(r.axis % 360n),
    hue2: Math.round(r.vibration) % 360,
    state: r.higher.aetherion.state,
    hexagram: hex.name,
    hexagramSymbol: hex.symbol,
    hexagramLines,
    harmony: Number(r.combinedHarmony.toFixed(4)),
    phonemes: lookupSphinx(word.split(" ")[0] ?? word).phonemes,
    sealShort: r.axis.toString(16).padStart(12, "0").slice(0, 12),
  };
}

/** Closed SVG path through the eight octonion vertices. */
export function glyphPathD(points: GlyphPoint[]): string {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  return `M ${first.x} ${first.y} ` + rest.map((p) => `L ${p.x} ${p.y}`).join(" ") + " Z";
}
