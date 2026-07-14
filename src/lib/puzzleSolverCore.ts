// Pure, environment-agnostic core for the BTC puzzle solver.
// Used by the Web Worker (browser), Vitest (node/jsdom), and the edge function (Deno).
// 16-bit Feistel · 16 rounds · period-8 SHA-256 subkeys.
import { sha256 } from "@noble/hashes/sha2.js";

export function feistelRound(block16: number, subkey8: number): number {
  const L = (block16 >>> 8) & 0xff;
  const R = block16 & 0xff;
  const fOut = (R ^ subkey8) & 0xff;
  const newR = (L ^ fOut) & 0xff;
  const newL = R;
  return ((newL << 8) | newR) & 0xffff;
}

export function feistel16rounds(block16: number, subkeys16: Uint8Array): Uint16Array {
  const states = new Uint16Array(16);
  let current = block16 & 0xffff;
  for (let i = 0; i < 16; i++) {
    current = feistelRound(current, subkeys16[i]);
    states[i] = current;
  }
  return states;
}

export function derivePeriod8(seedBytes: Uint8Array): Uint8Array {
  const h = sha256(seedBytes);
  const sk = new Uint8Array(16);
  for (let i = 0; i < 8; i++) {
    sk[i] = h[i];
    sk[i + 8] = h[i];
  }
  return sk;
}

export function parseTargetChunks(hex: string): Uint32Array {
  const clean = hex.replace(/^0x/, "").padStart(64, "0");
  const chunks = new Uint32Array(8);
  for (let i = 0; i < 8; i++) {
    chunks[i] = parseInt(clean.slice(i * 8, i * 8 + 8), 16) >>> 0;
  }
  return chunks;
}

export function statesToChunks(states: Uint16Array): Uint32Array {
  const chunks = new Uint32Array(8);
  for (let i = 0; i < 8; i++) {
    chunks[i] = (((states[i * 2] << 16) | states[i * 2 + 1]) >>> 0);
  }
  return chunks;
}

export function statesToHex(states: Uint16Array): string {
  let out = "";
  for (let i = 0; i < 16; i++) out += states[i].toString(16).padStart(4, "0");
  return out;
}

export function popcount32(n: number): number {
  n = n - ((n >>> 1) & 0x55555555);
  n = (n & 0x33333333) + ((n >>> 2) & 0x33333333);
  n = (n + (n >>> 4)) & 0x0f0f0f0f;
  return (n * 0x01010101) >>> 24;
}

export function scoreMatch(chunks: Uint32Array, target: Uint32Array): number {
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

export function chunksEqual(a: Uint32Array, b: Uint32Array): boolean {
  for (let i = 0; i < 8; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function seedInt32ToBytes(n: number): Uint8Array {
  const b = new Uint8Array(4);
  b[0] = (n >>> 24) & 0xff;
  b[1] = (n >>> 16) & 0xff;
  b[2] = (n >>> 8) & 0xff;
  b[3] = n & 0xff;
  return b;
}

/** Deterministically evaluate one seed and return its 256-bit hex output. */
export function evalSeedBytes(seedBytes: Uint8Array, block: number): string {
  return statesToHex(feistel16rounds(block, derivePeriod8(seedBytes)));
}

export function evalAsciiSeed(seed: string, block: number): string {
  return evalSeedBytes(new TextEncoder().encode(seed), block);
}
