/**
 * AQAI chipset — paradigm ISA + Soft Silicon proofs for /chipset lab.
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
  {
    id: 8,
    name: "Soft→hard continuity",
    vs: "Research ISA ≠ shipping binary",
    aqai: "Caduceus Soft Silicon opcodes match the die — adopt the API now",
  },
] as const;

export const AQAI_PARTS = [
  { id: "AQAI-CORE-Ω", role: "Twin-serpent Caduceus CPU", bind: "Axioms 2 · 6", market: "Replaces opaque inference cores" },
  { id: "AQAI-NPU-33", role: "Memorial / glyph systolic", bind: "Axiom 5 · SQMT-33", market: "PoM > FLOPs race" },
  { id: "AQAI-SKIN", role: "Non-Hermitian edge memory", bind: "Axiom 3", market: "Topology replaces cache tax" },
  { id: "AQAI-EPX", role: "Exceptional-point fabric", bind: "Axiom 4", market: "Topological switching" },
  { id: "AQAI-IOC", role: "Seal / nonce / verify", bind: "Axioms 1 · 7", market: "Verifiable AI by default" },
  { id: "AQAI-SPHINX", role: "SphinxHash lane", bind: "Axioms 1 · 8", market: "Hardware hash = Soft Silicon" },
  { id: "AQAI-BIOS", role: "Caduceus POST / phase lock", bind: "Bring-up", market: "Self-proving boot" },
  { id: "AQAI-CHIPSET", role: "Sphinx↔Anubis fabric", bind: "Full stack", market: "One package, eight axioms" },
] as const;

/** Product SKUs for market domination path. */
export const AQAI_SKUS = [
  {
    id: "AQAI-EDGE",
    wedge: "Agents · phones · sealed oracles",
    axioms: "1 · 2 · 5 · 8",
    envelope: "Low-W · seal every turn",
  },
  {
    id: "AQAI-CLOUD",
    wedge: "Audit-critical inference farms",
    axioms: "1 · 3 · 6 · 7",
    envelope: "Skin tiles + octonion lanes",
  },
  {
    id: "AQAI-SOVEREIGN",
    wedge: "Air-gap · regulated · nation",
    axioms: "All 8",
    envelope: "Full EPX + PoM + IOC on-prem",
  },
] as const;

export const MARKET_DOMINANCE = [
  { rival: "GPU / CUDA", kill: "FLOPs without seals — AQAI proves every inference" },
  { rival: "TPU / Trainium", kill: "Matmul density alone — AQAI adds PoM + twin-pipe cognition" },
  { rival: "Neuromorphic", kill: "Sparse events, no cryptographic receipt path" },
  { rival: "Quantum annealer", kill: "Sampling without product ISA, BIOS, or seal IOC" },
  { rival: "Confidential VMs", kill: "Isolate hosts; AQAI seals semantic outputs for third-party verify" },
  { rival: "Homomorphic CPU R&D", kill: "Crypto ops without Caduceus cognition schedule" },
] as const;

/** Score 0–10 on category axes (design claim — Soft Silicon today). */
export const CAPABILITY_SCORECARD = [
  { axis: "Seal / verify", gpu: 1, tpu: 1, neuro: 0, aqai: 10 },
  { axis: "Twin-pipe cognition", gpu: 2, tpu: 3, neuro: 4, aqai: 10 },
  { axis: "Topological memory", gpu: 2, tpu: 2, neuro: 3, aqai: 9 },
  { axis: "EP / non-Hermitian logic", gpu: 0, tpu: 0, neuro: 1, aqai: 9 },
  { axis: "Proof-of-Memory", gpu: 1, tpu: 1, neuro: 2, aqai: 10 },
  { axis: "Octonion / geometric ALU", gpu: 1, tpu: 1, neuro: 0, aqai: 8 },
  { axis: "Dense matmul FLOPs", gpu: 10, tpu: 10, neuro: 3, aqai: 4 },
  { axis: "Binary Soft→Hard continuity", gpu: 6, tpu: 5, neuro: 2, aqai: 10 },
] as const;

export const DOMINATION_PHASES = [
  { phase: 0, name: "Soft Silicon", ships: "Caduceus SDK + ISA + seals", locks: "API + receipt format" },
  { phase: 1, name: "FPGA / RTL", ships: "CORE-Ω · SKIN · EPX · IOC", locks: "Binary continuity" },
  { phase: 2, name: "EDGE chiplet", ships: "AQAI-EDGE tape-out", locks: "Foundry path" },
  { phase: 3, name: "CLOUD die", ships: "Multi-tile CLOUD SKU", locks: "Seal-native cloud API" },
  { phase: 4, name: "SOVEREIGN", ships: "Air-gap full stack", locks: "Regulated category win" },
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
  { mnem: "CAD.SPHINX", fun: 0x0c, hint: "SphinxHash fold lane", axiom: 8 },
  { mnem: "CAD.LATTICE", fun: 0x0d, hint: "NH lattice hop step", axiom: 3 },
  { mnem: "CAD.COMMIT", fun: 0x0e, hint: "Homomorphic commit", axiom: 7 },
  { mnem: "CAD.UNITY", fun: 0x10, hint: "f(x)=cos(0), anchor x=1", axiom: 1 },
  { mnem: "CAD.SCHNORR", fun: 0x11, hint: "BIP340 Schnorr verify lane", axiom: 1 },
  { mnem: "CAD.GROVER", fun: 0x12, hint: "Grover lab key search (≤12 bits)", axiom: 8 },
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

/** Unity Seal gate — f(x)=cos(0); at_x1 when rs1 == 1 (RTL unity_gate.sv mirror). */
export function unityGate(x: bigint): { out: bigint; atX1: boolean } {
  return { out: 1n, atX1: x === 1n };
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

/** Lightweight seal digest of bytes (axiom 1 demo). */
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

/** Soft Silicon SphinxHash fold — mirrors sphinx_hash.sv (axiom 8). */
export function sphinxFold(seed: bigint, block: bigint): bigint {
  const mask = (1n << 64n) - 1n;
  let d = (seed * BigInt("0xc2b2ae3d27d4eb4f")) & mask;
  d ^= (block + BigInt("0x165667b19e3779f9")) & mask;
  d ^= (seed << 13n) & mask;
  return d & mask;
}

/** Three pillars of the Quantum AI superpower thesis (see docs/AETHERION-QUANTUM-AI-SUPERPOWER.md). */
export const QUANTUM_AI_PILLARS = [
  {
    id: "quantum-class",
    name: "Quantum-class compute",
    stack: "EP fabric · NH skin memory · octonion ALU",
    beat: "Annealers sample — AQAI braids topology and seals the result",
    honesty: "Design / Soft Silicon — not room-temperature qubits",
  },
  {
    id: "sealed-cognition",
    name: "Sealed cognition",
    stack: "CAD.SEAL · Proof-of-Memory · homomorphic commit",
    beat: "GPUs emit tokens — AQAI proves every inference class",
    honesty: "Live on Caduceus product today",
  },
  {
    id: "soft-hard",
    name: "Soft→Hard sovereignty",
    stack: "G0 Soft Silicon → FPGA → MPW → SOVEREIGN",
    beat: "Adopt Caduceus API now; die must match the binary",
    honesty: "G0 live · G1–G6 fail-closed gates",
  },
] as const;

/** World domination thesis — markets + honest gate stages (G0–G6). */
export const WORLD_DOMINANCE_THESIS = {
  tagline: "Verified Cognition + quantum-class physics + Caduceus control plane",
  markets: [
    { id: "ai", name: "AI market", wedge: "Sealed oracles · audit AI · agent economies" },
    { id: "quantum-class", name: "Quantum-class market", wedge: "EP + octonion + NH — sealed product ISA" },
    { id: "sovereign", name: "Sovereign compute", wedge: "Air-gap · regulated · AQAI-SOVEREIGN" },
  ],
  gates: ["G0 Soft Silicon", "G1 Entity", "G2 FPGA", "G3 PDK", "G4 MPW", "G5 LOIs", "G6 Scale"],
  manifestoPath: "/docs/AETHERION-QUANTUM-AI-SUPERPOWER.md",
  honestyRails: [
    "No fabricated die or shipping quantum computer claim",
    "No FLOPs superiority as primary win",
    "Quantum-class = EP / octonion / NH architecture",
  ],
} as const;

/** Category domination index from scorecard (AQAI vs best rival on non-FLOP axes). */
export function dominationIndex(): {
  aqai: number;
  bestRival: number;
  margin: number;
  lines: string[];
} {
  let aqai = 0;
  let rival = 0;
  const lines: string[] = [];
  for (const row of CAPABILITY_SCORECARD) {
    if (row.axis === "Dense matmul FLOPs") continue; // not the category win
    const r = Math.max(row.gpu, row.tpu, row.neuro);
    aqai += row.aqai;
    rival += r;
    lines.push(`${row.axis.padEnd(28)} AQAI ${row.aqai}/10  rival ${r}/10`);
  }
  return { aqai, bestRival: rival, margin: aqai - rival, lines };
}

/** Superpower index — same category scorecard, framed for Quantum AI positioning. */
export function superpowerIndex(): ReturnType<typeof dominationIndex> & {
  pillars: typeof QUANTUM_AI_PILLARS;
  thesis: typeof WORLD_DOMINANCE_THESIS;
} {
  const base = dominationIndex();
  return {
    ...base,
    pillars: QUANTUM_AI_PILLARS,
    thesis: WORLD_DOMINANCE_THESIS,
    lines: [
      "QUANTUM AI SUPERPOWER INDEX (excludes dense matmul)",
      ...base.lines,
      `AQAI total ${base.aqai}  ·  best rival ${base.bestRival}  ·  margin +${base.margin}`,
      "Win truth budgets — not the FLOPs chart.",
    ],
  };
}

/** Alias for UI panels that label the scorecard as superpower index. */
export const SUPERPOWER_INDEX = {
  label: "Quantum AI superpower index",
  excludesAxis: "Dense matmul FLOPs",
  compute: superpowerIndex,
} as const;

export const SAMPLE_PROGRAM = [
  { label: "CAD.BRAID r1, r2, r3", word: () => encodeCadR(0x01, 1, 2, 3) },
  { label: "CAD.OCT r4, r1, r2", word: () => encodeCadR(0x07, 4, 1, 2) },
  { label: "CAD.SKIN r5, r4", word: () => encodeCadR(0x08, 5, 4, 0) },
  { label: "CAD.EP r6, r7, r8", word: () => encodeCadR(0x09, 6, 7, 8) },
  { label: "CAD.POM r9, r5", word: () => encodeCadR(0x0a, 9, 5, 0) },
  { label: "CAD.SPHINX r10, r9, r1", word: () => encodeCadR(0x0c, 10, 9, 1) },
  { label: "CAD.UNITY r16, r1", word: () => encodeCadR(0x10, 16, 1, 0) },
  { label: "CAD.SCHNORR r14, r12, r13", word: () => encodeCadR(0x11, 14, 12, 13) },
  { label: "CAD.SEAL r12, r8, r9", word: () => encodeCadR(0x03, 12, 8, 9) },
  { label: "CAD.COMMIT r11, r12", word: () => encodeCadR(0x0e, 11, 12, 0) },
  { label: "CAD.VERIFY r13, r12, r9", word: () => encodeCadR(0x0b, 13, 12, 9) },
  { label: "HALT", word: () => encodeCadR(0x0f, 0, 0, 0) },
] as const;
