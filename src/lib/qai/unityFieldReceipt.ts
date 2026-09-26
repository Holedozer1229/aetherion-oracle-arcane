/**
 * Unity Field L1 receipt — deterministic seal from (x,v,u) inputs.
 *
 * Inscribes on Ethereum mainnet as self-transfer + UTF-8 calldata so any verifier
 * can recompute verifyUnityField({ x, v, u }) and confirm the seal on Etherscan.
 *
 * Symbolic math only — not a cryptographic break.
 */

import { keccak256, hexToString, stringToHex, type Hex } from "viem";
import {
  UNITY_FIELD_EQUATION,
  verifyUnityField,
  type UnityFieldVerification,
} from "./unityField";

export const UNITY_FIELD_RECEIPT_KIND = "unity-field-receipt";
export const UNITY_FIELD_RECEIPT_VERSION = "1.0.0";
export const UNITY_FIELD_RECEIPT_PATH = "/treasure/unity-field-receipt.json";
export const UNITY_FIELD_RECEIPT_PREFIX = "AETHERION_UNITY_FIELD_RECEIPT_v1";

/** 1 wei — C = 1 = x motif on L1 value lane (net cost ≈ gas only on self-transfer). */
export const UNITY_FIELD_INSCRIPTION_WEI = 1n;

/** Fixed decimal width for deterministic cross-runtime recomputation. */
export const UNITY_FIELD_RECEIPT_PRECISION = 16;

export function formatReceiptNumber(n: number, precision = UNITY_FIELD_RECEIPT_PRECISION): string {
  return n.toFixed(precision);
}

/** Canonical preimage — only inputs + recomputed verification scalars. */
export function unityFieldReceiptPreimage(input: { x: number; v: number; u: number }): string {
  const v = verifyUnityField(input);
  return [
    "unity-field-receipt:v1",
    `x=${formatReceiptNumber(v.x)}`,
    `v=${formatReceiptNumber(v.v)}`,
    `u=${formatReceiptNumber(v.u)}`,
    `left=${formatReceiptNumber(v.leftSide)}`,
    `rightBalanced=${formatReceiptNumber(v.rightSideBalanced)}`,
    `C=${formatReceiptNumber(v.cFromLeft)}`,
    `unity=${v.unityHolds ? "1" : "0"}`,
  ].join("|");
}

/** Seal any verifier can re-derive from the same (x,v,u). */
export function unityFieldReceiptSeal(input: { x: number; v: number; u: number }): Hex {
  return keccak256(stringToHex(unityFieldReceiptPreimage(input)));
}

/** Human-readable calldata waiting on Etherscan input field. */
export function unityFieldReceiptCalldataPreview(input: {
  x: number;
  v: number;
  u: number;
  seal: Hex;
}): string {
  return [
    UNITY_FIELD_RECEIPT_PREFIX,
    `x=${formatReceiptNumber(input.x)}`,
    `v=${formatReceiptNumber(input.v)}`,
    `u=${formatReceiptNumber(input.u)}`,
    `seal=${input.seal}`,
    `equation=${UNITY_FIELD_EQUATION.slice(0, 48)}…`,
  ].join("|");
}

export function unityFieldInscriptionCalldata(preview: string): Hex {
  return stringToHex(preview);
}

export type ParsedUnityFieldCalldata = {
  prefix: string;
  x: number;
  v: number;
  u: number;
  seal: Hex;
};

export function parseUnityFieldCalldata(data: Hex | string): ParsedUnityFieldCalldata {
  const raw = data.startsWith("0x") ? hexToString(data as Hex) : data;
  const parts = raw.split("|");
  const prefix = parts[0] ?? "";
  const fields: Record<string, string> = {};
  for (const p of parts.slice(1)) {
    const eq = p.indexOf("=");
    if (eq < 0) continue;
    fields[p.slice(0, eq)] = p.slice(eq + 1);
  }
  const seal = (fields.seal?.startsWith("0x") ? fields.seal : `0x${fields.seal ?? ""}`) as Hex;
  return {
    prefix,
    x: Number.parseFloat(fields.x ?? "1"),
    v: Number.parseFloat(fields.v ?? "0"),
    u: Number.parseFloat(fields.u ?? "0"),
    seal,
  };
}

export type UnityFieldReceiptVerification = {
  parsed: ParsedUnityFieldCalldata;
  recomputed: UnityFieldVerification;
  expectedSeal: Hex;
  sealMatches: boolean;
  unityHolds: boolean;
  ok: boolean;
  detail: string;
};

/** Recompute from calldata inputs and compare to inscribed seal. */
export function verifyUnityFieldReceiptFromCalldata(
  data: Hex | string,
  epsilon = 1e-10,
): UnityFieldReceiptVerification {
  const parsed = parseUnityFieldCalldata(data);
  const recomputed = verifyUnityField({ x: parsed.x, v: parsed.v, u: parsed.u, epsilon });
  const expectedSeal = unityFieldReceiptSeal({ x: parsed.x, v: parsed.v, u: parsed.u });
  const sealMatches = parsed.seal.toLowerCase() === expectedSeal.toLowerCase();
  const ok = sealMatches && recomputed.unityHolds && parsed.prefix === UNITY_FIELD_RECEIPT_PREFIX;
  return {
    parsed,
    recomputed,
    expectedSeal,
    sealMatches,
    unityHolds: recomputed.unityHolds,
    ok,
    detail: ok
      ? "Seal and unity chain recomputed from inputs — matches inscription."
      : !sealMatches
        ? `Seal mismatch: expected ${expectedSeal}, got ${parsed.seal}`
        : !recomputed.unityHolds
          ? "Unity chain does not hold at parsed inputs."
          : "Unknown calldata prefix.",
  };
}

export type UnityFieldReceipt = {
  kind: typeof UNITY_FIELD_RECEIPT_KIND;
  version: typeof UNITY_FIELD_RECEIPT_VERSION;
  updatedAt: string;
  inputs: { x: number; v: number; u: number };
  verification: UnityFieldVerification;
  seal: Hex;
  preimage: string;
  calldataPreview: string;
  inscriptionWei: string;
  l1: {
    attempted: boolean;
    txHash: string | null;
    blockNumber: string | null;
    explorer: string | null;
    from: string | null;
    to: string | null;
    note: string;
  };
  verify: {
    instruction: string;
    command: string;
  };
  honesty: {
    notCryptography: true;
    symbolicUnitySealOnly: true;
    selfTransferMinusGas: true;
    note: string;
  };
};

export function buildUnityFieldReceipt(params?: {
  x?: number;
  v?: number;
  u?: number;
  now?: string;
}): UnityFieldReceipt {
  const inputs = { x: params?.x ?? 1, v: params?.v ?? 0, u: params?.u ?? 0 };
  const verification = verifyUnityField(inputs);
  const seal = unityFieldReceiptSeal(inputs);
  const preimage = unityFieldReceiptPreimage(inputs);
  const calldataPreview = unityFieldReceiptCalldataPreview({ ...inputs, seal });

  return {
    kind: UNITY_FIELD_RECEIPT_KIND,
    version: UNITY_FIELD_RECEIPT_VERSION,
    updatedAt: params?.now ?? new Date().toISOString(),
    inputs,
    verification,
    seal,
    preimage,
    calldataPreview,
    inscriptionWei: UNITY_FIELD_INSCRIPTION_WEI.toString(),
    l1: {
      attempted: false,
      txHash: null,
      blockNumber: null,
      explorer: null,
      from: null,
      to: null,
      note: "dry-run — npm run unity:field:inscribe -- --apply",
    },
    verify: {
      instruction: "Recompute verifyUnityField(x,v,u) and unityFieldReceiptSeal; compare to tx input on Etherscan.",
      command: "npm run unity:field:verify -- --tx <hash>",
    },
    honesty: {
      notCryptography: true,
      symbolicUnitySealOnly: true,
      selfTransferMinusGas: true,
      note: "1 wei self-transfer + calldata. Future verifiers recompute the seal from x,v,u — not a crypto break.",
    },
  };
}

export function unityFieldReceiptTraceLines(r: UnityFieldReceipt): string[] {
  return [
    "UNITY FIELD L1 RECEIPT",
    "═".repeat(60),
    UNITY_FIELD_EQUATION,
    "",
    `inputs · x=${r.inputs.x} v=${r.inputs.v} u=${r.inputs.u}`,
    `seal   · ${r.seal}`,
    `unity  · ${r.verification.unityHolds ? "holds" : "broken"}`,
    "",
    "── calldata (Etherscan input) ──",
    r.calldataPreview,
    "",
    "── L1 ──",
    `attempted · ${r.l1.attempted}`,
    r.l1.txHash ? `tx        · ${r.l1.txHash}` : "tx        · (not yet)",
    r.l1.explorer ? `explorer  · ${r.l1.explorer}` : "",
    "",
    r.verify.command,
    "",
    r.honesty.note,
  ];
}
