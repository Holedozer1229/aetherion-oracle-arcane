/**
 * Tetra Grover — private-key search simulation lane for AQAI CryptoX.
 *
 * Grover's algorithm framework (oracle + diffusion, O(√N) search complexity in
 * the ideal model). Chip-oriented qubit register + oracle predicate + Tetra-PoW
 * attestation binding.
 *
 * Honesty: lab simulation for small key bit-widths only. Real 256-bit secp256k1
 * keyspace is infeasible — not a Bitcoin mainnet key cracker.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { encodeCadR, sealDigest } from "./qaiChipset";
import { TETRA_CHAIN, TETRA_TICK, tetraHash } from "../tetraPow";

export const TETRA_GROVER_SPEC =
  "Tetra Grover — oracle+diffusion search lane, qubit register model, Tetra-PoW attestation bind. Lab ≤12 key bits; 256-bit secp256k1 infeasible.";

/** Paradigm ISA fun code — CAD.GROVER */
export const CAD_GROVER_FUN = 0x12;

/** Hard cap for /chipset lab — 2^12 = 4096 candidates max. */
export const MAX_LAB_KEY_BITS = 12;

/** secp256k1 scalar width — documented for honesty rails, not lab-searchable. */
export const SECP256K1_KEY_BITS = 256;

export type QubitRegister = {
  qubits: number;
  dimension: number;
  amplitudes: Float64Array;
};

export type KeyPredicate = (candidate: bigint) => boolean;

export type GroverSearchParams = {
  keyBits: number;
  predicate: KeyPredicate;
  iterations?: number;
};

export type GroverSearchResult = {
  keyBits: number;
  dimension: number;
  iterations: number;
  optimalIterations: number;
  foundKey: bigint | null;
  successProbability: number;
  classicalQueries: number;
  groverQueries: number;
  complexityNote: string;
};

export type TetraGroverAttestation = {
  chain: typeof TETRA_CHAIN;
  tick: typeof TETRA_TICK;
  tipHash: string;
  sealDigest: string;
  keyBits: number;
  foundKey: bigint | null;
  message: Uint8Array;
  messageHex: string;
};

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function assertLabBits(keyBits: number): void {
  if (!Number.isInteger(keyBits) || keyBits < 1 || keyBits > MAX_LAB_KEY_BITS) {
    throw new Error(`tetraGrover: keyBits must be 1..${MAX_LAB_KEY_BITS}, got ${keyBits}`);
  }
}

export function optimalGroverIterations(dimension: number): number {
  if (dimension <= 1) return 0;
  return Math.max(1, Math.floor((Math.PI / 4) * Math.sqrt(dimension)));
}

export function initQubitRegister(qubits: number): QubitRegister {
  assertLabBits(qubits);
  const dimension = 1 << qubits;
  const amplitudes = new Float64Array(dimension);
  const amp = 1 / Math.sqrt(dimension);
  amplitudes.fill(amp);
  return { qubits, dimension, amplitudes };
}

export function groverOracle(reg: QubitRegister, predicate: KeyPredicate): number {
  const mask = BigInt(reg.dimension - 1);
  let marked = 0;
  for (let i = 0; i < reg.dimension; i++) {
    const candidate = BigInt(i) & mask;
    if (predicate(candidate)) {
      reg.amplitudes[i] *= -1;
      marked++;
    }
  }
  return marked;
}

export function groverDiffusion(reg: QubitRegister): void {
  const { amplitudes, dimension } = reg;
  let sum = 0;
  for (let i = 0; i < dimension; i++) sum += amplitudes[i];
  const mean = sum / dimension;
  for (let i = 0; i < dimension; i++) amplitudes[i] = 2 * mean - amplitudes[i];
}

export function measurementProbabilities(reg: QubitRegister): Float64Array {
  const probs = new Float64Array(reg.dimension);
  for (let i = 0; i < reg.dimension; i++) {
    const a = reg.amplitudes[i];
    probs[i] = a * a;
  }
  return probs;
}

export function measureRegister(reg: QubitRegister): bigint {
  const probs = measurementProbabilities(reg);
  let best = 0;
  for (let i = 1; i < probs.length; i++) {
    if (probs[i] > probs[best]) best = i;
  }
  return BigInt(best);
}

export function successProbability(reg: QubitRegister, predicate: KeyPredicate): number {
  const mask = BigInt(reg.dimension - 1);
  let p = 0;
  for (let i = 0; i < reg.dimension; i++) {
    if (predicate(BigInt(i) & mask)) {
      const a = reg.amplitudes[i];
      p += a * a;
    }
  }
  return p;
}

export function groverStep(reg: QubitRegister, predicate: KeyPredicate): void {
  groverOracle(reg, predicate);
  groverDiffusion(reg);
}

export function groverSearch(params: GroverSearchParams): GroverSearchResult {
  const { keyBits, predicate } = params;
  assertLabBits(keyBits);
  const dimension = 1 << keyBits;
  const optimal = optimalGroverIterations(dimension);
  const iterations = params.iterations ?? optimal;
  const reg = initQubitRegister(keyBits);

  for (let r = 0; r < iterations; r++) groverStep(reg, predicate);

  const foundKey = measureRegister(reg);
  const mask = (1n << BigInt(keyBits)) - 1n;
  const candidate = foundKey & mask;
  const ok = predicate(candidate);
  const pSuccess = successProbability(reg, predicate);

  return {
    keyBits,
    dimension,
    iterations,
    optimalIterations: optimal,
    foundKey: ok ? candidate : null,
    successProbability: pSuccess,
    classicalQueries: dimension,
    groverQueries: iterations,
    complexityNote:
      keyBits <= MAX_LAB_KEY_BITS
        ? `Lab O(√N) demo: N=2^${keyBits}=${dimension}, ~${optimal} oracle calls vs ${dimension} classical`
        : `Infeasible: 2^${SECP256K1_KEY_BITS} secp256k1 space — not searchable in lab or on real hardware today`,
  };
}

export function labPubkeyFromScalar(scalar: bigint, keyBits: number): Uint8Array {
  assertLabBits(keyBits);
  const mask = (1n << BigInt(keyBits)) - 1n;
  const k = scalar & mask;
  return sha256(utf8(`tetra-grover-lab:${keyBits}:${k.toString(16)}`));
}

export function pubkeyMatchPredicate(targetPubkey: Uint8Array, keyBits: number): KeyPredicate {
  assertLabBits(keyBits);
  if (targetPubkey.length !== 32) throw new Error("pubkeyMatchPredicate: expected 32-byte target");
  const targetHex = toHex(targetPubkey);
  return (candidate) => toHex(labPubkeyFromScalar(candidate, keyBits)) === targetHex;
}

export function deriveLabTargetKey(seed: string, keyBits: number): bigint {
  assertLabBits(keyBits);
  const h = sha256(utf8(`tetra-grover-target:${seed}:${keyBits}`));
  let v = 0n;
  for (let i = 0; i < 8; i++) v = (v << 8n) + BigInt(h[i]!);
  const mask = (1n << BigInt(keyBits)) - 1n;
  return v & mask;
}

export function groverLabKeySearch(seed: string, keyBits: number): GroverSearchResult & {
  targetKey: bigint;
  targetPubkey: Uint8Array;
} {
  const targetKey = deriveLabTargetKey(seed, keyBits);
  const targetPubkey = labPubkeyFromScalar(targetKey, keyBits);
  const predicate = pubkeyMatchPredicate(targetPubkey, keyBits);
  const result = groverSearch({ keyBits, predicate });
  return { ...result, targetKey, targetPubkey };
}

export function tetraGroverTipHash(seed: string, height = 0): string {
  const preimage = utf8(`tetra-grover|${TETRA_CHAIN}|${seed}|h${height}`);
  return toHex(tetraHash(preimage));
}

export function tetraGroverAttestationMessage(params: {
  tipHash: string;
  sealDigest: string;
  keyBits: number;
  foundKey: bigint | null;
}): Uint8Array {
  const keyPart = params.foundKey != null ? params.foundKey.toString(16) : "null";
  return sha256(
    utf8(
      `tetra-grover|${TETRA_CHAIN}|${params.tipHash}|${params.sealDigest}|bits=${params.keyBits}|key=${keyPart}`,
    ),
  );
}

export async function buildTetraGroverAttestation(
  seed: string,
  keyBits: number,
  search: GroverSearchResult,
): Promise<TetraGroverAttestation> {
  const tipHash = tetraGroverTipHash(seed);
  const seal = await sealDigest(`tetra-grover:${seed}:${keyBits}:${search.foundKey ?? "miss"}`);
  const message = tetraGroverAttestationMessage({
    tipHash,
    sealDigest: seal,
    keyBits,
    foundKey: search.foundKey,
  });
  return {
    chain: TETRA_CHAIN,
    tick: TETRA_TICK,
    tipHash,
    sealDigest: seal,
    keyBits,
    foundKey: search.foundKey,
    message,
    messageHex: toHex(message),
  };
}

export function groverGate(foundKey: bigint | null, expectedKey: bigint, keyBits: number): bigint {
  if (foundKey == null) return 0n;
  const mask = (1n << BigInt(keyBits)) - 1n;
  return (foundKey & mask) === (expectedKey & mask) ? 1n : 0n;
}

export function groverHonestyRails(): string[] {
  return [
    "Soft Silicon simulation — not room-temperature fault-tolerant Grover hardware",
    `Lab search capped at ${MAX_LAB_KEY_BITS} key bits (N ≤ ${1 << MAX_LAB_KEY_BITS})`,
    `${SECP256K1_KEY_BITS}-bit secp256k1 / Bitcoin mainnet keys: infeasible (2^128 Grover queries still astronomical)`,
    "Teaching oracle uses SHA-256 lab fingerprint — not full EC point multiply on die",
    "Tetra-PoW attestation binds search receipt to tip hash + Caduceus seal digest",
  ];
}

export async function tetraGroverTraceLines(seed = "aqai-chipset-lab"): Promise<string[]> {
  const keyBits = 8;
  const instr = encodeCadR(CAD_GROVER_FUN, 15, 12, 13);
  const lab = groverLabKeySearch(seed, keyBits);
  const att = await buildTetraGroverAttestation(seed, keyBits, lab);
  const gate = groverGate(lab.foundKey, lab.targetKey, keyBits);
  const rails = groverHonestyRails();

  return [
    "TETRA GROVER — private-key search simulation (oracle + diffusion)",
    TETRA_GROVER_SPEC,
    "[simulated] AQAI CryptoX lane — Soft Silicon + RTL stub",
    "",
    "── honesty rails ──",
    ...rails.map((r) => `· ${r}`),
    "",
    "── ISA ──",
    `CAD.GROVER encode 0x${instr.toString(16).padStart(8, "0")} fun=0x${CAD_GROVER_FUN.toString(16)}`,
    "semantics: rs1=target ptr · rs2=keyBits · rd ← found scalar (0 if miss)",
    "",
    "── qubit register ──",
    `qubits ${keyBits} · Hilbert dim ${lab.dimension}`,
    `optimal iterations ≈ ${lab.optimalIterations} (√N speedup in query model)`,
    `executed ${lab.iterations} oracle+diffusion rounds`,
    "",
    "── oracle predicate ──",
    `target key 0x${lab.targetKey.toString(16)} (seed-derived lab scalar)`,
    `target fingerprint ${toHex(lab.targetPubkey).slice(0, 24)}…`,
    `found key ${lab.foundKey != null ? "0x" + lab.foundKey.toString(16) : "null"}`,
    `success probability ${(lab.successProbability * 100).toFixed(2)}%`,
    `groverGate (RTL parity) → ${gate === 1n ? "OK" : "MISS"}`,
    "",
    "── complexity ──",
    lab.complexityNote,
    `classical brute force ${lab.classicalQueries} queries · Grover ${lab.groverQueries} oracle calls`,
    "",
    "── Tetra-PoW attestation ──",
    `chain ${att.chain} · tick ${att.tick}`,
    `tip hash ${att.tipHash.slice(0, 24)}…`,
    `seal digest ${att.sealDigest.slice(0, 32)}…`,
    `attestation msg ${att.messageHex.slice(0, 32)}…`,
    "",
    "── pipeline ──",
    "CAD.SEAL → CAD.GROVER → CAD.VERIFY → seal_ioc",
    "cross-ref: Caduceus seal · Tetra tip hash · CryptoX z Tetra Schnorr rail",
    "",
    `256-bit note: 2^${SECP256K1_KEY_BITS} space → not a mainnet key cracker`,
  ];
}
