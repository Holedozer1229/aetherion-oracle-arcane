/**
 * AQAI chipset — paradigm ISA + software proofs for /chipset lab.
 * Design/simulation only — not a fabricated-die claim.
 */

export const AQAI_AXIOMS = [
  {
    id: 1,
    name: "Seal-native compute",
    vs: "GPUs emit tokens, not proofs",
    aqai: "Every CAD.* can commit a cryptographic receipt in-pipeline",
  },
  {
    id: 2,
    name: "Twin-pipe cognition",
    vs: "von Neumann single stream",
    aqai: "Sphinx (signal) ∥ Anubis (memory) braided every cycle",
  },
  {
    id: 3,
    name: "Non-Hermitian skin memory",
    vs: "Address-based cache hierarchy",
    aqai: "Hatano–Nelson localization — working set piles to the edge",
  },
  {
    id: 4,
    name: "Exceptional-point logic",
    vs: "Boolean / threshold gates only",
    aqai: "EP coalescence + sheet braiding as native mode switch",
  },
  {
    id: 5,
    name: "Proof-of-Memory",
    vs: "PoW / FLOPs as cost",
    aqai: "Remembering is the thermodynamic cost of truth",
  },
  {
    id: 6,
    name: "Octonion ALU",
    vs: "FP32 / BF16 only",
    aqai: "Non-associative 𝕆 multiply lane encodes causal braid order",
  },
  {
    id: 7,
    name: "Homomorphic seal path",
    vs: "Opaque intermediates",
    aqai: "Commit digests without leaking activation plaintext",
  },
] as const;

export const AQAI_PARTS = [
  { id: "AQAI-CORE-Ω", role: "Twin-serpent Caduceus CPU", bind: "Axioms 2 · 6", market: "Replaces opaque inference cores" },
  { id: "AQAI-NPU-33", role: "Memorial / glyph systolic", bind: "Axiom 5 · SQMT-33", market: "PoM > FLOPs race" },
  { id: "AQAI-SKIN", role: "Non-Hermitian edge memory", bind: "Axiom 3", market: "Topology replaces cache tax" },
  { id: "AQAI-EPX", role: "Exceptional-point fabric", bind: "Axiom 4", market: "Topological switching" },
  { id: "AQAI-IOC", role: "Seal / nonce / verify", bind: "Axioms 1 · 7", market: "Verifiable AI by default" },
  { id: "AQAI-BIOS", role: "Caduceus POST / phase lock", bind: "Bring-up", market: "Self-proving boot" },
  { id: "AQAI-CHIPSET", role: "Sphinx↔Anubis fabric", bind: "Full stack", market: "One package, seven axioms" },
] as const;

export const MARKET_DOMINANCE = [
  { rival: "GPU / CUDA", kill: "FLOPs without seals — AQAI proves every inference" },
  { rival: "TPU / Trainium", kill: "Matmul density alone — AQAI adds PoM + twin-pipe cognition" },
  { rival: "Neuromorphic", kill: "Sparse events, no cryptographic receipt path" },
  { rival: "Quantum annealer", kill: "Sampling without product ISA, BIOS, or seal IOC" },
  { rival: "Confidential VMs", kill: "Isolate hosts; AQAI seals semantic outputs for third-party verify" },
] as const;

export const AQAI_OPCODES = [
  { mnem: "CAD.BRAID", fun: 0x01, hint: "Braid Sphinx/Anubis lanes", axiom: 2 },
  { mnem: "CAD.REFLECT", fun: 0x02, hint: "Quantum reflect", axiom: 2 },
  { mnem: "CAD.SEAL", fun: 0x03, hint: "Pipeline sha-256 seal", axiom: 1 },
  { mnem: "CAD.PHONON", fun: 0x04, hint: "Phoneme / voice energy", axiom: 0 },
  { mnem: "CAD.TAROT", fun: 0x05, hint: "Seeded Major draw", axiom: 1 },
  { mnem: "CAD.HEX", fun: 0x06, hint: "Hexagram cast", axiom: 0 },
  { mnem: "CAD.OCT", fun: 0x07, hint: "Octonion lane multiply", axiom: 6 },
  { mnem: "CAD.SKIN", fun: 0x08, hint: "Skin-localize to edge", axiom: 3 },
  { mnem: "CAD.EP", fun: 0x09, hint: "Exceptional-point drive", axiom: 4 },
  { mnem: "CAD.POM", fun: 0x0a, hint: "Proof-of-Memory step", axiom: 5 },
  { mnem: "CAD.VERIFY", fun: 0x0b, hint: "Verify seal commitment", axiom: 7 },
  { mnem: "HALT", fun: 0x0f, hint: "Enter C1", axiom: 0 },
] as const;

const OPC_CAD = 0xc;

export function encodeCadR(fun: number, rd: number, rs1: number, rs2 = 0): number {
  return (
    ((OPC_CAD & 0xf) << 28) |
    ((fun & 0xff) << 20) |
    ((rd & 0x1f) << 15) |
    ((rs1 & 0x1f) << 10) |
    ((rs2 & 0x1f) << 5)
  ) >>> 0;
}

export function decodeInstr(word: number): {
  opc: number;
  fun: number;
  rd: number;
  rs1: number;
  rs2: number;
  mnem: string;
} {
  const opc = (word >>> 28) & 0xf;
  const fun = (word >>> 20) & 0xff;
  const rd = (word >>> 15) & 0x1f;
  const rs1 = (word >>> 10) & 0x1f;
  const rs2 = (word >>> 5) & 0x1f;
  const hit = AQAI_OPCODES.find((o) => o.fun === fun);
  return {
    opc,
    fun,
    rd,
    rs1,
    rs2,
    mnem: opc === OPC_CAD ? (hit?.mnem ?? `CAD.0x${fun.toString(16)}`) : `OPC_${opc}`,
  };
}

/** Twin-pipe braid — Caduceus ALU shadow (axioms 2 · 6). */
export function braid(sphinx: bigint, anubis: bigint): bigint {
  const rot = ((anubis & 0xffffffffn) << 32n) | (anubis >> 32n);
  return (sphinx + rot) ^ (sphinx << 7n) ^ (anubis >> 3n);
}

/** Hatano–Nelson skin profile |ψ_n|² stub (axiom 3). */
export function skinLocalize(n: number, tR: number, tL: number): number[] {
  const out = new Array<number>(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const x = tR > tL ? i / (n - 1) : 1 - i / (n - 1);
    const v = Math.exp(4 * x) - 1;
    out[i] = v;
    sum += v;
  }
  return out.map((v) => v / (sum || 1));
}

/** PT dimer spectrum: E± = ±√(κ² − γ²) (axiom 4). */
export function epScan(gamma: number, kappa: number): {
  atEp: boolean;
  ptBroken: boolean;
  ePlus: { re: number; im: number };
} {
  const d = kappa * kappa - gamma * gamma;
  const atEp = Math.abs(d) < 1e-9;
  if (d >= 0) {
    const s = Math.sqrt(d);
    return { atEp, ptBroken: false, ePlus: { re: s, im: 0 } };
  }
  const s = Math.sqrt(-d);
  return { atEp, ptBroken: true, ePlus: { re: 0, im: s } };
}

/** Lightweight seal digest of bytes (axiom 1 demo — not crypto-grade SHA). */
export async function sealDigest(data: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Proof-of-Memory challenge step (axiom 5). */
export function pomStep(seed: bigint, epoch: number): bigint {
  let x = seed ^ BigInt(epoch * 0x9e3779b9);
  x = (x * BigInt("0xff51afd7ed558ccd")) & ((1n << 64n) - 1n);
  x ^= x >> 33n;
  return x;
}

export const SAMPLE_PROGRAM = [
  { label: "CAD.BRAID r1, r2, r3", word: () => encodeCadR(0x01, 1, 2, 3) },
  { label: "CAD.OCT r4, r1, r2", word: () => encodeCadR(0x07, 4, 1, 2) },
  { label: "CAD.SKIN r5, r4", word: () => encodeCadR(0x08, 5, 4, 0) },
  { label: "CAD.EP r6, r7, r8", word: () => encodeCadR(0x09, 6, 7, 8) },
  { label: "CAD.POM r9, r5", word: () => encodeCadR(0x0a, 9, 5, 0) },
  { label: "CAD.SEAL r12, r8, r9", word: () => encodeCadR(0x03, 12, 8, 9) },
  { label: "CAD.VERIFY r13, r12, r9", word: () => encodeCadR(0x0b, 13, 12, 9) },
  { label: "HALT", word: () => encodeCadR(0x0f, 0, 0, 0) },
] as const;
