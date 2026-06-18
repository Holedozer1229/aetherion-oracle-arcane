// Deterministic daily "Force Oracle" — a TS port of the Aetherion
// Quantum Phonotactic Crystallizer. Computes a hexagram, attractor,
// and SW-style sigil-name from a seed (the date by default).

const CUNEIFORM = ["a","e","i","u","b","d","g","k","s","sh","z","h"] as const;
const SIBILANTS = new Set(["s","sh","z"]);
const VOWELS = new Set(["a","e","i","u"]);
const SW_PREFIXES = ["lu","le","da","do","ma","mo","pa","po","ta","to","ka","ko","sa","so","ja","jo"];
const PHI = (1 + Math.sqrt(5)) / 2;
const ARCTAN2 = Math.atan(2);

// ── tiny complex helpers ────────────────────────────────────────────
type C = [number, number];
const cAdd = (a: C, b: C): C => [a[0]+b[0], a[1]+b[1]];
const cMul = (a: C, b: C): C => [a[0]*b[0]-a[1]*b[1], a[0]*b[1]+a[1]*b[0]];
const cScale = (a: C, s: number): C => [a[0]*s, a[1]*s];
const cAbs2 = (a: C) => a[0]*a[0] + a[1]*a[1];
const cExp = (theta: number): C => [Math.cos(theta), Math.sin(theta)];

// ── seeded RNG (mulberry32) ─────────────────────────────────────────
function hashStr(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── core compute ────────────────────────────────────────────────────
function buildH(): C[][] {
  const N = 12;
  const H: C[][] = Array.from({length: N}, () => Array.from({length: N}, () => [0,0] as C));
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const p1 = CUNEIFORM[i], p2 = CUNEIFORM[j];
      if (i === j) {
        const v = SIBILANTS.has(p1) ? 0.5 : VOWELS.has(p1) ? 0.2 : 0.3;
        H[i][j] = [v, 0];
      } else {
        const sib = SIBILANTS.has(p1) || SIBILANTS.has(p2);
        H[i][j] = sib ? cScale(cExp(ARCTAN2), 0.4) : [0.2, 0];
      }
    }
  }
  // Hermitianize
  for (let i = 0; i < N; i++) for (let j = i+1; j < N; j++) {
    const a = H[i][j], b = H[j][i];
    const re = (a[0] + b[0]) / 2;
    const im = (a[1] - b[1]) / 2;
    H[i][j] = [re, im];
    H[j][i] = [re, -im];
  }
  return H;
}

function matVec(M: C[][], v: C[]): C[] {
  const N = v.length;
  const out: C[] = Array.from({length: N}, () => [0,0] as C);
  for (let i = 0; i < N; i++) {
    let re = 0, im = 0;
    for (let j = 0; j < N; j++) {
      const m = M[i][j], x = v[j];
      re += m[0]*x[0] - m[1]*x[1];
      im += m[0]*x[1] + m[1]*x[0];
    }
    out[i] = [re, im];
  }
  return out;
}

function normalize(v: C[]) {
  let s = 0;
  for (const x of v) s += cAbs2(x);
  const n = Math.sqrt(s);
  if (n === 0) return v;
  return v.map(x => [x[0]/n, x[1]/n] as C);
}

export interface ForceVision {
  seed: string;
  hexagram: number;
  hexBinary: number[];
  hexLabel: string;
  hexMeaning: string;
  finalProbs: { phoneme: string; p: number }[];
  topPhoneme: string;
  entropy: number;
  attractor: string;
  sigil: string;
  alignment: "JEDI" | "SITH" | "BOUNTY HUNTER";
  forceMetric: number;
}

const HEX_MEANINGS: Record<number, [string, string]> = {
  0: ["The Void", "Before the first breath — pure potential."],
  1: ["Heaven", "Creative force unleashed; act decisively."],
  2: ["Earth", "Receptive yielding; let it come to you."],
  7: ["The Army", "Discipline turns scattered will into power."],
  11: ["Peace", "Heaven and earth in union — fortune flows."],
  23: ["Splitting Apart", "What rots must fall before what grows can rise."],
  24: ["Return", "The light begins again at the lowest point."],
  29: ["The Abyss", "Hold true through danger; the way is repetition."],
  30: ["Clinging Fire", "Clarity arrives by attaching to what is right."],
  40: ["Deliverance", "Release the held breath; the storm has passed."],
  49: ["Revolution", "The old skin must molt for the new to breathe."],
  54: ["The Marrying Maiden", "A union of forces — unequal in form, equal in fate."],
  55: ["Abundance", "Stand in the zenith; the shadow grows from here."],
  63: ["After Completion", "Order achieved — now guard against decay."],
  64: ["Before Completion", "The crossing is almost finished; do not slacken."],
};

export function computeForce(seedStr?: string): ForceVision {
  const seed = seedStr ?? new Date().toISOString().slice(0, 10);
  const seedNum = hashStr(seed);
  const rand = rng(seedNum);

  const N = 12;
  // Start state: uniform with seed-perturbed phases
  let psi: C[] = Array.from({length: N}, () => {
    const theta = rand() * 2 * Math.PI;
    return cScale(cExp(theta), 1/Math.sqrt(N));
  });
  psi = normalize(psi);

  const H = buildH();
  const dt = 0.05;
  // 64 evolution steps: psi <- (I - i H dt - 0.5 H^2 dt^2) psi
  for (let step = 0; step < 64; step++) {
    const Hpsi = matVec(H, psi);
    const HHpsi = matVec(H, Hpsi);
    const next: C[] = psi.map((x, i) => {
      // -i * H * dt
      const a: C = [Hpsi[i][1] * dt, -Hpsi[i][0] * dt];
      const b: C = cScale(HHpsi[i], -0.5 * dt * dt);
      return cAdd(cAdd(x, a), b);
    });
    psi = normalize(next);
  }

  const probs = psi.map(cAbs2);
  const finalProbs = probs.map((p, i) => ({ phoneme: CUNEIFORM[i], p }))
    .sort((a, b) => b.p - a.p);
  const topPhoneme = finalProbs[0].phoneme;

  let entropy = 0;
  for (const p of probs) if (p > 1e-10) entropy -= p * Math.log2(p);

  // Hexagram measurement
  const hexProbs = new Float64Array(64);
  for (let h = 0; h < 64; h++) {
    const lines = Array.from({length: 6}, (_, j) => (h >> j) & 1);
    let lo = 0, up = 0;
    for (let j = 0; j < 3; j++) lo += lines[j] << j;
    for (let j = 3; j < 6; j++) up += lines[j] << (j - 3);
    hexProbs[h] = probs[lo % 12] * probs[up % 12];
  }
  let sum = 0; for (const p of hexProbs) sum += p;
  let dom = 0, best = -1;
  for (let h = 0; h < 64; h++) { if (hexProbs[h] > best) { best = hexProbs[h]; dom = h; } }
  const hexBinary = Array.from({length: 6}, (_, j) => (dom >> j) & 1);
  const [hexLabel, hexMeaning] = HEX_MEANINGS[dom] ?? [
    `Hexagram ${dom}`, "The Force flows through an unnamed channel."
  ];

  // Attractor: weighted draw from probs, 4 phonemes
  const draw = () => {
    const r = rand();
    let acc = 0;
    for (let i = 0; i < N; i++) { acc += probs[i]; if (r <= acc) return CUNEIFORM[i]; }
    return CUNEIFORM[N-1];
  };
  const attractor = Array.from({length: 4}, draw).join("");

  // SW sigil-name: prefix + phoneme transitions biased by probs
  const sigilLen = 5 + Math.floor(rand() * 3);
  let name: string[] = [];
  if (rand() < 0.5) {
    name = SW_PREFIXES[Math.floor(rand() * SW_PREFIXES.length)].split("");
  } else {
    name = [topPhoneme];
  }
  while (name.length < sigilLen) {
    const cur = name[name.length - 1];
    const bias = probs.slice();
    if (VOWELS.has(cur)) for (let i = 0; i < N; i++) if (VOWELS.has(CUNEIFORM[i])) bias[i] *= 0.3;
    if (SIBILANTS.has(cur)) for (let i = 0; i < N; i++) if (SIBILANTS.has(CUNEIFORM[i])) bias[i] *= 1.4;
    let bs = 0; for (const x of bias) bs += x;
    const r = rand() * bs;
    let acc = 0, pick = 0;
    for (let i = 0; i < N; i++) { acc += bias[i]; if (r <= acc) { pick = i; break; } }
    name.push(CUNEIFORM[pick]);
  }
  const sigil = name.join("");

  const sibCount = name.filter(p => SIBILANTS.has(p)).length;
  const alignment: ForceVision["alignment"] =
    sibCount >= 2 ? "SITH" : VOWELS.has(name[0]) ? "JEDI" : "BOUNTY HUNTER";

  // Force metric (simple normalized blend)
  const coherence = probs.reduce((a, b) => a + Math.abs(b), 0);
  const forceMetric = Math.min(1,
    0.35 * (best / 0.05) +
    0.25 * (1 - Math.abs(entropy - 3.4) / 3.4) +
    0.20 * (sibCount / 4) +
    0.20 * coherence
  );

  return {
    seed, hexagram: dom, hexBinary, hexLabel, hexMeaning,
    finalProbs, topPhoneme, entropy,
    attractor, sigil, alignment, forceMetric,
  };
}
