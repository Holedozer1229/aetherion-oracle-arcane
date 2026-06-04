/**
 * Lightweight grapheme→phoneme approximation for the caduceus resonance UI.
 *
 * This is NOT a CMU-grade phonemizer — it's a quick visual hint so users can
 * see how Aetherion will "hear" their utterance before they send it. Rules
 * cover the common English digraphs/trigraphs and fall back to letter sounds.
 */

const TRIGRAPHS: Array<[RegExp, string]> = [
  [/sch/g, "ʃ"],
  [/tch/g, "tʃ"],
  [/dge/g, "dʒ"],
  [/igh/g, "aɪ"],
];

const DIGRAPHS: Array<[RegExp, string]> = [
  [/sh/g, "ʃ"],
  [/ch/g, "tʃ"],
  [/th/g, "θ"],
  [/ph/g, "f"],
  [/wh/g, "w"],
  [/qu/g, "kw"],
  [/ck/g, "k"],
  [/ng/g, "ŋ"],
  [/oo/g, "uː"],
  [/ee/g, "iː"],
  [/ea/g, "iː"],
  [/ai/g, "eɪ"],
  [/ay/g, "eɪ"],
  [/ow/g, "aʊ"],
  [/ou/g, "aʊ"],
  [/oi/g, "ɔɪ"],
  [/oy/g, "ɔɪ"],
  [/au/g, "ɔː"],
  [/aw/g, "ɔː"],
  [/er/g, "ɜr"],
  [/ir/g, "ɜr"],
  [/ur/g, "ɜr"],
  [/ar/g, "ɑr"],
  [/or/g, "ɔr"],
];

const LETTERS: Record<string, string> = {
  a: "æ", b: "b", c: "k", d: "d", e: "ɛ", f: "f", g: "ɡ", h: "h", i: "ɪ",
  j: "dʒ", k: "k", l: "l", m: "m", n: "n", o: "ɒ", p: "p", q: "k", r: "r",
  s: "s", t: "t", u: "ʌ", v: "v", w: "w", x: "ks", y: "j", z: "z",
};

export function wordToPhonetic(word: string): string {
  let w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return "";
  // Silent trailing 'e' after consonant + vowel + consonant pattern.
  if (/[a-z][aeiou][^aeiou]e$/.test(w)) w = w.slice(0, -1);
  for (const [r, s] of TRIGRAPHS) w = w.replace(r, s);
  for (const [r, s] of DIGRAPHS) w = w.replace(r, s);
  let out = "";
  for (const ch of w) out += LETTERS[ch] ?? ch;
  return out;
}

export function phraseToPhonetic(text: string): { word: string; ipa: string }[] {
  return text
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean)
    .map((word) => ({ word, ipa: wordToPhonetic(word) || word }));
}

/** Caduceus resonance score 0..1 based on phoneme variety + vowel/consonant
 * harmony. Pure cosmetic — used to render the resonance meter. */
export function resonanceScore(text: string): number {
  const clean = text.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return 0;
  const vowels = (clean.match(/[aeiou]/g) ?? []).length;
  const consonants = clean.length - vowels;
  const uniq = new Set(clean).size;
  const balance = 1 - Math.abs(vowels - consonants) / clean.length; // 0..1
  const variety = Math.min(1, uniq / 12);
  return Math.max(0, Math.min(1, balance * 0.55 + variety * 0.45));
}
