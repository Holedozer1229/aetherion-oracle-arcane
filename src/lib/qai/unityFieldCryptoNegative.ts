/**
 * Negative-result lab — Unity Field ops do NOT break secp256k1 verify/sign.
 *
 * Runs symbolic unity field math, then proves BTC curve + ETH EIP-191 still pass.
 */

import { privateKeyToAccount } from "viem/accounts";
import type { Hex, Address } from "viem";
import {
  SECP256K1_G,
  SECP256K1_N,
  SECP256K1_P,
  deriveCompressedPubkey,
  isOnCurve,
  pointAdd,
  scalarMul,
  secp256k1ParameterSummary,
} from "../crypto/btcSecp256k1";
import {
  buildEip191MessagePayload,
  verifyEip191Signature,
} from "../crypto/eip191";
import {
  balanceFactor,
  evaluateLeftSide,
  evaluateRightSideBalanced,
  sinCosSquared,
  verifyUnityField,
  UNITY_FIELD_EQUATION,
} from "./unityField";
import { unityFieldReceiptSeal } from "./unityFieldReceipt";

export const UNITY_CRYPTO_NEGATIVE_KIND = "unity-field-crypto-negative";
export const UNITY_CRYPTO_NEGATIVE_VERSION = "1.0.0";
export const UNITY_CRYPTO_NEGATIVE_PATH = "/treasure/unity-field-crypto-negative.json";

/** Lab test key — never mainnet funds. */
export const LAB_ETH_PRIVATE_KEY =
  "0x0000000000000000000000000000000000000000000000000000000000000001" as const;

export type CryptoCheck = {
  id: string;
  layer: "unity-field" | "btc-secp256k1" | "eth-eip191";
  pass: boolean;
  detail: string;
};

export type UnityFieldCryptoNegativeResult = {
  kind: typeof UNITY_CRYPTO_NEGATIVE_KIND;
  version: typeof UNITY_CRYPTO_NEGATIVE_VERSION;
  updatedAt: string;
  equation: typeof UNITY_FIELD_EQUATION;
  verdict: "NEGATIVE" | "FAIL";
  negativeResult: string;
  unitySnapshot: ReturnType<typeof verifyUnityField>;
  unitySeal: Hex;
  checks: CryptoCheck[];
  allPass: boolean;
  honesty: {
    unityDoesNotBreakCrypto: boolean;
    note: string;
  };
};

/** Execute unity field ops used by receipts / mining orchestration. */
export function runUnityFieldOps(input: { x: number; v: number; u: number }) {
  const verification = verifyUnityField(input);
  const seal = unityFieldReceiptSeal(input);
  return {
    verification,
    seal,
    left: evaluateLeftSide(input.x),
    rightBalanced: evaluateRightSideBalanced(input.v, input.u, input.x),
    balance: balanceFactor(input.x),
    sin2: sinCosSquared(input.x),
  };
}

export async function runSecp256k1ChecksAfterUnity(): Promise<CryptoCheck[]> {
  const checks: CryptoCheck[] = [];

  checks.push({
    id: "btc-G-on-curve",
    layer: "btc-secp256k1",
    pass: isOnCurve(SECP256K1_G),
    detail: "Generator G satisfies y² = x³ + 7 (mod p)",
  });

  const oneG = scalarMul(1n, SECP256K1_G);
  checks.push({
    id: "btc-1G-equals-G",
    layer: "btc-secp256k1",
    pass: oneG !== null && oneG[0] === SECP256K1_G![0] && oneG[1] === SECP256K1_G![1],
    detail: "1·G = G (privkey-1 test vector)",
  });

  const twoG = scalarMul(2n, SECP256K1_G);
  const dbl = pointAdd(SECP256K1_G, SECP256K1_G);
  checks.push({
    id: "btc-2G-doubling",
    layer: "btc-secp256k1",
    pass: twoG !== null && dbl !== null && twoG[0] === dbl[0] && twoG[1] === dbl[1],
    detail: "2·G = G + G (point doubling)",
  });

  const pub = deriveCompressedPubkey(1n);
  checks.push({
    id: "btc-compressed-pubkey-1",
    layer: "btc-secp256k1",
    pass: pub.length === 33 && (pub[0] === 0x02 || pub[0] === 0x03),
    detail: `compressed pubkey(1) prefix 0x${pub[0]!.toString(16)}`,
  });

  checks.push({
    id: "btc-order-n",
    layer: "btc-secp256k1",
    pass: scalarMul(SECP256K1_N, SECP256K1_G) === null,
    detail: "n·G = ∞ (group order)",
  });

  checks.push({
    id: "btc-p-unchanged",
    layer: "btc-secp256k1",
    pass: SECP256K1_P === 2n ** 256n - 2n ** 32n - 977n,
    detail: "Field prime p unchanged after unity ops",
  });

  const account = privateKeyToAccount(LAB_ETH_PRIVATE_KEY);
  const message = `unity-crypto-negative-lab|seal-check|${Date.now()}`;
  const sig = await account.signMessage({ message });
  const payload = buildEip191MessagePayload(message);

  const verifyOk = await verifyEip191Signature({
    message,
    signature: sig,
    expectedAddress: account.address as Address,
  });

  checks.push({
    id: "eth-eip191-sign-verify",
    layer: "eth-eip191",
    pass: verifyOk,
    detail: `EIP-191 personal_sign recover → ${account.address}`,
  });

  checks.push({
    id: "eth-eip191-hash-stable",
    layer: "eth-eip191",
    pass: payload.hash.startsWith("0x") && payload.hash.length === 66,
    detail: `hashMessage ${payload.hash.slice(0, 14)}…`,
  });

  return checks;
}

export async function runUnityFieldCryptoNegativeLab(input?: {
  x?: number;
  v?: number;
  u?: number;
  now?: string;
}): Promise<UnityFieldCryptoNegativeResult> {
  const ops = runUnityFieldOps({
    x: input?.x ?? 1,
    v: input?.v ?? 0,
    u: input?.u ?? 0,
  });

  const checks: CryptoCheck[] = [
    {
      id: "unity-chain-holds",
      layer: "unity-field",
      pass: ops.verification.unityHolds,
      detail: `C=1=x at x=${ops.verification.x}`,
    },
    {
      id: "unity-seal-deterministic",
      layer: "unity-field",
      pass:
        unityFieldReceiptSeal({ x: ops.verification.x, v: ops.verification.v, u: ops.verification.u }) ===
        ops.seal,
      detail: `seal ${ops.seal.slice(0, 14)}…`,
    },
    {
      id: "unity-balance-factor",
      layer: "unity-field",
      pass: ops.balance > 1.4 && ops.balance < 1.5,
      detail: `balance=${ops.balance}`,
    },
    ...(await runSecp256k1ChecksAfterUnity()),
  ];

  const allPass = checks.every((c) => c.pass);

  return {
    kind: UNITY_CRYPTO_NEGATIVE_KIND,
    version: UNITY_CRYPTO_NEGATIVE_VERSION,
    updatedAt: input?.now ?? new Date().toISOString(),
    equation: UNITY_FIELD_EQUATION,
    verdict: allPass ? "NEGATIVE" : "FAIL",
    negativeResult: allPass
      ? "Unity Field symbolic ops did NOT alter secp256k1 verify/sign — no cryptographic break."
      : "One or more crypto checks failed after unity ops.",
    unitySnapshot: ops.verification,
    unitySeal: ops.seal,
    checks,
    allPass,
    honesty: {
      unityDoesNotBreakCrypto: allPass,
      note: "Negative result = absence of break. Unity field is arithmetic overlay, not curve replacement.",
    },
  };
}

export function unityCryptoNegativeTraceLines(r: UnityFieldCryptoNegativeResult): string[] {
  return [
    "UNITY FIELD × CRYPTO — negative-result lab",
    "═".repeat(60),
    r.equation,
    "",
    `verdict · ${r.verdict}`,
    r.negativeResult,
    "",
    "── unity field ──",
    `  unity holds · ${r.unitySnapshot.unityHolds ? "yes" : "no"}`,
    `  seal        · ${r.unitySeal}`,
    "",
    "── secp256k1 checks (after unity ops) ──",
    ...r.checks
      .filter((c) => c.layer !== "unity-field")
      .map((c) => `  ${c.pass ? "✓" : "✗"} [${c.layer}] ${c.id} — ${c.detail}`),
    "",
    ...secp256k1ParameterSummary().map((l) => (l ? `  ${l}` : "")),
    "",
    r.honesty.note,
  ].filter((l) => l !== "");
}
