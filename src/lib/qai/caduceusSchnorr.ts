/**
 * Caduceus CryptoX z Tetra — advanced BIP340 Schnorr for AQAI seal IOC.
 *
 * Soft Silicon lane for /chipset: BIP340 verify, batch verify, MuSig hooks,
 * Taproot x-only compatibility, Tetra-PoW attestation binding.
 *
 * Design/simulation — not a tape-out crypto accelerator claim.
 */

import { Point, hashes, schnorr, utils } from "@noble/secp256k1";
import { sha256 } from "@noble/hashes/sha2.js";
import { hmac } from "@noble/hashes/hmac.js";
import { encodeCadR, sealDigest } from "./qaiChipset";
import { SECP256K1_N } from "../eipConformance";
import { TETRA_CHAIN, TETRA_TICK } from "../tetraPow";

// Wire noble secp256k1 hash providers (required for sync Schnorr).
hashes.sha256 = sha256;
hashes.hmacSha256 = (key, msg) => hmac(sha256, key, msg);

export const CADUCEUS_SCHNORR_SPEC =
  "Caduceus CryptoX z Tetra Schnorr — BIP340 secp256k1, x-only pubkeys, batch + MuSig hooks, Taproot tweak lane, Tetra-PoW attestation bind.";

export const SCHNORR_SIG_LEN = 64;
export const SCHNORR_PK_LEN = 32;
export const CAD_SCHNORR_FUN = 0x11;

export type SchnorrKeypair = {
  secretKey: Uint8Array;
  publicKey: Uint8Array;
};

export type SchnorrSignature = {
  bytes: Uint8Array;
  r: Uint8Array;
  s: Uint8Array;
};

export type TetraAttestation = {
  chain: typeof TETRA_CHAIN;
  tick: typeof TETRA_TICK;
  blockHash: string;
  dualCommitment: string;
  message: Uint8Array;
  signature: SchnorrSignature;
  publicKey: Uint8Array;
};

export type MuSigSession = {
  /** Aggregated x-only pubkey (32 bytes). */
  aggregatedPubkey: Uint8Array;
  /** Key aggregation coefficient map (hex pubkey → scalar). */
  coefficients: Map<string, bigint>;
  /** Partial s values before combine (hex). */
  partialSigs: string[];
};

export type BatchVerifyResult = {
  ok: boolean;
  count: number;
  failedAt: number | null;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array {
  const h = hex.replace(/^0x/i, "");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const len = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function modN(x: bigint): bigint {
  const r = x % SECP256K1_N;
  return r >= 0n ? r : r + SECP256K1_N;
}

function bytesToBigIntBE(bytes: Uint8Array): bigint {
  let v = 0n;
  for (const b of bytes) v = (v << 8n) + BigInt(b);
  return v;
}

function bigIntTo32Bytes(n: bigint): Uint8Array {
  const out = new Uint8Array(32);
  let x = modN(n);
  for (let i = 31; i >= 0; i--) {
    out[i] = Number(x & 0xffn);
    x >>= 8n;
  }
  return out;
}

/** Fixed-width guard — chip lanes expect 32/64-byte operands. */
export function assertFixedWidth(label: string, bytes: Uint8Array, width: 32 | 64): void {
  if (bytes.length !== width) {
    throw new Error(`${label}: expected ${width} bytes, got ${bytes.length}`);
  }
}

/** BIP340 tagged hash — `SHA256(SHA256(tag)||SHA256(tag)||msg...)`. */
export function taggedHash(tag: string, ...messages: Uint8Array[]): Uint8Array {
  const tagBytes = utf8(tag);
  const tagH = sha256(tagBytes);
  return sha256(concat(tagH, tagH, ...messages));
}

/** Taproot tagged tweak hash (BIP341). */
export function taprootTaggedHash(tag: string, msg: Uint8Array): Uint8Array {
  return taggedHash(`TapSighash/${tag}`, msg);
}

/** Lift x-only BIP340 pubkey/signature-x to affine point (even y). */
export function liftXOnly(xOnly: Uint8Array): Point {
  assertFixedWidth("x-only", xOnly, 32);
  const xHex = toHex(xOnly);
  for (const prefix of ["02", "03"]) {
    try {
      const p = Point.fromHex(prefix + xHex);
      const { y } = p.toAffine();
      if (y % 2n === 0n) return p;
    } catch {
      /* try next parity */
    }
  }
  throw new Error("caduceusSchnorr: invalid x-only coordinate");
}

/** Deterministic lab key from seed (NOT for production entropy). */
export function deriveSchnorrKeypair(seed: string): SchnorrKeypair {
  const secretKey = sha256(utf8(`caduceus-cryptox-z-tetra:${seed}`));
  const publicKey = schnorr.getPublicKey(secretKey);
  return { secretKey, publicKey };
}

export function parseSchnorrSignature(sig: Uint8Array): SchnorrSignature {
  assertFixedWidth("signature", sig, 64);
  return { bytes: sig, r: sig.slice(0, 32), s: sig.slice(32) };
}

/** BIP340 sign — message is already the 32-byte digest when `prehash=false` path is used via caller. */
export function signSchnorr(message: Uint8Array, secretKey: Uint8Array, auxRand?: Uint8Array): SchnorrSignature {
  assertFixedWidth("secretKey", secretKey, 32);
  const sigBytes = auxRand
    ? schnorr.sign(message, secretKey, auxRand)
    : schnorr.sign(message, secretKey);
  return parseSchnorrSignature(sigBytes);
}

export function verifySchnorr(message: Uint8Array, signature: Uint8Array, publicKey: Uint8Array): boolean {
  assertFixedWidth("publicKey", publicKey, 32);
  assertFixedWidth("signature", signature, 64);
  return schnorr.verify(signature, message, publicKey);
}

/** BIP340 challenge e = int(taggedHash("BIP0340/challenge", r||P||m)) mod n. */
export function schnorrChallenge(r: Uint8Array, pubkey: Uint8Array, message: Uint8Array): bigint {
  assertFixedWidth("r", r, 32);
  assertFixedWidth("pubkey", pubkey, 32);
  return modN(bytesToBigIntBE(taggedHash("BIP0340/challenge", r, pubkey, message)));
}

/**
 * Batch Schnorr verify — random linear combination (Mueller-style).
 * Falls back to single verify when count === 1.
 */
export function batchVerifySchnorr(
  entries: ReadonlyArray<{ message: Uint8Array; signature: Uint8Array; publicKey: Uint8Array }>,
): BatchVerifyResult {
  if (entries.length === 0) return { ok: true, count: 0, failedAt: null };
  if (entries.length === 1) {
    const e = entries[0]!;
    const ok = verifySchnorr(e.message, e.signature, e.publicKey);
    return { ok, count: 1, failedAt: ok ? null : 0 };
  }

  const coeffs: bigint[] = entries.map((entry, i) => {
    if (i === entries.length - 1) return 1n;
    const h = sha256(concat(utf8("caduceus-batch"), entry.signature, entry.publicKey, entry.message));
    const c = bytesToBigIntBE(h);
    return c === 0n ? 1n : c;
  });

  let acc = Point.ZERO;
  for (let i = 0; i < entries.length; i++) {
    const { message, signature, publicKey } = entries[i]!;
    const { r, s } = parseSchnorrSignature(signature);
    const e = schnorrChallenge(r, publicKey, message);
    const Ri = liftXOnly(r);
    const Pi = liftXOnly(publicKey);
    const term = Ri.add(Pi.multiply(e)).multiply(coeffs[i]!);
    const lhs = Point.BASE.multiply(modN(bytesToBigIntBE(s) * coeffs[i]!));
    acc = acc.add(lhs.subtract(term));
  }

  const ok = acc.equals(Point.ZERO);
  if (ok) return { ok: true, count: entries.length, failedAt: null };

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]!;
    if (!verifySchnorr(e.message, e.signature, e.publicKey)) {
      return { ok: false, count: entries.length, failedAt: i };
    }
  }
  return { ok: false, count: entries.length, failedAt: null };
}

/** MuSig-style key aggregation coefficient a_i = H(L || P_i) with L = H(concat P). */
export function musigCoefficients(pubkeys: Uint8Array[]): Map<string, bigint> {
  for (const pk of pubkeys) assertFixedWidth("pubkey", pk, 32);
  const keyConcat = concat(...pubkeys);
  const L = sha256(keyConcat);
  const map = new Map<string, bigint>();
  for (const pk of pubkeys) {
    const key = toHex(pk);
    map.set(key, modN(bytesToBigIntBE(sha256(concat(L, pk)))));
  }
  return map;
}

/** Aggregate x-only MuSig pubkey Σ a_i · P_i. */
export function musigAggregatePubkey(pubkeys: Uint8Array[]): Uint8Array {
  if (pubkeys.length === 0) throw new Error("musigAggregatePubkey: empty");
  const coeffs = musigCoefficients(pubkeys);
  let agg = Point.ZERO;
  for (const pk of pubkeys) {
    const a = coeffs.get(toHex(pk))!;
    agg = agg.add(liftXOnly(pk).multiply(a));
  }
  const { x } = agg.assertValidity().toAffine();
  return bigIntTo32Bytes(x);
}

/** Hook: register partial s (hex) for later combine. */
export function musigRegisterPartial(session: MuSigSession, partialS: string): MuSigSession {
  return { ...session, partialSigs: [...session.partialSigs, partialS.replace(/^0x/i, "")] };
}

/** Hook: combine partial s scalars mod n (demo aggregator — production needs nonce binding). */
export function musigCombinePartials(session: MuSigSession): Uint8Array {
  if (session.partialSigs.length === 0) throw new Error("musigCombinePartials: no partials");
  let sum = 0n;
  for (const hex of session.partialSigs) {
    sum = modN(sum + bytesToBigIntBE(fromHex(hex.padStart(64, "0").slice(-64))));
  }
  return bigIntTo32Bytes(sum);
}

/** Taproot output key: internalKey + taggedHash(TapTweak, internalKey||merkleRoot)·G (even y). */
export function taprootTweakPubkey(internalKey: Uint8Array, merkleRoot = new Uint8Array(32)): Uint8Array {
  assertFixedWidth("internalKey", internalKey, 32);
  assertFixedWidth("merkleRoot", merkleRoot, 32);
  const tweak = bytesToBigIntBE(taggedHash("TapTweak", internalKey, merkleRoot));
  if (tweak >= SECP256K1_N) throw new Error("taprootTweakPubkey: tweak ≥ n");
  let Q = liftXOnly(internalKey).add(Point.BASE.multiply(tweak));
  let { x, y } = Q.assertValidity().toAffine();
  if (y % 2n !== 0n) {
    Q = Q.negate();
    ({ x, y } = Q.toAffine());
  }
  if (y % 2n !== 0n) throw new Error("taprootTweakPubkey: non-canonical y");
  return bigIntTo32Bytes(x);
}

/** Bind Caduceus seal digest into a 32-byte Schnorr message. */
export async function caduceusSealMessage(sealPayload: string, anchor = "caduceus.seal.v1"): Promise<Uint8Array> {
  const digest = await sealDigest(`${anchor}:${sealPayload}`);
  return fromHex(digest);
}

/** Tetra-PoW attestation message: dual-secp commitment + block hash. */
export function tetraAttestationMessage(blockHash: string, dualCommitment: string): Uint8Array {
  return sha256(utf8(`tetra-pow|${TETRA_CHAIN}|${blockHash}|${dualCommitment}`));
}

/** Sign Tetra-PoW miner attestation with a deterministic lab key. */
export function signTetraAttestation(params: {
  seed: string;
  blockHash: string;
  dualCommitment: string;
}): TetraAttestation {
  const { secretKey, publicKey } = deriveSchnorrKeypair(params.seed);
  const message = tetraAttestationMessage(params.blockHash, params.dualCommitment);
  const signature = signSchnorr(message, secretKey);
  return {
    chain: TETRA_CHAIN,
    tick: TETRA_TICK,
    blockHash: params.blockHash,
    dualCommitment: params.dualCommitment,
    message,
    signature,
    publicKey,
  };
}

/** Soft Silicon Schnorr gate — mirrors caduceus_schnorr.sv (verify → 0/1). */
export function schnorrGate(message: Uint8Array, signature: Uint8Array, publicKey: Uint8Array): bigint {
  return verifySchnorr(message, signature, publicKey) ? 1n : 0n;
}

/** Start MuSig session from participant pubkeys. */
export function musigStartSession(pubkeys: Uint8Array[]): MuSigSession {
  return {
    aggregatedPubkey: musigAggregatePubkey(pubkeys),
    coefficients: musigCoefficients(pubkeys),
    partialSigs: [],
  };
}

/** Trace lines for /chipset → Run Caduceus Schnorr. */
export async function caduceusSchnorrTraceLines(seed = "aqai-chipset-lab"): Promise<string[]> {
  const instr = encodeCadR(CAD_SCHNORR_FUN, 14, 12, 13);
  const kp = deriveSchnorrKeypair(seed);
  const sealMsg = await caduceusSealMessage(`${seed}:tetra-bind`);
  const sig = signSchnorr(sealMsg, kp.secretKey, sha256(utf8(`aux:${seed}`)));
  const ok = verifySchnorr(sealMsg, sig.bytes, kp.publicKey);

  const kp2 = deriveSchnorrKeypair(`${seed}:musig-b`);
  const session = musigStartSession([kp.publicKey, kp2.publicKey]);
  const partialA = signSchnorr(sealMsg, kp.secretKey, sha256(utf8(`aux:${seed}:a`))).s;
  const partialB = signSchnorr(sealMsg, kp2.secretKey, sha256(utf8(`aux:${seed}:b`))).s;
  const combined = musigCombinePartials(
    musigRegisterPartial(musigRegisterPartial(session, toHex(partialA)), toHex(partialB)),
  );

  const tweaked = taprootTweakPubkey(kp.publicKey);
  const batch = batchVerifySchnorr([
    { message: sealMsg, signature: sig.bytes, publicKey: kp.publicKey },
    {
      message: sealMsg,
      signature: signSchnorr(sealMsg, kp2.secretKey, sha256(utf8(`aux:${seed}:batch`))).bytes,
      publicKey: kp2.publicKey,
    },
  ]);

  const att = signTetraAttestation({
    seed,
    blockHash: toHex(sha256(utf8(`${seed}:block`))),
    dualCommitment: toHex(sha256(utf8(`${seed}:dual`))),
  });

  return [
    "CADUCEUS CRYPTOX Z TETRA — advanced Schnorr (BIP340 secp256k1)",
    CADUCEUS_SCHNORR_SPEC,
    "[simulated] AQAI CryptoX lane — Soft Silicon + RTL stub",
    "",
    "── ISA ──",
    `CAD.SCHNORR encode 0x${instr.toString(16).padStart(8, "0")} fun=0x${CAD_SCHNORR_FUN.toString(16)}`,
    "semantics: rs1=msg ptr · rs2=sig||pk ptr · rd ← verify (0|1)",
    "",
    "── BIP340 sign / verify ──",
    `x-only pubkey ${toHex(kp.publicKey).slice(0, 16)}…`,
    `signature r ${toHex(sig.r).slice(0, 16)}…`,
    `verify seal-bound msg → ${ok ? "OK" : "FAIL"}`,
    "",
    "── batch verify ──",
    `entries ${batch.count} · ok=${batch.ok}${batch.failedAt != null ? ` · failed@${batch.failedAt}` : ""}`,
    "",
    "── MuSig hooks ──",
    `aggregated pk ${toHex(session.aggregatedPubkey).slice(0, 16)}…`,
    `partials ${session.partialSigs.length + 2} · combined s ${toHex(combined).slice(0, 16)}…`,
    "",
    "── Taproot tweak ──",
    `tweaked output key ${toHex(tweaked).slice(0, 16)}… (x-only, even y)`,
    "",
    "── Tetra-PoW attestation ──",
    `chain ${att.chain} · tick ${att.tick}`,
    `block ${att.blockHash.slice(0, 24)}…`,
    `dual commitment ${att.dualCommitment.slice(0, 16)}…`,
    `attestation verify ${verifySchnorr(att.message, att.signature.bytes, att.publicKey) ? "OK" : "FAIL"}`,
    "",
    "── pipeline ──",
    "CAD.SEAL → CAD.SCHNORR → CAD.VERIFY → seal_ioc",
    "",
    `seal message sha-256 ${toHex(sealMsg).slice(0, 32)}…`,
    `chip lane fixed-width: pk=${SCHNORR_PK_LEN}B sig=${SCHNORR_SIG_LEN}B`,
  ];
}

/** Re-export noble utils for tests that need fresh keys. */
export const schnorrUtils = utils;
