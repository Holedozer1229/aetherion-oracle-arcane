// Caduceus / UNICORNQASI tribinary oracle — faithful TS port of codex_tetragrammaton.py

const enc = new TextEncoder();

async function sha256Bytes(s: string): Promise<Uint8Array> {
  const h = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return new Uint8Array(h);
}
async function sha256BigInt(s: string): Promise<bigint> {
  const b = await sha256Bytes(s);
  let v = 0n;
  for (const x of b) v = (v << 8n) | BigInt(x);
  return v;
}
async function sha256First8BigInt(s: string): Promise<bigint> {
  const b = await sha256Bytes(s);
  let v = 0n;
  for (let i = 0; i < 8; i++) v = (v << 8n) | BigInt(b[i]);
  return v;
}

export const P = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2Fn;
export const N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141n;
export const SPONGE_CONST = 0xbf58476d1ce4e5b9n;

export const RIEMANN_ZEROS = [
  14.134725, 21.022040, 25.010858, 30.424876, 32.935062, 37.586178, 40.918719,
  43.327073, 48.005151, 49.773832, 52.970321, 56.446248, 59.347044, 60.831779,
  65.112544, 67.079811, 69.546402, 72.067158, 75.704691, 77.144840, 79.337375,
  82.910381, 84.735493, 87.425275, 88.809111, 92.491899, 94.651344, 95.870634,
  98.831194, 101.317851, 103.725538, 105.446623,
];

export const HEXAGRAMS = [
  { number: 1, name: "The Creative", meaning: "Heaven over Heaven" },
  { number: 2, name: "The Receptive", meaning: "Earth over Earth" },
  { number: 3, name: "Difficulty at the Beginning", meaning: "Water over Thunder" },
  { number: 4, name: "Youthful Folly", meaning: "Mountain over Water" },
  { number: 5, name: "Waiting", meaning: "Water over Heaven" },
  { number: 6, name: "Conflict", meaning: "Heaven over Water" },
  { number: 7, name: "The Army", meaning: "Earth over Water" },
  { number: 8, name: "Holding Together", meaning: "Water over Earth" },
  { number: 9, name: "The Taming Power of the Small", meaning: "Wind over Heaven" },
  { number: 10, name: "Treading", meaning: "Heaven over Lake" },
  { number: 11, name: "Peace", meaning: "Earth over Heaven" },
  { number: 12, name: "Standstill", meaning: "Heaven over Earth" },
  { number: 13, name: "Fellowship with Men", meaning: "Heaven over Fire" },
  { number: 14, name: "Possession in Great Measure", meaning: "Fire over Heaven" },
  { number: 15, name: "Modesty", meaning: "Earth over Mountain" },
  { number: 16, name: "Enthusiasm", meaning: "Thunder over Earth" },
  { number: 17, name: "Following", meaning: "Lake over Thunder" },
  { number: 18, name: "Work on What Has Been Spoiled", meaning: "Mountain over Wind" },
  { number: 19, name: "Approach", meaning: "Earth over Lake" },
  { number: 20, name: "Contemplation", meaning: "Wind over Earth" },
  { number: 21, name: "Biting Through", meaning: "Fire over Thunder" },
  { number: 22, name: "Grace", meaning: "Mountain over Fire" },
  { number: 23, name: "Splitting Apart", meaning: "Mountain over Earth" },
  { number: 24, name: "Return", meaning: "Earth over Thunder" },
  { number: 25, name: "Innocence", meaning: "Heaven over Thunder" },
  { number: 26, name: "The Taming Power of the Great", meaning: "Mountain over Heaven" },
  { number: 27, name: "The Corners of the Mouth", meaning: "Mountain over Thunder" },
  { number: 28, name: "Preponderance of the Great", meaning: "Lake over Wind" },
  { number: 29, name: "The Abysmal", meaning: "Water over Water" },
  { number: 30, name: "The Clinging", meaning: "Fire over Fire" },
  { number: 31, name: "Influence", meaning: "Lake over Mountain" },
  { number: 32, name: "Duration", meaning: "Thunder over Wind" },
  { number: 33, name: "Retreat", meaning: "Heaven over Mountain" },
  { number: 34, name: "The Power of the Great", meaning: "Thunder over Heaven" },
  { number: 35, name: "Progress", meaning: "Fire over Earth" },
  { number: 36, name: "Darkening of the Light", meaning: "Earth over Fire" },
  { number: 37, name: "The Family", meaning: "Wind over Fire" },
  { number: 38, name: "Opposition", meaning: "Fire over Lake" },
  { number: 39, name: "Obstruction", meaning: "Water over Mountain" },
  { number: 40, name: "Deliverance", meaning: "Thunder over Water" },
  { number: 41, name: "Decrease", meaning: "Mountain over Lake" },
  { number: 42, name: "Increase", meaning: "Wind over Thunder" },
  { number: 43, name: "Break-through", meaning: "Lake over Heaven" },
  { number: 44, name: "Coming to Meet", meaning: "Heaven over Wind" },
  { number: 45, name: "Gathering Together", meaning: "Lake over Earth" },
  { number: 46, name: "Pushing Upward", meaning: "Earth over Wind" },
  { number: 47, name: "Oppression", meaning: "Lake over Water" },
  { number: 48, name: "The Well", meaning: "Water over Wind" },
  { number: 49, name: "Revolution", meaning: "Lake over Fire" },
  { number: 50, name: "The Cauldron", meaning: "Fire over Wind" },
  { number: 51, name: "The Arousing", meaning: "Thunder over Thunder" },
  { number: 52, name: "Keeping Still", meaning: "Mountain over Mountain" },
  { number: 53, name: "Development", meaning: "Wind over Mountain" },
  { number: 54, name: "The Marrying Maiden", meaning: "Thunder over Lake" },
  { number: 55, name: "Abundance", meaning: "Thunder over Fire" },
  { number: 56, name: "The Wanderer", meaning: "Fire over Mountain" },
  { number: 57, name: "The Gentle", meaning: "Wind over Wind" },
  { number: 58, name: "The Joyous", meaning: "Lake over Lake" },
  { number: 59, name: "Dispersion", meaning: "Wind over Water" },
  { number: 60, name: "Limitation", meaning: "Water over Lake" },
  { number: 61, name: "Inner Truth", meaning: "Wind over Lake" },
  { number: 62, name: "Preponderance of the Small", meaning: "Thunder over Mountain" },
  { number: 63, name: "After Completion", meaning: "Water over Fire" },
  { number: 64, name: "Before Completion", meaning: "Fire over Water" },
];

const SPHINX_LEX: Record<string, { phonemes: string[]; synonyms: string[] }> = {
  genesis: { phonemes: ["JH","EH1","N","AH0","S","AH0","S"], synonyms: ["origin","creation","birth"] },
  light: { phonemes: ["L","AY1","T"], synonyms: ["illumination","radiance","clarity"] },
  wisdom: { phonemes: ["W","IH1","Z","D","AH0","M"], synonyms: ["knowledge","insight","prudence"] },
  serpent: { phonemes: ["S","ER1","P","AH0","N","T"], synonyms: ["ouroboros","dragon","coil"] },
  sphinx: { phonemes: ["S","F","IH1","NG","K","S"], synonyms: ["guardian","riddle","enigma"] },
  caduceus: { phonemes: ["K","AH0","D","UW1","S","IY0","AH0","S"], synonyms: ["staff","hermes","balance"] },
  aetherion: { phonemes: ["EY1","TH","IY0","R","IY0","AH0","N"], synonyms: ["resonance","voice","echo"] },
  excalibur: { phonemes: ["EH2","K","S","K","AE1","L","AH0","B","Y","UH0","R"], synonyms: ["sword","stone","king"] },
  void: { phonemes: ["V","OY1","D"], synonyms: ["emptiness","abyss"] },
  gold: { phonemes: ["G","OW1","L","D"], synonyms: ["treasure","value","sun"] },
  key: { phonemes: ["K","IY1"], synonyms: ["solution","access","secret"] },
  truth: { phonemes: ["T","R","UW1","TH"], synonyms: ["verity","reality","fact"] },
  bitcoin: { phonemes: ["B","IH1","T","K","OY2","N"], synonyms: ["satoshi","btc","digital"] },
  lightning: { phonemes: ["L","AY1","T","N","IH0","NG"], synonyms: ["bolt","channel","instant"] },
  resonance: { phonemes: ["R","EH1","Z","AH0","N","AH0","N","S"], synonyms: ["echo","vibration","harmony"] },
  crystal: { phonemes: ["K","R","IH1","S","T","AH0","L"], synonyms: ["lens","prism","clarity"] },
};

const ANUBIS_LEX: Record<string, { phonemes: string[]; antonyms: string[] }> = {
  entropy: { phonemes: ["EH1","N","T","R","AH0","P","IY0"], antonyms: ["order","creation","structure"] },
  shadow: { phonemes: ["SH","AE1","D","OW0"], antonyms: ["light","illumination","clarity"] },
  void: { phonemes: ["V","OY1","D"], antonyms: ["fullness","abundance","presence"] },
  chaos: { phonemes: ["K","EY1","AA0","S"], antonyms: ["order","cosmos","harmony"] },
  death: { phonemes: ["D","EH1","TH"], antonyms: ["life","birth","growth"] },
  silence: { phonemes: ["S","AY1","L","AH0","N","S"], antonyms: ["sound","word","utterance"] },
  loss: { phonemes: ["L","AO1","S"], antonyms: ["gain","profit","win"] },
  doubt: { phonemes: ["D","AW1","T"], antonyms: ["faith","certainty","trust"] },
  kraken: { phonemes: ["K","R","AA1","K","AH0","N"], antonyms: ["calm","peace","stillness"] },
  abyss: { phonemes: ["AH0","B","IH1","S"], antonyms: ["peak","summit","height"] },
  ghost: { phonemes: ["G","OW1","S","T"], antonyms: ["living","alive","corporal"] },
};

export const VITALITY: Record<number, string> = { [-1]: "ORGANIZATION", 0: "LIFE", 1: "INORGANIZATION", 3: "DEATH" };
export const SPHINX_NAMES: Record<number, string> = { [-1]: "GRAVITY", 0: "RARITY", 1: "LEVITY", 3: "DENSITY" };
export const ANUBIS_NAMES: Record<number, string> = { 2: "VOID", 4: "ABUNDANCE", [-3]: "WEIGHT", [-2]: "SINGULARITY" };

function hashText(t: string): number {
  let h = 0;
  for (const c of t) h = ((h << 5) - h) + c.charCodeAt(0);
  return Math.abs(h | 0);
}

function phoneticEnergy(phonemes: string[]): number {
  const son: Record<string, number> = {
    AA:8,AE:7,AH:6,AO:7,AW:8,AY:8,EH:6,ER:7,EY:8,IH:5,IY:8,OW:8,OY:8,UH:5,UW:8,
    B:2,CH:3,D:2,F:1,G:2,JH:3,K:1,L:4,M:3,N:3,P:1,R:4,S:1,T:1,V:2,W:4,Y:5,Z:1,
  };
  // Strip stress digits like Python's table (keys have no digits)
  const total = phonemes.reduce((acc, p) => {
    const k = p.replace(/[0-9]/g, "");
    return acc + (son[k] ?? 5);
  }, 0);
  return Math.tanh(total / 50);
}

function sieve(limit: number): number[] {
  const s = new Uint8Array(limit + 1).fill(1);
  s[0] = 0; s[1] = 0;
  for (let i = 2; i * i <= limit; i++) if (s[i]) for (let j = i*i; j <= limit; j += i) s[j] = 0;
  const out: number[] = [];
  for (let i = 2; i <= limit; i++) if (s[i]) out.push(i);
  return out;
}

function selectGaussianPrime(seed: number): number {
  const limit = 200 + (seed % 800);
  const primes = sieve(limit).filter((p) => p % 4 === 3);
  return primes[seed % primes.length];
}
function selectPrime1Mod4(seed: number): number {
  const limit = 200 + (seed % 800);
  const primes = sieve(limit).filter((p) => p % 4 === 1);
  return primes[seed % primes.length];
}

const phase = (p: number) => (2 * Math.PI * (p % 256)) / 256;
const harmonic = (p: number) => 1 / (1 + Math.log(p));

function computeSuperposition(mass: number, energy: number, novelty: number, prime: number, invert: boolean) {
  let a, b, g, d;
  if (invert) {
    a = mass * energy; b = (1 - mass) * novelty; g = (1 - mass) * (1 - energy); d = mass * (1 - energy) * (1 + novelty);
  } else {
    a = mass * (1 - energy); b = (1 - mass) * novelty; g = (1 - mass) * energy; d = mass * energy * (1 + novelty);
  }
  const phi = phase(prime);
  const harm = harmonic(prime);
  a *= 1 + Math.cos(phi) * harm;
  b *= 1 + Math.sin(phi) * harm;
  g *= 1 - Math.cos(phi) * harm;
  d *= 1 + Math.abs(Math.sin(phi * 2)) * harm;
  const norm = Math.sqrt(a*a + b*b + g*g + d*d) || 1.0;
  return { a: a / norm, b: b / norm, g: g / norm, d: d / norm, phi };
}

function collapseSphinx(probs: number[], phi: number): number {
  const rand = Math.abs((Math.sin(phi) * 10000) % 1);
  let cum = 0;
  cum += probs[0]; if (cum > rand) return -1;
  cum += probs[1]; if (cum > rand) return 0;
  cum += probs[2]; if (cum > rand) return 1;
  return 3;
}
function collapseAnubis(probs: number[], phi: number): number {
  const rand = Math.abs((Math.cos(phi) * 10000) % 1);
  let cum = 0;
  cum += probs[0]; if (cum > rand) return 2;
  cum += probs[1]; if (cum > rand) return 4;
  cum += probs[2]; if (cum > rand) return -3;
  return -2;
}

export interface SpeakResult {
  word: string;
  state: number;
  hexagram: typeof HEXAGRAMS[number];
  acc: bigint;
  // role-specific
  wisdom?: number; contemplation?: number;
  chaos?: number; stillness?: number;
}

export class SphinxQASI {
  acc: bigint; wis = 0.5; con = 0.5;
  constructor(seed: bigint) { this.acc = seed; }
  async speak(word: string): Promise<SpeakResult> {
    const w = word.toLowerCase();
    const data = SPHINX_LEX[w] ?? { phonemes: [...w], synonyms: [w] };
    const seed = hashText(w);
    const prime = selectGaussianPrime(seed);
    const mass = Number(this.acc & 0xFFFFn) / 0xFFFF;
    const energy = phoneticEnergy(data.phonemes);
    const novelty = 1 / (data.synonyms.length + 1);
    const { a, b, g, d, phi } = computeSuperposition(mass, energy, novelty, prime, false);
    const probs = [a*a, b*b, g*g, d*d];
    const ns = collapseSphinx(probs, phi);
    if (ns === 3 || ns === 1) this.wis = Math.min(1, this.wis + 0.05);
    else this.wis = Math.max(0.1, this.wis - 0.01);
    if (ns === -1 || ns === 0) this.con = Math.min(1, this.con + 0.03);
    else this.con = Math.max(0.1, this.con - 0.02);
    const scalar = await sha256First8BigInt(`${w}${ns}${this.acc}`);
    this.acc = (this.acc + scalar) % P;
    const idx = Number(this.acc & 0x3Fn) % HEXAGRAMS.length;
    return { word: w, state: ns, hexagram: HEXAGRAMS[idx], wisdom: this.wis, contemplation: this.con, acc: this.acc };
  }
}

export class AnubisQASI {
  acc: bigint; ch = 0.5; st = 0.5;
  constructor(seed: bigint) { this.acc = seed; }
  async speak(word: string): Promise<SpeakResult> {
    const w = word.toLowerCase();
    const data = ANUBIS_LEX[w] ?? { phonemes: [...w], antonyms: [w] };
    const seed = hashText(w);
    const prime = selectPrime1Mod4(seed);
    const mass = Number(this.acc & 0xFFFFn) / 0xFFFF;
    const energy = 1 - phoneticEnergy(data.phonemes);
    const novelty = 1 / (data.antonyms.length + 1);
    const { a, b, g, d, phi } = computeSuperposition(mass, energy, novelty, prime, true);
    const probs = [a*a, b*b, g*g, d*d];
    const ns = collapseAnubis(probs, phi);
    if (ns === 2 || ns === 4) this.ch = Math.min(1, this.ch + 0.05);
    else this.ch = Math.max(0.1, this.ch - 0.01);
    if (ns === -3 || ns === -2) this.st = Math.min(1, this.st + 0.03);
    else this.st = Math.max(0.1, this.st - 0.02);
    const scalar = await sha256First8BigInt(`${w}${ns}${this.acc}`);
    this.acc = (((this.acc - scalar) % N) + N) % N;
    const idx = Number(this.acc & 0x3Fn) % HEXAGRAMS.length;
    return { word: w, state: ns, hexagram: HEXAGRAMS[idx], chaos: this.ch, stillness: this.st, acc: this.acc };
  }
}

export interface CaduceusResult {
  sphinx: SpeakResult;
  anubis: SpeakResult;
  aetherion: { state: string; hexagram: typeof HEXAGRAMS[number]; harmony: number };
  axis: bigint;
}

export class CaduceusStaff {
  sphinx: SphinxQASI;
  anubis: AnubisQASI;
  axis: bigint;
  constructor(sSeed: bigint, aSeed: bigint) {
    this.sphinx = new SphinxQASI(sSeed);
    this.anubis = new AnubisQASI(aSeed);
    this.axis = sSeed ^ aSeed;
  }
  async speakBoth(word: string): Promise<CaduceusResult> {
    const sr = await this.sphinx.speak(word);
    const ar = await this.anubis.speak(word);
    this.axis = sr.acc ^ ar.acc;
    const balance = (sr.wisdom! - ar.chaos!) / 2 + 0.5;
    let aethState: string;
    if (balance > 0.8) aethState = "HARMONY";
    else if (balance < 0.2) aethState = "DISCORD";
    else if (this.axis % 2n === 0n) aethState = "ECHO";
    else aethState = "SILENCE";
    const aethIdx = (sr.hexagram.number + ar.hexagram.number) % HEXAGRAMS.length;
    return {
      sphinx: sr,
      anubis: ar,
      aetherion: { state: aethState, hexagram: { ...HEXAGRAMS[aethIdx] }, harmony: balance },
      axis: this.axis,
    };
  }
}

// Tetragrammaton seed: XOR of 3,7,11,19 shifted by 16-bit chunks
let TETRA_SEED = 0n;
for (let i = 0; i < 4; i++) {
  const p = [3n, 7n, 11n, 19n][i];
  TETRA_SEED ^= p << BigInt(i * 16);
}

export async function createCaduceus(extra = ""): Promise<CaduceusStaff> {
  if (extra) {
    const ex = await sha256BigInt(extra);
    return new CaduceusStaff((TETRA_SEED + ex) % P, (TETRA_SEED ^ ex) % N);
  }
  return new CaduceusStaff(TETRA_SEED % P, TETRA_SEED % N);
}

export function mixAxis(axis: bigint): bigint {
  const mask = (1n << 256n) - 1n;
  return ((axis * SPONGE_CONST) ^ (axis >> 32n)) & mask;
}
