// Web worker: 16-bit Feistel brute-force with period-8 SHA-256 subkeys.
// Ported from the user's Python reference script.
/// <reference lib="webworker" />
import { sha256 } from "@noble/hashes/sha2.js";

type StartMsg = {
  type: "start";
  targetHex: string;         // 64-char hex (256-bit candidate)
  block: number;             // starting 16-bit block value (e.g. 135)
  seedStart: number;
  seedEnd: number;           // exclusive
  knownSeeds?: string[];     // ascii strings tried first
};

type ProgressMsg = { type: "progress"; tested: number; total: number; bestScore: number; bestSeed: string | null };
type MatchMsg = { type: "match"; seed: string; output: string; block: number };
type DoneMsg = { type: "done"; tested: number; bestScore: number; bestSeed: string | null; bestOutput: string | null };
type LogMsg = { type: "log"; text: string };
export type WorkerOut = ProgressMsg | MatchMsg | DoneMsg | LogMsg;

const ctx = self as unknown as DedicatedWorkerGlobalScope;

function feistelRound(block16: number, subkey8: number): number {
  const L = (block16 >>> 8) & 0xff;
  const R = block16 & 0xff;
  const fOut = (R ^ subkey8) & 0xff;
  const newR = (L ^ fOut) & 0xff;
  const newL = R;
  return ((newL << 8) | newR) & 0xffff;
}

/** Returns array of 16 state values (one per round), each 16-bit. */
function feistel16rounds(block16: number, subkeys16: Uint8Array): Uint16Array {
  const states = new Uint16Array(16);
  let current = block16 & 0xffff;
  for (let i = 0; i < 16; i++) {
    current = feistelRound(current, subkeys16[i]);
    states[i] = current;
  }
  return states;
}

function derivePeriod8(seedBytes: Uint8Array): Uint8Array {
  const h = sha256(seedBytes);
  const sk = new Uint8Array(16);
  for (let i = 0; i < 8; i++) {
    sk[i] = h[i];
    sk[i + 8] = h[i];
  }
  return sk;
}

/** Parse 64-char hex → 8 x uint32 chunks. */
function parseTargetChunks(hex: string): Uint32Array {
  const clean = hex.replace(/^0x/, "").padStart(64, "0");
  const chunks = new Uint32Array(8);
  for (let i = 0; i < 8; i++) {
    chunks[i] = parseInt(clean.slice(i * 8, i * 8 + 8), 16) >>> 0;
  }
  return chunks;
}

function statesToChunks(states: Uint16Array): Uint32Array {
  // 16 states of 16 bits → 8 chunks of 32 bits
  const chunks = new Uint32Array(8);
  for (let i = 0; i < 8; i++) {
    chunks[i] = (((states[i * 2] << 16) | states[i * 2 + 1]) >>> 0);
  }
  return chunks;
}

function statesToHex(states: Uint16Array): string {
  let out = "";
  for (let i = 0; i < 16; i++) {
    out += states[i].toString(16).padStart(4, "0");
  }
  return out;
}

function popcount32(n: number): number {
  n = n - ((n >>> 1) & 0x55555555);
  n = (n & 0x33333333) + ((n >>> 2) & 0x33333333);
  n = (n + (n >>> 4)) & 0x0f0f0f0f;
  return (n * 0x01010101) >>> 24;
}

function scoreMatch(chunks: Uint32Array, target: Uint32Array): number {
  const TARGET_A = target[0];
  const TARGET_B = target[1];
  let score = 0;
  if (chunks[0] === chunks[4]) {
    score += 50;
    if (chunks[0] === TARGET_A) score += 50;
  } else {
    score -= popcount32(chunks[0] ^ chunks[4]);
  }
  if (chunks[1] === chunks[5]) {
    score += 50;
    if (chunks[1] === TARGET_B) score += 50;
  } else {
    score -= popcount32(chunks[1] ^ chunks[5]);
  }
  for (const i of [2, 3, 6, 7]) {
    score -= popcount32(chunks[i] ^ target[i]) * 0.5;
  }
  return score;
}

function chunksEqual(a: Uint32Array, b: Uint32Array): boolean {
  for (let i = 0; i < 8; i++) if (a[i] !== b[i]) return false;
  return true;
}

function post(msg: WorkerOut) {
  ctx.postMessage(msg);
}

function seedInt32ToBytes(n: number): Uint8Array {
  const b = new Uint8Array(4);
  b[0] = (n >>> 24) & 0xff;
  b[1] = (n >>> 16) & 0xff;
  b[2] = (n >>> 8) & 0xff;
  b[3] = n & 0xff;
  return b;
}

ctx.addEventListener("message", (ev: MessageEvent<StartMsg>) => {
  const msg = ev.data;
  if (msg.type !== "start") return;

  const target = parseTargetChunks(msg.targetHex);
  const block = msg.block & 0xffff;

  let bestScore = -Infinity;
  let bestSeed: string | null = null;
  let bestOutput: string | null = null;

  // Phase 1: known ascii seeds
  const enc = new TextEncoder();
  const known = msg.knownSeeds ?? [];
  post({ type: "log", text: `Phase 1: testing ${known.length} known seeds` });
  for (const s of known) {
    const bytes = enc.encode(s);
    const sk = derivePeriod8(bytes);
    const states = feistel16rounds(block, sk);
    const chunks = statesToChunks(states);
    if (chunksEqual(chunks, target)) {
      post({ type: "match", seed: `ascii:${s}`, output: statesToHex(states), block });
      post({ type: "done", tested: 0, bestScore, bestSeed, bestOutput });
      return;
    }
    const sc = scoreMatch(chunks, target);
    if (sc > bestScore) {
      bestScore = sc;
      bestSeed = `ascii:${s}`;
      bestOutput = statesToHex(states);
    }
  }
  post({ type: "log", text: `Phase 1 best: ${bestSeed} score=${bestScore.toFixed(1)}` });

  // Phase 2: brute-force integer seeds packed big-endian uint32
  const total = msg.seedEnd - msg.seedStart;
  let tested = 0;
  let lastReport = performance.now();
  post({ type: "log", text: `Phase 2: brute-forcing seeds ${msg.seedStart.toLocaleString()} → ${msg.seedEnd.toLocaleString()}` });

  for (let n = msg.seedStart; n < msg.seedEnd; n++) {
    const bytes = seedInt32ToBytes(n);
    const sk = derivePeriod8(bytes);
    const states = feistel16rounds(block, sk);
    const chunks = statesToChunks(states);
    if (chunksEqual(chunks, target)) {
      post({ type: "match", seed: `u32:${n} (0x${n.toString(16)})`, output: statesToHex(states), block });
      post({ type: "done", tested: tested + 1, bestScore, bestSeed, bestOutput });
      return;
    }
    const sc = scoreMatch(chunks, target);
    if (sc > bestScore) {
      bestScore = sc;
      bestSeed = `u32:${n}`;
      bestOutput = statesToHex(states);
    }
    tested++;
    const now = performance.now();
    if (now - lastReport > 250) {
      post({ type: "progress", tested, total, bestScore, bestSeed });
      lastReport = now;
    }
  }

  post({ type: "progress", tested, total, bestScore, bestSeed });
  post({ type: "done", tested, bestScore, bestSeed, bestOutput });
});

export {};
