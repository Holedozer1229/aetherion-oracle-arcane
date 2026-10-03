/**
 * Hardened Unity Field receipt — binds unity seal + L1 block + EIP-191 in one bundle.
 */

import { keccak256, stringToHex, type Hex, type Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  buildEip191DataPayload,
  buildEip191MessagePayload,
  verifyEip191Signature,
} from "../crypto/eip191";
import { verifyUnityField, UNITY_FIELD_EQUATION } from "./unityField";
import {
  unityFieldReceiptSeal,
  unityFieldReceiptPreimage,
  type UnityFieldReceipt,
} from "./unityFieldReceipt";

export const UNITY_HARDENED_KIND = "unity-field-hardened-receipt";
export const UNITY_HARDENED_VERSION = "1.0.0";
export const UNITY_HARDENED_PATH = "/treasure/unity-field-hardened-receipt.json";
export const UNITY_HARDENED_MESSAGE_PREFIX = "AETHERION_UNITY_HARDENED_RECEIPT_v1";

export function buildHardenedBundlePreimage(input: {
  unitySeal: Hex;
  blockNumber: string | number;
  txHash: Hex;
  x: number;
  v: number;
  u: number;
  unityHolds: boolean;
}): string {
  return [
    "unity-hardened:v1",
    `seal=${input.unitySeal.toLowerCase()}`,
    `block=${input.blockNumber}`,
    `tx=${input.txHash.toLowerCase()}`,
    `x=${input.x}`,
    `v=${input.v}`,
    `u=${input.u}`,
    `unity=${input.unityHolds ? "1" : "0"}`,
  ].join("|");
}

export function buildHardenedBundleHash(preimage: string): Hex {
  return keccak256(stringToHex(preimage));
}

export function buildHardenedEip191Message(input: {
  wallet: Address;
  unitySeal: Hex;
  blockNumber: string | number;
  txHash: Hex;
  bundleHash: Hex;
}): string {
  return [
    UNITY_HARDENED_MESSAGE_PREFIX,
    `wallet=${input.wallet.toLowerCase()}`,
    `unitySeal=${input.unitySeal.toLowerCase()}`,
    `block=${input.blockNumber}`,
    `tx=${input.txHash.toLowerCase()}`,
    `bundle=${input.bundleHash.toLowerCase()}`,
    "not-crypto-break",
  ].join("\n");
}

export type UnityFieldHardenedReceipt = {
  kind: typeof UNITY_HARDENED_KIND;
  version: typeof UNITY_HARDENED_VERSION;
  updatedAt: string;
  equation: typeof UNITY_FIELD_EQUATION;
  unity: {
    inputs: { x: number; v: number; u: number };
    verification: ReturnType<typeof verifyUnityField>;
    seal: Hex;
    receiptPreimage: string;
    sealMatchesRecomputed: boolean;
  };
  l1: {
    txHash: Hex;
    blockNumber: string;
    explorer: string;
    from: Address | null;
    to: Address | null;
  };
  bundle: {
    preimage: string;
    hash: Hex;
  };
  eip191: {
    message: string;
    personal: {
      hash: Hex;
      signature: Hex | null;
      verifiedLocally: boolean;
    };
    validatorBound: {
      hash: Hex;
      signature: Hex | null;
      verifiedLocally: boolean;
    };
  };
  verify: {
    recomputeSeal: string;
    verifyTx: string;
    verifyEip191: string;
  };
  honesty: {
    notCryptographyBreak: true;
    bundleBindsSealBlockSig: true;
    note: string;
  };
};

export function buildUnityFieldHardenedReceipt(input: {
  unityReceipt: UnityFieldReceipt;
  wallet: Address;
  signatures?: {
    personal?: Hex;
    validatorBound?: Hex;
  };
  now?: string;
}): UnityFieldHardenedReceipt {
  const { unityReceipt: r, wallet } = input;
  const recomputed = verifyUnityField(r.inputs);
  const recomputedSeal = unityFieldReceiptSeal(r.inputs);
  const sealMatches = recomputedSeal.toLowerCase() === r.seal.toLowerCase();

  if (!r.l1.txHash || !r.l1.blockNumber) {
    throw new Error("Unity receipt missing L1 txHash/blockNumber — inscribe first");
  }

  const bundlePreimage = buildHardenedBundlePreimage({
    unitySeal: r.seal,
    blockNumber: r.l1.blockNumber,
    txHash: r.l1.txHash as Hex,
    x: r.inputs.x,
    v: r.inputs.v,
    u: r.inputs.u,
    unityHolds: recomputed.unityHolds,
  });
  const bundleHash = buildHardenedBundleHash(bundlePreimage);
  const message = buildHardenedEip191Message({
    wallet,
    unitySeal: r.seal,
    blockNumber: r.l1.blockNumber,
    txHash: r.l1.txHash as Hex,
    bundleHash,
  });

  const msgPayload = buildEip191MessagePayload(message);
  const dataPayload = buildEip191DataPayload(wallet, bundleHash);

  return {
    kind: UNITY_HARDENED_KIND,
    version: UNITY_HARDENED_VERSION,
    updatedAt: input.now ?? new Date().toISOString(),
    equation: UNITY_FIELD_EQUATION,
    unity: {
      inputs: r.inputs,
      verification: recomputed,
      seal: r.seal,
      receiptPreimage: unityFieldReceiptPreimage(r.inputs),
      sealMatchesRecomputed: sealMatches,
    },
    l1: {
      txHash: r.l1.txHash as Hex,
      blockNumber: r.l1.blockNumber,
      explorer: r.l1.explorer ?? `https://etherscan.io/tx/${r.l1.txHash}`,
      from: (r.l1.from as Address) ?? null,
      to: (r.l1.to as Address) ?? null,
    },
    bundle: {
      preimage: bundlePreimage,
      hash: bundleHash,
    },
    eip191: {
      message,
      personal: {
        hash: msgPayload.hash,
        signature: input.signatures?.personal ?? null,
        verifiedLocally: false,
      },
      validatorBound: {
        hash: dataPayload.hash,
        signature: input.signatures?.validatorBound ?? null,
        verifiedLocally: false,
      },
    },
    verify: {
      recomputeSeal: "unityFieldReceiptSeal(inputs) === seal",
      verifyTx: "npm run unity:field:verify -- --tx <hash>",
      verifyEip191: "verifyEip191Signature({ message, signature, expectedAddress: wallet })",
    },
    honesty: {
      notCryptographyBreak: true,
      bundleBindsSealBlockSig: true,
      note: "Bundle binds unity seal + Etherscan block + EIP-191 wallet attestation. Symbolic math only.",
    },
  };
}

export async function verifyUnityFieldHardenedReceipt(
  artifact: UnityFieldHardenedReceipt,
  wallet: Address,
): Promise<{ ok: boolean; checks: { id: string; pass: boolean; detail: string }[] }> {
  const checks: { id: string; pass: boolean; detail: string }[] = [];

  const recomputedSeal = unityFieldReceiptSeal(artifact.unity.inputs);
  checks.push({
    id: "unity-seal",
    pass: recomputedSeal.toLowerCase() === artifact.unity.seal.toLowerCase(),
    detail: recomputedSeal,
  });

  const recomputedBundle = buildHardenedBundleHash(artifact.bundle.preimage);
  checks.push({
    id: "bundle-hash",
    pass: recomputedBundle.toLowerCase() === artifact.bundle.hash.toLowerCase(),
    detail: recomputedBundle,
  });

  checks.push({
    id: "unity-holds",
    pass: artifact.unity.verification.unityHolds,
    detail: String(artifact.unity.verification.unityHolds),
  });

  if (artifact.eip191.personal.signature) {
    const ok = await verifyEip191Signature({
      message: artifact.eip191.message,
      signature: artifact.eip191.personal.signature,
      expectedAddress: wallet,
    });
    checks.push({ id: "eip191-personal", pass: ok, detail: artifact.eip191.personal.signature });
  }

  if (artifact.eip191.validatorBound.signature) {
    const ok = await verifyEip191Signature({
      message: artifact.bundle.hash,
      signature: artifact.eip191.validatorBound.signature,
      expectedAddress: wallet,
      version: 0x00,
      intendedValidator: wallet,
    });
    checks.push({
      id: "eip191-validator",
      pass: ok,
      detail: artifact.eip191.validatorBound.signature,
    });
  }

  return { ok: checks.every((c) => c.pass), checks };
}

export async function signUnityFieldHardenedReceipt(
  artifact: UnityFieldHardenedReceipt,
  privateKey: Hex,
): Promise<UnityFieldHardenedReceipt> {
  const account = privateKeyToAccount(privateKey);
  const personal = await account.signMessage({ message: artifact.eip191.message });
  const validatorBound = await account.sign({ hash: artifact.eip191.validatorBound.hash });

  const signed = {
    ...artifact,
    eip191: {
      ...artifact.eip191,
      personal: { ...artifact.eip191.personal, signature: personal, verifiedLocally: true },
      validatorBound: {
        ...artifact.eip191.validatorBound,
        signature: validatorBound,
        verifiedLocally: true,
      },
    },
  };

  const v = await verifyUnityFieldHardenedReceipt(signed, account.address);
  signed.eip191.personal.verifiedLocally =
    v.checks.find((c) => c.id === "eip191-personal")?.pass ?? false;
  signed.eip191.validatorBound.verifiedLocally =
    v.checks.find((c) => c.id === "eip191-validator")?.pass ?? false;

  return signed;
}

export function hardenedReceiptTraceLines(a: UnityFieldHardenedReceipt): string[] {
  return [
    "UNITY FIELD HARDENED RECEIPT",
    "═".repeat(60),
    `unity seal · ${a.unity.seal}`,
    `block      · ${a.l1.blockNumber}`,
    `tx         · ${a.l1.txHash}`,
    `bundle     · ${a.bundle.hash}`,
    "",
    "── EIP-191 ──",
    `personal sig · ${a.eip191.personal.signature ?? "(unsigned)"}`,
    `personal ok  · ${a.eip191.personal.verifiedLocally}`,
    `validator sig · ${a.eip191.validatorBound.signature ?? "(unsigned)"}`,
    `validator ok  · ${a.eip191.validatorBound.verifiedLocally}`,
    "",
    a.l1.explorer,
    "",
    a.honesty.note,
  ];
}
