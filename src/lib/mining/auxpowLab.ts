/**
 * AuxPoW Lab — TypeScript mirror of scalarwaze_auxpow_header.py
 *
 * Parent SHA256d + child aux header + coinbase commitment.
 * Honest learning path — NOT RandomX merge.
 */

import { dualSha256 } from "../sacredGeometry/hexagramSequenceHash";

export const AUXPOW_LAB_KIND = "scalarwaze-auxpow-lab";
export const AUXPOW_LAB_VERSION = "1.0.0";
export const AUX_CHAIN_ID = 0x53415741; // "SAWA"
export const AUX_CHAIN_NAME = "scalarwaze-aux-lab";

export const AUXPOW_LAB_HONESTY =
  "AuxPoW lab: parent SHA256d on Bitcoin/signet header with aux commitment in coinbase. " +
  "Merkaba bitcoin-isomorph is valid parent PoW. Not RandomX. Not Monero merge.";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array {
  const h = hex.replace(/^0x/i, "").toLowerCase();
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function reverse(bytes: Uint8Array): Uint8Array {
  return Uint8Array.from(bytes).reverse();
}

function u32le(n: number): Uint8Array {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n >>> 0, true);
  return b;
}

export function buildAuxpowCommitment(auxHeaderHashBe: Uint8Array, chainId = AUX_CHAIN_ID): Uint8Array {
  const prefix = new TextEncoder().encode("auxpow");
  const id = u32le(chainId);
  return new Uint8Array([...prefix, ...id, ...auxHeaderHashBe]);
}

export function buildAuxHeaderRaw(p: {
  prevHash: string;
  merkleRoot: string;
  timestamp: number;
  bits: number;
  nonce: number;
  version?: number;
}): { raw: Uint8Array; hashHex: string } {
  const raw = new Uint8Array([
    ...u32le(p.version ?? 1),
    ...reverse(fromHex(p.prevHash)),
    ...reverse(fromHex(p.merkleRoot)),
    ...u32le(p.timestamp),
    ...u32le(p.bits),
    ...u32le(p.nonce),
  ]);
  const hash = dualSha256(raw);
  return { raw, hashHex: toHex(reverse(hash)) };
}

export function buildParentHeaderRaw(p: {
  prevHash: string;
  merkleRoot: string;
  timestamp: number;
  bits: number;
  nonce: number;
  version?: number;
}): { raw: Uint8Array; hashHex: string } {
  const raw = new Uint8Array([
    ...u32le(p.version ?? 0x20000000),
    ...reverse(fromHex(p.prevHash)),
    ...reverse(fromHex(p.merkleRoot)),
    ...u32le(p.timestamp),
    ...u32le(p.bits),
    ...u32le(p.nonce),
  ]);
  const hash = dualSha256(raw);
  return { raw, hashHex: toHex(reverse(hash)) };
}

export type AuxPowLabStatus = {
  kind: typeof AUXPOW_LAB_KIND;
  version: typeof AUXPOW_LAB_VERSION;
  updatedAt: string;
  honesty: typeof AUXPOW_LAB_HONESTY;
  chainName: string;
  chainId: number;
  sampleParentHash: string;
  sampleAuxHash: string;
  merkabaIsParentPow: true;
  randomXInvolved: false;
};

export function buildAuxPowLabStatus(): AuxPowLabStatus {
  const ts = Math.floor(Date.now() / 1000);
  const prev = "0".repeat(64);
  const parent = buildParentHeaderRaw({
    prevHash: prev,
    merkleRoot: "f".repeat(64),
    timestamp: ts,
    bits: 0x1f00ffff,
    nonce: 0,
  });
  const aux = buildAuxHeaderRaw({
    prevHash: "1".repeat(64),
    merkleRoot: "e".repeat(64),
    timestamp: ts,
    bits: 0x1f00ffff,
    nonce: 0,
  });
  const auxHashBe = dualSha256(aux.raw);
  const commitment = buildAuxpowCommitment(auxHashBe);

  return {
    kind: AUXPOW_LAB_KIND,
    version: AUXPOW_LAB_VERSION,
    updatedAt: new Date().toISOString(),
    honesty: AUXPOW_LAB_HONESTY,
    chainName: AUX_CHAIN_NAME,
    chainId: AUX_CHAIN_ID,
    sampleParentHash: parent.hashHex,
    sampleAuxHash: aux.hashHex,
    merkabaIsParentPow: true,
    randomXInvolved: false,
  };
}

/** Trace lines for /chipset or docs. */
export function auxpowLabTraceLines(): string[] {
  const s = buildAuxPowLabStatus();
  return [
    "AUXPoW LAB — parent SHA256d + aux header (honest CPU learning)",
    s.honesty,
    "",
    `aux chain: ${s.chainName} (id=0x${s.chainId.toString(16)})`,
    `sample parent hash: ${s.sampleParentHash.slice(0, 20)}…`,
    `sample aux hash:    ${s.sampleAuxHash.slice(0, 20)}…`,
    `Merkaba valid on parent: ${s.merkabaIsParentPow}`,
    `RandomX involved: ${s.randomXInvolved}`,
    "",
    "Parent: Bitcoin/signet 80-byte header → SHA256(SHA256(header))",
    "Child:  aux commitment in coinbase scriptSig",
    "Chipset: orchestrates parent nonce search — does not change hash function",
  ];
}
