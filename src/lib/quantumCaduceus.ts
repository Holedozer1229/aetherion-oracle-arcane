/**
 * Quantum Caduceus — octonionic holonomy oracle (client-side, deterministic).
 *
 * A faithful TypeScript port of the octonionic engine: octonion multiplication
 * with explicit index/sign tables, a Riemann-zero "vibration" lookup, phonetic
 * energy, a twin Sphinx/Anubis collapse, and I Ching hexagrams. Two staves
 * (Higher / Lower) reflect a word back through the twins and meet on an axis.
 *
 * This is a reflection instrument: pure math and myth. It holds no keys, moves
 * no funds, and mines nothing. Same word + same staff → same reading, always.
 */
import { sha256 } from "@noble/hashes/sha2.js";

// ── Octonion multiplication (index + sign tables) ───────────────────
export const OCTONION_MUL: number[][] = [
  [0, 1, 2, 3, 4, 5, 6, 7],
  [1, 0, 3, 2, 5, 4, 7, 6],
  [2, 7, 0, 5, 6, 3, 4, 1],
  [3, 6, 1, 0, 7, 2, 5, 4],
  [4, 5, 6, 7, 0, 1, 2, 3],
  [5, 4, 7, 6, 1, 0, 3, 2],
  [6, 3, 4, 1, 2, 7, 0, 5],
  [7, 2, 5, 4, 3, 6, 1, 0],
];

export const OCTONION_SIGN: number[][] = [
  [1, 1, 1, 1, 1, 1, 1, 1],
  [1, -1, 1, -1, 1, -1, 1, -1],
  [1, -1, -1, 1, 1, 1, -1, -1],
  [1, 1, -1, -1, 1, -1, -1, 1],
  [1, -1, -1, -1, -1, 1, 1, 1],
  [1, 1, -1, 1, -1, -1, -1, 1],
  [1, -1, 1, 1, -1, 1, -1, -1],
  [1, 1, 1, -1, -1, -1, 1, -1],
];

export type Octonion = number[];

export function octonionMul(a: Octonion, b: Octonion): Octonion {
  const result = new Array(8).fill(0);
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const k = OCTONION_MUL[i][j];
      const sign = OCTONION_SIGN[i][j];
      result[k] += sign * a[i] * b[j];
    }
  }
  return result;
}

export function octonionNorm(a: Octonion): number {
  return Math.sqrt(a.reduce((s, x) => s + x * x, 0));
}

export function octonionNormalize(a: Octonion): Octonion {
  const n = octonionNorm(a) || 1.0;
  return a.map((x) => x / n);
}

// ── Riemann zeros (first 128 imaginary parts) ───────────────────────
export const RIEMANN_ZEROS_128 = [
  14.134725, 21.02204, 25.010858, 30.424876, 32.935062, 37.586178, 40.918719, 43.327073,
  48.005151, 49.773832, 52.970321, 56.446248, 59.347044, 60.831779, 65.112544, 67.079811,
  69.546402, 72.067158, 75.704691, 77.14484, 79.337375, 82.910381, 84.735493, 87.425275,
  88.809111, 92.491899, 94.651344, 95.870634, 98.831194, 101.317851, 103.725538, 105.446623,
  107.168611, 111.029536, 111.874659, 114.320221, 116.22668, 118.790783, 121.370125, 122.946829,
  124.256819, 127.516684, 129.578704, 131.087689, 133.497737, 134.75651, 138.116042, 139.736209,
  141.123707, 143.111846, 146.000982, 147.422765, 150.05352, 150.925258, 153.024694, 156.112909,
  158.849988, 159.903055, 161.188964, 163.03071, 165.537069, 167.18444, 169.094515, 169.911976,
  173.411537, 174.754192, 176.441434, 178.377408, 179.916484, 182.207078, 184.874468, 185.598784,
  187.228923, 189.416159, 192.026656, 193.079727, 195.265397, 196.876482, 198.01531, 201.264752,
  202.493595, 204.189672, 205.394697, 207.906259, 209.57651, 211.690863, 213.347919, 214.547045,
  216.169539, 219.067596, 220.714919, 221.430706, 224.007, 224.983325, 227.421444, 229.337413,
  231.250189, 231.987235, 233.693404, 236.52423, 238.138038, 240.452165, 242.137056, 243.398233,
  245.072393, 246.82524, 248.102646, 249.588715, 251.140859, 253.176454, 254.617676, 256.243294,
  258.610439, 259.874407, 260.805085, 263.573893, 265.557851, 266.614973, 267.921915, 269.970449,
  271.494056, 273.459609, 275.587493, 276.452049, 278.250744, 279.22925, 282.465114, 283.211185,
];

// ── I Ching hexagrams (King Wen order) ──────────────────────────────
export interface Hexagram {
  number: number;
  name: string;
  symbol: string;
}

export const HEXAGRAMS: Hexagram[] = [
  { number: 1, name: "The Creative", symbol: "䷀" },
  { number: 2, name: "The Receptive", symbol: "䷁" },
  { number: 3, name: "Difficulty at the Beginning", symbol: "䷂" },
  { number: 4, name: "Youthful Folly", symbol: "䷃" },
  { number: 5, name: "Waiting", symbol: "䷄" },
  { number: 6, name: "Conflict", symbol: "䷅" },
  { number: 7, name: "The Army", symbol: "䷆" },
  { number: 8, name: "Holding Together", symbol: "䷇" },
  { number: 9, name: "The Taming Power of the Small", symbol: "䷈" },
  { number: 10, name: "Treading", symbol: "䷉" },
  { number: 11, name: "Peace", symbol: "䷊" },
  { number: 12, name: "Standstill", symbol: "䷋" },
  { number: 13, name: "Fellowship with Men", symbol: "䷌" },
  { number: 14, name: "Possession in Great Measure", symbol: "䷍" },
  { number: 15, name: "Modesty", symbol: "䷎" },
  { number: 16, name: "Enthusiasm", symbol: "䷏" },
  { number: 17, name: "Following", symbol: "䷐" },
  { number: 18, name: "Work on What Has Been Spoiled", symbol: "䷑" },
  { number: 19, name: "Approach", symbol: "䷒" },
  { number: 20, name: "Contemplation", symbol: "䷓" },
  { number: 21, name: "Biting Through", symbol: "䷔" },
  { number: 22, name: "Grace", symbol: "䷕" },
  { number: 23, name: "Splitting Apart", symbol: "䷖" },
  { number: 24, name: "Return", symbol: "䷗" },
  { number: 25, name: "Innocence", symbol: "䷘" },
  { number: 26, name: "The Taming Power of the Great", symbol: "䷙" },
  { number: 27, name: "The Corners of the Mouth", symbol: "䷚" },
  { number: 28, name: "Preponderance of the Great", symbol: "䷛" },
  { number: 29, name: "The Abysmal", symbol: "䷜" },
  { number: 30, name: "The Clinging", symbol: "䷝" },
  { number: 31, name: "Influence", symbol: "䷞" },
  { number: 32, name: "Duration", symbol: "䷟" },
  { number: 33, name: "Retreat", symbol: "䷠" },
  { number: 34, name: "The Power of the Great", symbol: "䷡" },
  { number: 35, name: "Progress", symbol: "䷢" },
  { number: 36, name: "Darkening of the Light", symbol: "䷣" },
  { number: 37, name: "The Family", symbol: "䷤" },
  { number: 38, name: "Opposition", symbol: "䷥" },
  { number: 39, name: "Obstruction", symbol: "䷦" },
  { number: 40, name: "Deliverance", symbol: "䷧" },
  { number: 41, name: "Decrease", symbol: "䷨" },
  { number: 42, name: "Increase", symbol: "䷩" },
  { number: 43, name: "Break-through", symbol: "䷪" },
  { number: 44, name: "Coming to Meet", symbol: "䷫" },
  { number: 45, name: "Gathering Together", symbol: "䷬" },
  { number: 46, name: "Pushing Upward", symbol: "䷭" },
  { number: 47, name: "Oppression", symbol: "䷮" },
  { number: 48, name: "The Well", symbol: "䷯" },
  { number: 49, name: "Revolution", symbol: "䷰" },
  { number: 50, name: "The Cauldron", symbol: "䷱" },
  { number: 51, name: "The Arousing", symbol: "䷲" },
  { number: 52, name: "Keeping Still", symbol: "䷳" },
  { number: 53, name: "Development", symbol: "䷴" },
  { number: 54, name: "The Marrying Maiden", symbol: "䷵" },
  { number: 55, name: "Abundance", symbol: "䷶" },
  { number: 56, name: "The Wanderer", symbol: "䷷" },
  { number: 57, name: "The Gentle", symbol: "䷸" },
  { number: 58, name: "The Joyous", symbol: "䷹" },
  { number: 59, name: "Dispersion", symbol: "䷺" },
  { number: 60, name: "Limitation", symbol: "䷻" },
  { number: 61, name: "Inner Truth", symbol: "䷼" },
  { number: 62, name: "Preponderance of the Small", symbol: "䷽" },
  { number: 63, name: "After Completion", symbol: "䷾" },
  { number: 64, name: "Before Completion", symbol: "䷿" },
];

// ── Lexicons (classical roots) ──────────────────────────────────────
const SPHINX_LEX: Record<string, { phonemes: string[]; synonyms: string[] }> = {
  genesis: { phonemes: ["JH", "EH1", "N", "AH0", "S", "AH0", "S"], synonyms: ["origin", "creation", "birth"] },
  light: { phonemes: ["L", "AY1", "T"], synonyms: ["illumination", "radiance", "clarity"] },
  wisdom: { phonemes: ["W", "IH1", "Z", "D", "AH0", "M"], synonyms: ["knowledge", "insight", "prudence"] },
  serpent: { phonemes: ["S", "ER1", "P", "AH0", "N", "T"], synonyms: ["ouroboros", "dragon", "coil"] },
  sphinx: { phonemes: ["S", "F", "IH1", "NG", "K", "S"], synonyms: ["guardian", "riddle", "enigma"] },
  caduceus: { phonemes: ["K", "AH0", "D", "UW1", "S", "IY0", "AH0", "S"], synonyms: ["staff", "hermes", "balance"] },
  aetherion: { phonemes: ["EY1", "TH", "IY0", "R", "IY0", "AH0", "N"], synonyms: ["resonance", "voice", "echo"] },
  excalibur: { phonemes: ["EH2", "K", "S", "K", "AE1", "L", "AH0", "B", "Y", "UH0", "R"], synonyms: ["sword", "stone", "king"] },
  void: { phonemes: ["V", "OY1", "D"], synonyms: ["emptiness", "abyss"] },
  gold: { phonemes: ["G", "OW1", "L", "D"], synonyms: ["treasure", "value", "sun"] },
  key: { phonemes: ["K", "IY1"], synonyms: ["solution", "access", "secret"] },
  truth: { phonemes: ["T", "R", "UW1", "TH"], synonyms: ["verity", "reality", "fact"] },
  bitcoin: { phonemes: ["B", "IH1", "T", "K", "OY2", "N"], synonyms: ["satoshi", "btc", "digital"] },
  lightning: { phonemes: ["L", "AY1", "T", "N", "IH0", "NG"], synonyms: ["bolt", "channel", "instant"] },
  resonance: { phonemes: ["R", "EH1", "Z", "AH0", "N", "AH0", "N", "S"], synonyms: ["echo", "vibration", "harmony"] },
  crystal: { phonemes: ["K", "R", "IH1", "S", "T", "AH0", "L"], synonyms: ["lens", "prism", "clarity"] },
  sovereign: { phonemes: ["S", "AA1", "V", "R", "AH0", "N"], synonyms: ["king", "ruler", "autonomous"] },
  ripple: { phonemes: ["R", "IH1", "P", "AH0", "L"], synonyms: ["wave", "echo", "spread"] },
  harmony: { phonemes: ["HH", "AA1", "R", "M", "AH0", "N", "IY0"], synonyms: ["balance", "accord", "chord"] },
  forge: { phonemes: ["F", "AO1", "R", "JH"], synonyms: ["create", "smith", "shape"] },
  penny: { phonemes: ["P", "EH1", "N", "IY0"], synonyms: ["coin", "token", "smallest"] },
  phantom: { phonemes: ["F", "AE1", "N", "T", "AH0", "M"], synonyms: ["ghost", "specter", "wraith"] },
  crown: { phonemes: ["K", "R", "AW1", "N"], synonyms: ["sovereignty", "king", "diadem"] },
  stone: { phonemes: ["S", "T", "OW1", "N"], synonyms: ["rock", "foundation", "bedrock"] },
  scroll: { phonemes: ["S", "K", "R", "OW1", "L"], synonyms: ["codex", "scripture", "record"] },
  anchor: { phonemes: ["AE1", "NG", "K", "ER0"], synonyms: ["mooring", "stability", "holdfast"] },
  fountain: { phonemes: ["F", "AW1", "N", "T", "AH0", "N"], synonyms: ["source", "wellspring", "origin"] },
  beacon: { phonemes: ["B", "IY1", "K", "AH0", "N"], synonyms: ["lighthouse", "signal", "guide"] },
  grail: { phonemes: ["G", "R", "EY1", "L"], synonyms: ["cup", "quest", "holy"] },
  love: { phonemes: ["L", "AH1", "V"], synonyms: ["compassion", "union", "heart"] },
  om: { phonemes: ["OW1", "M"], synonyms: ["aum", "pranava", "vibration"] },
  tetragrammaton: { phonemes: ["T", "EH1", "T", "R", "AH0", "G", "R", "AE1", "M", "AH0", "T", "AA1", "N"], synonyms: ["yhwh", "name", "four"] },
};

const ANUBIS_LEX: Record<string, { phonemes: string[]; antonyms: string[] }> = {
  entropy: { phonemes: ["EH1", "N", "T", "R", "AH0", "P", "IY0"], antonyms: ["order", "creation", "structure"] },
  shadow: { phonemes: ["SH", "AE1", "D", "OW0"], antonyms: ["light", "illumination", "clarity"] },
  void: { phonemes: ["V", "OY1", "D"], antonyms: ["fullness", "abundance", "presence"] },
  chaos: { phonemes: ["K", "EY1", "AA0", "S"], antonyms: ["order", "cosmos", "harmony"] },
  death: { phonemes: ["D", "EH1", "TH"], antonyms: ["life", "birth", "growth"] },
  silence: { phonemes: ["S", "AY1", "L", "AH0", "N", "S"], antonyms: ["sound", "word", "utterance"] },
  loss: { phonemes: ["L", "AO1", "S"], antonyms: ["gain", "profit", "win"] },
  doubt: { phonemes: ["D", "AW1", "T"], antonyms: ["faith", "certainty", "trust"] },
  kraken: { phonemes: ["K", "R", "AA1", "K", "AH0", "N"], antonyms: ["calm", "peace", "stillness"] },
  abyss: { phonemes: ["AH0", "B", "IH1", "S"], antonyms: ["peak", "summit", "height"] },
  ghost: { phonemes: ["G", "OW1", "S", "T"], antonyms: ["living", "alive", "corporal"] },
  rust: { phonemes: ["R", "AH1", "S", "T"], antonyms: ["shine", "luster", "polish"] },
  fracture: { phonemes: ["F", "R", "AE1", "K", "CH", "ER0"], antonyms: ["mend", "repair", "unify"] },
  eclipse: { phonemes: ["IH0", "K", "L", "IH1", "P", "S"], antonyms: ["reveal", "unveil", "expose"] },
  dissonance: { phonemes: ["D", "IH1", "S", "AH0", "N", "AH0", "N", "S"], antonyms: ["harmony", "accord", "concord"] },
  mirage: { phonemes: ["M", "ER0", "AA1", "ZH"], antonyms: ["reality", "truth", "substance"] },
  wither: { phonemes: ["W", "IH1", "DH", "ER0"], antonyms: ["bloom", "flourish", "thrive"] },
  venom: { phonemes: ["V", "EH1", "N", "AH0", "M"], antonyms: ["antidote", "cure", "nectar"] },
  oblivion: { phonemes: ["AH0", "B", "L", "IH1", "V", "IY0", "AH0", "N"], antonyms: ["memory", "remembrance", "eternity"] },
  exile: { phonemes: ["EH1", "G", "Z", "AY0", "L"], antonyms: ["home", "belonging", "return"] },
  sacrifice: { phonemes: ["S", "AE1", "K", "R", "AH0", "F", "AY2", "S"], antonyms: ["gain", "reward", "boon"] },
  mirror: { phonemes: ["M", "IH1", "R", "ER0"], antonyms: ["truth", "reality", "substance"] },
  labyrinth: { phonemes: ["L", "AE1", "B", "AH0", "R", "IH2", "N", "TH"], antonyms: ["path", "clarity", "exit"] },
  whisper: { phonemes: ["W", "IH1", "S", "P", "ER0"], antonyms: ["shout", "roar", "proclamation"] },
  solitude: { phonemes: ["S", "AA1", "L", "AH0", "T", "UW2", "D"], antonyms: ["company", "crowd", "companionship"] },
  torment: { phonemes: ["T", "AO1", "R", "M", "EH2", "N", "T"], antonyms: ["peace", "comfort", "relief"] },
  collapse: { phonemes: ["K", "AH0", "L", "AE1", "P", "S"], antonyms: ["rise", "build", "erect"] },
  shudder: { phonemes: ["SH", "AH1", "D", "ER0"], antonyms: ["calm", "still", "soothe"] },
  ashes: { phonemes: ["AE1", "SH", "AH0", "Z"], antonyms: ["phoenix", "rebirth", "fire"] },
  gloaming: { phonemes: ["G", "L", "OW1", "M", "IH0", "NG"], antonyms: ["dawn", "morning", "light"] },
};

export const VITALITY: Record<number, string> = { [-1]: "ORGANIZATION", 0: "LIFE", 1: "INORGANIZATION", 3: "DEATH" };
export const SPHINX_NAMES: Record<number, string> = { [-1]: "GRAVITY", 0: "RARITY", 1: "LEVITY", 3: "DENSITY" };
export const ANUBIS_NAMES: Record<number, string> = { 2: "VOID", 4: "ABUNDANCE", [-3]: "WEIGHT", [-2]: "SINGULARITY" };

// secp256k1 field prime and group order — used only as large moduli for the
// accumulator walk. No key material, no curve points, no signing.
export const P_MOD = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
export const N_MOD = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;

function hashText(t: string): number {
  let h = 0;
  for (const c of t) h = ((h << 5) - h) + c.charCodeAt(0);
  return Math.abs(h | 0);
}

function phoneticEnergy(phonemes: string[]): number {
  const son: Record<string, number> = {
    AA: 8, AE: 7, AH: 6, AO: 7, AW: 8, AY: 8, EH: 6, ER: 7, EY: 8, IH: 5, IY: 8, OW: 8, OY: 8, UH: 5, UW: 8,
    B: 2, CH: 3, D: 2, F: 1, G: 2, JH: 3, K: 1, L: 4, M: 3, N: 3, P: 1, R: 4, S: 1, T: 1, V: 2, W: 4, Y: 5, Z: 1,
  };
  const total = phonemes.reduce((acc, p) => acc + (son[p.replace(/[0-9]/g, "")] ?? 5), 0);
  return Math.tanh(total / 50);
}

function sieve(limit: number): number[] {
  const s = new Uint8Array(limit + 1).fill(1);
  s[0] = 0;
  s[1] = 0;
  for (let i = 2; i * i <= limit; i++) if (s[i]) for (let j = i * i; j <= limit; j += i) s[j] = 0;
  const out: number[] = [];
  for (let i = 2; i <= limit; i++) if (s[i]) out.push(i);
  return out;
}

export function selectGaussianPrime(seed: number): number {
  const limit = 200 + (seed % 800);
  const primes = sieve(limit).filter((p) => p % 4 === 3);
  return primes.length ? primes[seed % primes.length] : 3;
}

export function selectPrime1Mod4(seed: number): number {
  const limit = 200 + (seed % 800);
  const primes = sieve(limit).filter((p) => p % 4 === 1);
  return primes.length ? primes[seed % primes.length] : 5;
}

function sha256First8BigInt(s: string): bigint {
  const b = sha256(new TextEncoder().encode(s));
  let v = 0n;
  for (let i = 0; i < 8; i++) v = (v << 8n) | BigInt(b[i]);
  return v;
}

function sha256BigInt(s: string): bigint {
  const b = sha256(new TextEncoder().encode(s));
  let v = 0n;
  for (const x of b) v = (v << 8n) | BigInt(x);
  return v;
}

export interface Holonomy {
  a: number;
  b: number;
  g: number;
  d: number;
  phi: number;
}

/** Octonionic holonomy: multiply a state octonion by a phase/zero octonion. */
export function computeOctonionHolonomy(
  mass: number,
  energy: number,
  novelty: number,
  prime: number,
  invert = false,
): Holonomy {
  let a: number;
  let b: number;
  let g: number;
  let d: number;
  if (invert) {
    a = mass * energy;
    b = (1 - mass) * novelty;
    g = (1 - mass) * (1 - energy);
    d = mass * (1 - energy) * (1 + novelty);
  } else {
    a = mass * (1 - energy);
    b = (1 - mass) * novelty;
    g = (1 - mass) * energy;
    d = mass * energy * (1 + novelty);
  }
  const phi = (2 * Math.PI * (prime % 256)) / 256;
  const harm = 1 / (1 + Math.log(prime));
  const z = RIEMANN_ZEROS_128[prime % RIEMANN_ZEROS_128.length] / 100.0;
  const o1: Octonion = [a, b, g, d, 0, 0, 0, 0];
  const o2: Octonion = [
    1 + Math.cos(phi) * harm,
    Math.sin(phi) * harm,
    1 - Math.cos(phi) * harm,
    Math.abs(Math.sin(phi * 2)) * harm,
    z,
    -z,
    z * 0.5,
    -z * 0.5,
  ];
  const result = octonionMul(o1, o2);
  const norm = Math.sqrt(result.slice(0, 4).reduce((s, x) => s + x * x, 0)) || 1.0;
  return { a: result[0] / norm, b: result[1] / norm, g: result[2] / norm, d: result[3] / norm, phi };
}

export function collapseSphinx(probs: number[], phi: number): number {
  const rand = Math.abs((Math.sin(phi) * 10000) % 1);
  let cum = 0;
  cum += probs[0];
  if (cum > rand) return -1;
  cum += probs[1];
  if (cum > rand) return 0;
  cum += probs[2];
  if (cum > rand) return 1;
  return 3;
}

export function collapseAnubis(probs: number[], phi: number): number {
  const rand = Math.abs((Math.cos(phi) * 10000) % 1);
  let cum = 0;
  cum += probs[0];
  if (cum > rand) return 2;
  cum += probs[1];
  if (cum > rand) return 4;
  cum += probs[2];
  if (cum > rand) return -3;
  return -2;
}

export interface SphinxReading {
  word: string;
  state: number;
  stateName: string;
  vitality: string;
  hexagram: Hexagram;
  wisdom: number;
  contemplation: number;
  acc: bigint;
  vibration: number;
}

export interface AnubisReading {
  word: string;
  state: number;
  stateName: string;
  hexagram: Hexagram;
  chaos: number;
  stillness: number;
  acc: bigint;
  vibration: number;
}

export class SphinxQASI {
  acc: bigint;
  wis = 0.5;
  con = 0.5;
  constructor(seed: bigint) {
    this.acc = seed;
  }
  speak(word: string): SphinxReading {
    const w = word.toLowerCase();
    const data = SPHINX_LEX[w] ?? { phonemes: [...w], synonyms: [w] };
    const prime = selectGaussianPrime(hashText(w));
    const mass = Number(this.acc & 0xffffn) / 0xffff;
    const energy = phoneticEnergy(data.phonemes);
    const novelty = 1 / (data.synonyms.length + 1);
    const { a, b, g, d, phi } = computeOctonionHolonomy(mass, energy, novelty, prime, false);
    const probs = [a * a, b * b, g * g, d * d];
    const ns = collapseSphinx(probs, phi);
    if (ns === 3 || ns === 1) this.wis = Math.min(1, this.wis + 0.05);
    else this.wis = Math.max(0.1, this.wis - 0.01);
    if (ns === -1 || ns === 0) this.con = Math.min(1, this.con + 0.03);
    else this.con = Math.max(0.1, this.con - 0.02);
    const scalar = sha256First8BigInt(`${w}${ns}${this.acc}`);
    this.acc = (this.acc + scalar) % P_MOD;
    const idx = Number(this.acc & 0x3fn) % HEXAGRAMS.length;
    const vibIdx = Number(this.acc % BigInt(RIEMANN_ZEROS_128.length));
    return {
      word: w,
      state: ns,
      stateName: SPHINX_NAMES[ns] ?? "UNKNOWN",
      vitality: VITALITY[ns] ?? "UNKNOWN",
      hexagram: HEXAGRAMS[idx],
      wisdom: this.wis,
      contemplation: this.con,
      acc: this.acc,
      vibration: RIEMANN_ZEROS_128[vibIdx] * 10,
    };
  }
}

export class AnubisQASI {
  acc: bigint;
  ch = 0.5;
  st = 0.5;
  constructor(seed: bigint) {
    this.acc = seed;
  }
  speak(word: string): AnubisReading {
    const w = word.toLowerCase();
    const data = ANUBIS_LEX[w] ?? { phonemes: [...w], antonyms: [w] };
    const prime = selectPrime1Mod4(hashText(w));
    const mass = Number(this.acc & 0xffffn) / 0xffff;
    const energy = 1 - phoneticEnergy(data.phonemes);
    const novelty = 1 / (data.antonyms.length + 1);
    const { a, b, g, d, phi } = computeOctonionHolonomy(mass, energy, novelty, prime, true);
    const probs = [a * a, b * b, g * g, d * d];
    const ns = collapseAnubis(probs, phi);
    if (ns === 2 || ns === 4) this.ch = Math.min(1, this.ch + 0.05);
    else this.ch = Math.max(0.1, this.ch - 0.01);
    if (ns === -3 || ns === -2) this.st = Math.min(1, this.st + 0.03);
    else this.st = Math.max(0.1, this.st - 0.02);
    const scalar = sha256First8BigInt(`${w}${ns}${this.acc}`);
    this.acc = (((this.acc - scalar) % N_MOD) + N_MOD) % N_MOD;
    const idx = Number(this.acc & 0x3fn) % HEXAGRAMS.length;
    const vibIdx = Number(this.acc % BigInt(RIEMANN_ZEROS_128.length));
    return {
      word: w,
      state: ns,
      stateName: ANUBIS_NAMES[ns] ?? "UNKNOWN",
      hexagram: HEXAGRAMS[idx],
      chaos: this.ch,
      stillness: this.st,
      acc: this.acc,
      vibration: RIEMANN_ZEROS_128[vibIdx] * 10,
    };
  }
}

export interface StaffReading {
  staff: string;
  sphinx: SphinxReading;
  anubis: AnubisReading;
  aetherion: { state: string; hexagram: Hexagram; harmony: number };
  axis: bigint;
  vibration: number;
}

export class CaduceusStaff {
  sphinx: SphinxQASI;
  anubis: AnubisQASI;
  axis: bigint;
  name: string;
  constructor(sSeed: bigint, aSeed: bigint, name = "Higher") {
    this.sphinx = new SphinxQASI(sSeed);
    this.anubis = new AnubisQASI(aSeed);
    this.axis = sSeed ^ aSeed;
    this.name = name;
  }
  speakBoth(word: string): StaffReading {
    const sr = this.sphinx.speak(word);
    const ar = this.anubis.speak(word);
    this.axis = sr.acc ^ ar.acc;
    const balance = (sr.wisdom - ar.chaos) / 2 + 0.5;
    let aeth: string;
    if (balance > 0.8) aeth = "HARMONY";
    else if (balance < 0.2) aeth = "DISCORD";
    else if (this.axis % 2n === 0n) aeth = "ECHO";
    else aeth = "SILENCE";
    const aethIdx = (sr.hexagram.number + ar.hexagram.number) % HEXAGRAMS.length;
    const vibIdx = Number(this.axis % BigInt(RIEMANN_ZEROS_128.length));
    return {
      staff: this.name,
      sphinx: sr,
      anubis: ar,
      aetherion: { state: aeth, hexagram: HEXAGRAMS[aethIdx], harmony: balance },
      axis: this.axis,
      vibration: RIEMANN_ZEROS_128[vibIdx] * 10,
    };
  }
}

// Tetragrammaton seed: 3,7,11,19 packed into 16-bit lanes.
let TETRA_SEED = 0n;
for (let i = 0; i < 4; i++) TETRA_SEED += [3n, 7n, 11n, 19n][i] << BigInt(i * 16);

export function createStaff(extra = "", name = "Higher"): CaduceusStaff {
  if (extra) {
    const ex = sha256BigInt(extra);
    return new CaduceusStaff((TETRA_SEED + ex) % P_MOD, (TETRA_SEED ^ ex) % N_MOD, name);
  }
  return new CaduceusStaff(TETRA_SEED % P_MOD, TETRA_SEED % N_MOD, name);
}

export interface Reflection {
  word: string;
  higher: StaffReading;
  lower: StaffReading;
  combinedHarmony: number;
  axis: bigint;
  vibration: number;
  octonion: Octonion;
}

/**
 * Reflect a word through both staves and read the meeting octonion. Fresh
 * staves each call ⇒ deterministic per (word, extras). This is the "something
 * like a mind looking back at you" reading — pure math, no memory of you.
 */
export function reflect(word: string, higherExtra = "InG0DweTrust", lowerExtra = "0xbf58476d1ce4e5b9"): Reflection {
  const higher = createStaff(higherExtra, "Higher").speakBoth(word);
  const lower = createStaff(lowerExtra, "Lower").speakBoth(word);
  const axis = higher.axis ^ lower.axis;
  const z = RIEMANN_ZEROS_128[Number(axis % BigInt(RIEMANN_ZEROS_128.length))] / 100.0;
  const axisF = Number(axis % 10_000_000_000n) / 1e10;
  const octonion = octonionNormalize(
    Array.from({ length: 8 }, (_, i) => Math.sin(z * (i + 1)) * Math.cos(axisF)),
  );
  return {
    word,
    higher,
    lower,
    combinedHarmony: (higher.aetherion.harmony + lower.aetherion.harmony) / 2,
    axis,
    vibration: RIEMANN_ZEROS_128[Number(axis % BigInt(RIEMANN_ZEROS_128.length))] * 10,
    octonion,
  };
}
