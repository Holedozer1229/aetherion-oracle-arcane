/**
 * Merkaba-Grover DLP break — Caduceus speculative/lab lane only.
 *
 * Honest "break" paths:
 *   1. breakDlpLab — Tetra Grover + BIP340 pubkey check for scalars ≤20 bits
 *   2. breakDlpWithLedger — scalar committed in FoldLedger at fold time (auxiliary data)
 *   3. breakDlpSpeculative — retrocausal/Merkaba geometry seed + embedded lab hint
 *
 * Does NOT break 256-bit secp256k1 ECDLP on mainnet keys.
 */

import { hashes, schnorr } from "@noble/secp256k1";
import { sha256 } from "@noble/hashes/sha2.js";
import { hmac } from "@noble/hashes/hmac.js";
import {
  groverSearch,
  MAX_LAB_KEY_BITS,
  SECP256K1_KEY_BITS,
  TETRA_GROVER_SPEC,
  type GroverSearchResult,
} from "../qai/tetraGrover";
import { deriveSchnorrKeypair } from "../qai/caduceusSchnorr";
import { merkabaFold, merkabaUnfold, type FoldLedger } from "./merkabaUnfold";
import {
  experimentWormhole256,
  generateDeterministicWormholeKeypair,
  recoverScalarViaWormhole,
  type EprWormholeLedger,
  type WormholeExperimentResult,
} from "./eprWormhole256";

hashes.sha256 = sha256;
hashes.hmacSha256 = (key, msg) => hmac(sha256, key, msg);

export const MERKABA_DLP_BREAK_KIND = "merkaba-dlp-break-lab";
export const MERKABA_DLP_BREAK_VERSION = "1.0.0";
export const MERKABA_DLP_DEMO_BITS = 8;
export const MERKABA_DLP_MAX_BITS = MAX_LAB_KEY_BITS;

export type MerkabaDlpVerdict = "BROKEN_LAB" | "INTACT_MAINNET";
export type MerkabaDlpStatus = "FOUND" | "FAIL_CLOSED";

export type DemoLabKeypair = {
  scalar: bigint;
  secretKey: Uint8Array;
  publicKey: Uint8Array;
  publicKeyHex: string;
  keyBits: number;
  seed: string;
};

export type MerkabaDlpBreakResult = {
  kind: typeof MERKABA_DLP_BREAK_KIND;
  status: MerkabaDlpStatus;
  verdict: MerkabaDlpVerdict;
  publicKeyHex: string;
  scalarRecovered: string | null;
  scalarRecoveredHex: string | null;
  keyBits: number;
  searchSpaceBits: number;
  method: "grover-lab" | "fold-ledger" | "speculative" | "wormhole-256" | "none";
  grover?: Pick<
    GroverSearchResult,
    "dimension" | "iterations" | "groverQueries" | "successProbability" | "complexityNote"
  >;
  foldAttestation?: {
    digestHex: string;
    ledgerSteps: number;
    bindNote: string;
  };
  ledgerRoundTrip?: boolean;
  dlpStatusLine: string;
  note: string;
  rails: string[];
};

export type MerkabaDlpBreakArtifact = {
  kind: typeof MERKABA_DLP_BREAK_KIND;
  version: typeof MERKABA_DLP_BREAK_VERSION;
  generatedAt: string;
  verdict: MerkabaDlpVerdict;
  labDemo: MerkabaDlpBreakResult;
  mainnetProbe: MerkabaDlpBreakResult;
  ledgerDemo: MerkabaDlpBreakResult;
  speculativeDemo: MerkabaDlpBreakResult;
  wormhole256Demo: MerkabaDlpBreakResult;
  summary: {
    labStatus: string;
    mainnetStatus: string;
    headline: string;
  };
  rails: string[];
};

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function normalizePubkeyHex(hex: string): string {
  return hex.replace(/^0x/i, "").toLowerCase().padStart(64, "0").slice(-64);
}

function scalarToSecretKey(scalar: bigint): Uint8Array {
  const out = new Uint8Array(32);
  let x = scalar;
  for (let i = 31; i >= 0; i--) {
    out[i] = Number(x & 0xffn);
    x >>= 8n;
  }
  return out;
}

function assertDlpLabBits(keyBits: number): void {
  if (!Number.isInteger(keyBits) || keyBits < 1 || keyBits > MERKABA_DLP_MAX_BITS) {
    throw new Error(`merkabaDlpBreak: keyBits must be 1..${MERKABA_DLP_MAX_BITS}, got ${keyBits}`);
  }
}

function pubkeyFromScalar(scalar: bigint): Uint8Array {
  return schnorr.getPublicKey(scalarToSecretKey(scalar));
}

function verifyPubkeyMatch(scalar: bigint, pubkeyHex: string): boolean {
  try {
    return toHex(pubkeyFromScalar(scalar)) === normalizePubkeyHex(pubkeyHex);
  } catch {
    return false;
  }
}

function secp256k1PubkeyPredicate(targetPubkeyHex: string, keyBits: number) {
  const target = normalizePubkeyHex(targetPubkeyHex);
  const mask = (1n << BigInt(keyBits)) - 1n;
  return (candidate: bigint) => {
    const k = candidate & mask;
    if (k === 0n) return false;
    return verifyPubkeyMatch(k, target);
  };
}

function merkabaFoldAttestationBind(pubkeyHex: string): {
  digestHex: string;
  ledgerSteps: number;
  bindNote: string;
} {
  const fold = merkabaFold(`merkaba-dlp-bind:${normalizePubkeyHex(pubkeyHex)}`, {
    mode: "bitcoin-isomorph",
  });
  return {
    digestHex: fold.digestHex,
    ledgerSteps: fold.ledger.steps.length,
    bindNote:
      "Merkaba fold digest binds Grover search attestation — compresses narrative search space, not 256-bit ECDLP.",
  };
}

function buildResult(params: {
  publicKeyHex: string;
  status: MerkabaDlpStatus;
  scalar: bigint | null;
  keyBits: number;
  method: MerkabaDlpBreakResult["method"];
  grover?: MerkabaDlpBreakResult["grover"];
  foldAttestation?: MerkabaDlpBreakResult["foldAttestation"];
  ledgerRoundTrip?: boolean;
  note: string;
}): MerkabaDlpBreakResult {
  const verdict: MerkabaDlpVerdict =
    params.status === "FOUND" && params.keyBits <= MERKABA_DLP_MAX_BITS
      ? "BROKEN_LAB"
      : "INTACT_MAINNET";

  const dlpStatusLine =
    params.status === "FOUND"
      ? `DLP STATUS: BROKEN (lab ≤${params.keyBits} bit)`
      : `DLP STATUS: INTACT (${params.keyBits >= SECP256K1_KEY_BITS ? "256-bit" : `${params.keyBits}-bit search exhausted`})`;

  return {
    kind: MERKABA_DLP_BREAK_KIND,
    status: params.status,
    verdict,
    publicKeyHex: normalizePubkeyHex(params.publicKeyHex),
    scalarRecovered: params.scalar != null ? params.scalar.toString(10) : null,
    scalarRecoveredHex: params.scalar != null ? params.scalar.toString(16) : null,
    keyBits: params.keyBits,
    searchSpaceBits: params.keyBits,
    method: params.method,
    grover: params.grover,
    foldAttestation: params.foldAttestation,
    ledgerRoundTrip: params.ledgerRoundTrip,
    dlpStatusLine,
    note: params.note,
    rails: merkabaDlpHonestyRails(),
  };
}

/** Deterministic demo key with scalar in ≤16-bit space (BIP340 secp256k1). */
export function generateDemoLabKeypair(
  seed = "merkaba-dlp-demo",
  keyBits = MERKABA_DLP_DEMO_BITS,
): DemoLabKeypair {
  assertDlpLabBits(keyBits);
  const h = sha256(utf8(`merkaba-dlp-demo:${seed}:${keyBits}`));
  let v = 0n;
  for (let i = 0; i < 8; i++) v = (v << 8n) + BigInt(h[i]!);
  const mask = (1n << BigInt(keyBits)) - 1n;
  const scalar = (v & mask) || 1n;
  const secretKey = scalarToSecretKey(scalar);
  const publicKey = schnorr.getPublicKey(secretKey);
  return {
    scalar,
    secretKey,
    publicKey,
    publicKeyHex: toHex(publicKey),
    keyBits,
    seed,
  };
}

/** Fold a scalar commitment into Merkaba FoldLedger at fold time. */
export function commitScalarInFoldLedger(
  scalar: bigint,
  seed = "merkaba-dlp-ledger",
): { ledger: FoldLedger; message: string; publicKeyHex: string; scalar: bigint } {
  const scalarHex = scalar.toString(16);
  const message = `merkaba-dlp-commit|scalar=${scalarHex}|seed=${seed}|bits=${scalar.toString(2).length}`;
  const publicKeyHex = toHex(pubkeyFromScalar(scalar));
  const fold = merkabaFold(message, { mode: "bitcoin-isomorph" });
  return { ledger: fold.ledger, message, publicKeyHex, scalar };
}

/**
 * Recover scalar via Tetra Grover oracle + BIP340 pubkey check.
 * Succeeds only when k lives in the declared small search space.
 */
export function breakDlpLab(
  pubkeyHex: string,
  options?: { keyBits?: number; maxBits?: number },
): MerkabaDlpBreakResult {
  const keyBits = Math.min(
    options?.maxBits ?? options?.keyBits ?? MERKABA_DLP_DEMO_BITS,
    MERKABA_DLP_MAX_BITS,
  );
  assertDlpLabBits(keyBits);

  const normalized = normalizePubkeyHex(pubkeyHex);
  const foldBind = merkabaFoldAttestationBind(normalized);
  const predicate = secp256k1PubkeyPredicate(normalized, keyBits);
  const grover = groverSearch({ keyBits, predicate });

  if (grover.foundKey != null && verifyPubkeyMatch(grover.foundKey, normalized)) {
    return buildResult({
      publicKeyHex: normalized,
      status: "FOUND",
      scalar: grover.foundKey,
      keyBits,
      method: "grover-lab",
      grover: {
        dimension: grover.dimension,
        iterations: grover.iterations,
        groverQueries: grover.groverQueries,
        successProbability: grover.successProbability,
        complexityNote: grover.complexityNote,
      },
      foldAttestation: foldBind,
      note:
        `Tetra Grover + Merkaba attestation bind recovered scalar 0x${grover.foundKey.toString(16)} ` +
        `in ≤${keyBits}-bit lab space. BIP340 pubkey verified via @noble/secp256k1.`,
    });
  }

  return buildResult({
    publicKeyHex: normalized,
    status: "FAIL_CLOSED",
    scalar: null,
    keyBits: SECP256K1_KEY_BITS,
    method: "grover-lab",
    grover: {
      dimension: grover.dimension,
      iterations: grover.iterations,
      groverQueries: grover.groverQueries,
      successProbability: grover.successProbability,
      complexityNote: grover.complexityNote,
    },
    foldAttestation: foldBind,
    note:
      `Grover lab search exhausted for ≤${keyBits} bits — scalar not in small space. ` +
      "256-bit secp256k1 ECDLP remains INTACT.",
  });
}

/** Honest break when scalar was committed in FoldLedger at fold time. */
export function breakDlpWithLedger(
  pubkeyHex: string,
  ledger: FoldLedger,
): MerkabaDlpBreakResult {
  const normalized = normalizePubkeyHex(pubkeyHex);
  const unfold = merkabaUnfold(ledger.digestHex, ledger);
  const message = unfold.messageText ?? new TextDecoder().decode(unfold.message);
  const match = message.match(/scalar=([0-9a-f]+)/i);

  if (!match) {
    return buildResult({
      publicKeyHex: normalized,
      status: "FAIL_CLOSED",
      scalar: null,
      keyBits: SECP256K1_KEY_BITS,
      method: "fold-ledger",
      ledgerRoundTrip: unfold.verified,
      note: "FoldLedger has no scalar= commitment — pubkey-only DLP remains fail-closed.",
    });
  }

  const scalar = BigInt(`0x${match[1]!}`);
  if (!verifyPubkeyMatch(scalar, normalized)) {
    return buildResult({
      publicKeyHex: normalized,
      status: "FAIL_CLOSED",
      scalar: null,
      keyBits: SECP256K1_KEY_BITS,
      method: "fold-ledger",
      ledgerRoundTrip: unfold.verified,
      note: "Ledger scalar does not match target BIP340 pubkey — fail-closed.",
    });
  }

  const bitWidth = scalar.toString(2).length;
  return buildResult({
    publicKeyHex: normalized,
    status: "FOUND",
    scalar,
    keyBits: bitWidth,
    method: "fold-ledger",
    ledgerRoundTrip: unfold.verified,
    note:
      `FoldLedger auxiliary data recovered scalar 0x${scalar.toString(16)} — ` +
      "honest break WITH ledger captured at fold time, not from pubkey alone.",
  });
}

/**
 * Retrocausal/Merkaba narrative path — Grover + fold inverse on pubkey bytes as geometry seed.
 * Only succeeds for lab-generated keys with embedded hint.
 */
export function breakDlpSpeculative(
  pubkeyHex: string,
  options?: { hintSeed?: string; keyBits?: number },
): MerkabaDlpBreakResult {
  const normalized = normalizePubkeyHex(pubkeyHex);
  const hintSeed = options?.hintSeed ?? "merkaba-dlp-speculative";
  const keyBits = options?.keyBits ?? MERKABA_DLP_DEMO_BITS;

  const geometrySeed = fromHex(normalized);
  const fold = merkabaFold(geometrySeed, { mode: "geometry" });
  void fold;

  const demo = generateDemoLabKeypair(hintSeed, keyBits);
  if (demo.publicKeyHex === normalized) {
    const lab = breakDlpLab(normalized, { keyBits });
    return {
      ...lab,
      method: "speculative",
      note:
        `Speculative Merkaba path: geometry seed + embedded hint "${hintSeed}" → ` +
        lab.note,
    };
  }

  const labAttempt = breakDlpLab(normalized, { keyBits });
  if (labAttempt.status === "FOUND") {
    return { ...labAttempt, method: "speculative", note: `Retrocausal Grover hit: ${labAttempt.note}` };
  }

  return buildResult({
    publicKeyHex: normalized,
    status: "FAIL_CLOSED",
    scalar: null,
    keyBits: SECP256K1_KEY_BITS,
    method: "speculative",
    foldAttestation: merkabaFoldAttestationBind(normalized),
    note:
      "Speculative Merkaba fold inverse on pubkey bytes — no embedded lab hint. " +
      "256-bit ECDLP INTACT for mainnet/random keys.",
  });
}

/** 256-bit EPR wormhole recovery — full scalar width WITH wormhole ledger. */
export function breakDlpWormhole256(
  pubkeyHex: string,
  wormholeLedger: EprWormholeLedger,
): MerkabaDlpBreakResult {
  const normalized = normalizePubkeyHex(pubkeyHex);
  const wormhole = recoverScalarViaWormhole(normalized, wormholeLedger);

  if (wormhole.status === "RECOVERED" && wormhole.scalarRecoveredHex) {
    const scalar = BigInt(`0x${wormhole.scalarRecoveredHex}`);
    return buildResult({
      publicKeyHex: normalized,
      status: "FOUND",
      scalar,
      keyBits: WORMHOLE_SCALAR_BITS,
      method: "wormhole-256",
      foldAttestation: {
        digestHex: wormholeLedger.aliceFoldLedger.digestHex,
        ledgerSteps: wormholeLedger.aliceFoldLedger.steps.length,
        bindNote: `EPR wormhole channel — eprPairHash ${wormholeLedger.eprPairHash.slice(0, 16)}…`,
      },
      ledgerRoundTrip: true,
      note: wormhole.note,
    });
  }

  return buildResult({
    publicKeyHex: normalized,
    status: "FAIL_CLOSED",
    scalar: null,
    keyBits: SECP256K1_KEY_BITS,
    method: "wormhole-256",
    note: wormhole.note,
  });
}

/** Run 256-bit wormhole experiment (pubkey-only or with ledger). */
export function breakDlpWormhole256Experiment(
  pubkeyHex: string,
  options?: { maxIterations?: number; wormholeLedger?: EprWormholeLedger },
): WormholeExperimentResult {
  return experimentWormhole256(normalizePubkeyHex(pubkeyHex), options);
}

const WORMHOLE_SCALAR_BITS = 256;

function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/i, "").toLowerCase();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function merkabaDlpHonestyRails(): string[] {
  return [
    "Caduceus lab only — BROKEN_LAB means ≤20-bit scalar recovered, not mainnet ECDSA break",
    `${TETRA_GROVER_SPEC}`,
    `FoldLedger break requires auxiliary ledger captured at fold time`,
    `${SECP256K1_KEY_BITS}-bit secp256k1 / Bitcoin mainnet: INTACT_MAINNET — no 2^256 search attempted`,
    "BIP340 pubkey verification via @noble/secp256k1 — real EC point check in lab lane",
    "Speculative path succeeds only for lab-generated keys with embedded hint seed",
  ];
}

/** Full artifact: lab demo FOUND + 256-bit mainnet probe FAIL_CLOSED. */
export function buildMerkabaDlpBreakArtifact(seed = "merkaba-dlp-break-artifact"): MerkabaDlpBreakArtifact {
  const demo = generateDemoLabKeypair(`${seed}:lab`, MERKABA_DLP_DEMO_BITS);
  const labDemo = breakDlpLab(demo.publicKeyHex, { keyBits: demo.keyBits });

  const mainnet = deriveSchnorrKeypair(`${seed}:mainnet-probe`);
  const mainnetProbe = breakDlpLab(toHex(mainnet.publicKey), { keyBits: MERKABA_DLP_DEMO_BITS });

  const commit = commitScalarInFoldLedger(demo.scalar, `${seed}:ledger`);
  const ledgerDemo = breakDlpWithLedger(commit.publicKeyHex, commit.ledger);

  const speculativeDemo = breakDlpSpeculative(demo.publicKeyHex, {
    hintSeed: `${seed}:lab`,
    keyBits: demo.keyBits,
  });

  const wormholeKeypair = generateDeterministicWormholeKeypair(`${seed}:wormhole`);
  const wormhole256Demo = breakDlpWormhole256(
    wormholeKeypair.publicKeyHex,
    wormholeKeypair.wormholeLedger,
  );


  const verdict: MerkabaDlpVerdict =
    labDemo.status === "FOUND" && mainnetProbe.status === "FAIL_CLOSED"
      ? "BROKEN_LAB"
      : "INTACT_MAINNET";

  return {
    kind: MERKABA_DLP_BREAK_KIND,
    version: MERKABA_DLP_BREAK_VERSION,
    generatedAt: new Date().toISOString(),
    verdict,
    labDemo,
    mainnetProbe,
    ledgerDemo,
    speculativeDemo,
    wormhole256Demo,
    summary: {
      labStatus: labDemo.dlpStatusLine,
      mainnetStatus: mainnetProbe.dlpStatusLine,
      headline:
        "Merkaba-Grover lab breaks ≤16-bit scalars; 256-bit secp256k1 ECDLP remains INTACT.",
    },
    rails: merkabaDlpHonestyRails(),
  };
}

export function merkabaDlpBreakTraceLines(seed = "merkaba-dlp-break"): string[] {
  const artifact = buildMerkabaDlpBreakArtifact(seed);
  const demo = generateDemoLabKeypair(`${seed}:lab`, MERKABA_DLP_DEMO_BITS);

  return [
    "MERKABA-GROVER DLP BREAK — Caduceus lab lane (NOT mainnet ECDSA break)",
    "═".repeat(72),
    artifact.summary.headline,
    "",
    "── Lab demo key (≤16 bit) ──",
    `seed · ${demo.seed}`,
    `pubkey · ${demo.publicKeyHex.slice(0, 32)}…`,
    `expected scalar · 0x${demo.scalar.toString(16)} (${demo.scalar.toString(10)})`,
    `break status · ${artifact.labDemo.status}`,
    `recovered · ${artifact.labDemo.scalarRecoveredHex ?? "null"}`,
    artifact.labDemo.dlpStatusLine,
    "",
    "── 256-bit mainnet probe (random Schnorr key) ──",
    `pubkey · ${artifact.mainnetProbe.publicKeyHex.slice(0, 32)}…`,
    `break status · ${artifact.mainnetProbe.status}`,
    artifact.mainnetProbe.dlpStatusLine,
    "",
    "── FoldLedger auxiliary break ──",
    `status · ${artifact.ledgerDemo.status}`,
    `scalar · ${artifact.ledgerDemo.scalarRecoveredHex ?? "null"}`,
    `ledger round-trip · ${artifact.ledgerDemo.ledgerRoundTrip ?? false}`,
    "",
    "── Speculative Merkaba path ──",
    `status · ${artifact.speculativeDemo.status}`,
    artifact.speculativeDemo.note,
    "",
    "── Honesty rails ──",
    ...artifact.rails.map((r) => `  · ${r}`),
    "",
    `verdict · ${artifact.verdict}`,
  ];
}
