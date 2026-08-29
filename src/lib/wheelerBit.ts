/**
 * Wheeler "It from Bit" — client-side participatory collapse.
 *
 * Every physical quantity derives meaning from binary yes/no answers.
 * Bitcoin L1 is where Aetherion commits those answers: SHA-256 seals,
 * BRC-20 inscriptions, public bits anyone can verify.
 *
 * This is deterministic simulation, not a live inscription.
 */

import { I_CHING_HEXAGRAMS } from "@/data/iChingHexagrams";

export type QuantumState = "COHERENT" | "DECOHERING" | "CHAOTIC";

export type BitCollapse = {
  intent: string;
  hashHex: string;
  bits: string;
  ones: number;
  bitEntropy: number;
  state: QuantumState;
  hexIndex: number;
  hexNumber: number;
  hexName: string;
  hexMeaning: string;
  lines: number[];
  commitmentPrefix: string;
};

function bytesToBits(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(2).padStart(8, "0"))
    .join("");
}

function shannonEntropy(bits: string): number {
  if (!bits.length) return 0;
  let ones = 0;
  for (const ch of bits) if (ch === "1") ones++;
  const p1 = ones / bits.length;
  const p0 = 1 - p1;
  let h = 0;
  if (p0 > 0) h -= p0 * Math.log2(p0);
  if (p1 > 0) h -= p1 * Math.log2(p1);
  return h;
}

function classifyState(entropy: number): QuantumState {
  if (entropy < 0.72) return "COHERENT";
  if (entropy < 0.95) return "DECOHERING";
  return "CHAOTIC";
}

function hexIndexFromBytes(bytes: Uint8Array): number {
  let acc = 0n;
  for (let i = 0; i < Math.min(8, bytes.length); i++) {
    acc = (acc << 8n) | BigInt(bytes[i]);
  }
  return Number(acc % 64n);
}

/** Collapse an intent into a 256-bit SHA-256 measurement. */
export async function collapseIntent(intent: string): Promise<BitCollapse> {
  const text = intent.trim() || "(silence)";
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(digest);
  const hashHex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const bits = bytesToBits(bytes);
  const ones = bits.split("").filter((b) => b === "1").length;
  const bitEntropy = shannonEntropy(bits);
  const state = classifyState(bitEntropy);
  const hexIndex = hexIndexFromBytes(bytes);
  const hex = I_CHING_HEXAGRAMS[hexIndex] ?? I_CHING_HEXAGRAMS[0];
  const lines = hex.lines.split("").map((c) => Number(c));

  return {
    intent: text,
    hashHex,
    bits,
    ones,
    bitEntropy,
    state,
    hexIndex,
    hexNumber: hex.number,
    hexName: hex.name,
    hexMeaning: hex.meaning,
    lines,
    commitmentPrefix: `${hashHex.slice(0, 16)}…`,
  };
}

/** Format bits in groups of eight for display. */
export function formatBitRibbon(bits: string, maxBytes = 8): string {
  const trimmed = bits.slice(0, maxBytes * 8);
  const groups: string[] = [];
  for (let i = 0; i < trimmed.length; i += 8) {
    groups.push(trimmed.slice(i, i + 8));
  }
  return groups.join(" ");
}
