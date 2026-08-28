// Aetherion poetics — pure, browser-safe port of GenesisPoetics + glyph logic
// from the AETHERION v7.0 monolith. Given any string (e.g. an oracle reply),
// derives a deterministic σ-mod-36 nonce, T/D family, 6-step hexameter orbit,
// classical foot pattern, and a compact glyph. No network, no LLM.

const TROCHAIC = new Set([1,3,5,7,9,11,13,15,17,19,21,23,25,27,29,31,33,35]);
const SYMBOLS = "☉☽♃♄♅♆♇⚛✦✧✩✪✫✬✭✮";
const PHONEMES = "cjqxAIQYd";

async function sha256(input: string): Promise<Uint8Array> {
  const buf = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return new Uint8Array(digest);
}

export type Family = "T" | "D";

export interface Poetics {
  nonce: number;       // uint32 derived from hash
  sigma: number;       // nonce % 36
  family: Family;      // T (trochaic) | D (dactylic)
  orbit: number[];     // 6-step hexameter orbit (each +6 mod 36)
  feet: string[];      // classical foot glyphs, one per orbit step
  glyph: string;       // 3-char sigil: symbol + phoneme + family
}

export async function derivePoetics(text: string): Promise<Poetics> {
  const h = await sha256(text);
  const nonce = (h[0] << 24 | h[1] << 16 | h[2] << 8 | h[3]) >>> 0;
  const sigma = nonce % 36;
  const family: Family = TROCHAIC.has(sigma) ? "T" : "D";

  const orbit: number[] = [];
  let cur = sigma;
  for (let i = 0; i < 6; i++) { orbit.push(cur); cur = (cur + 6) % 36; }

  const feet = orbit.map((s) => (TROCHAIC.has(s) ? "–⏓" : "–⏑⏑"));
  const glyph = SYMBOLS[h[4] % SYMBOLS.length] + PHONEMES[h[5] % PHONEMES.length] + family;

  return { nonce, sigma, family, orbit, feet, glyph };
}
