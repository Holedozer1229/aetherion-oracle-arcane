/**
 * EIP-191 — Signed Data Standard
 *
 * Builds versioned payloads, hashes, and verifies ECDSA signatures on secp256k1.
 *
 * Versions implemented:
 *   0x00 — Data with intended validator address (20 bytes)
 *   0x45 — "Ethereum Signed Message" (personal_sign / eth_sign)
 *
 * @see https://eips.ethereum.org/EIPS/eip-191
 */

import {
  keccak256,
  type Hex,
  type Address,
  recoverAddress,
  hashMessage as viemHashMessage,
  verifyMessage as viemVerifyMessage,
} from "viem";

export const EIP191_VERSION_DATA = 0x00;
export const EIP191_VERSION_MESSAGE = 0x45; // 'E' — Ethereum Signed Message

export type Eip191Version = typeof EIP191_VERSION_DATA | typeof EIP191_VERSION_MESSAGE;

export type Eip191Payload = {
  version: Eip191Version;
  versionLabel: "data-with-intended-validator" | "ethereum-signed-message";
  intendedValidator?: Address;
  message: string | Uint8Array;
  payloadBytes: Uint8Array;
  payloadHex: Hex;
  hash: Hex;
};

function messageToBytes(message: string | Uint8Array): Uint8Array {
  return typeof message === "string" ? new TextEncoder().encode(message) : message;
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const len = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function hexToBytes(hex: Address | Hex): Uint8Array {
  const h = hex.replace(/^0x/i, "");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** `\x19` ‖ 0x00 ‖ intendedValidator (20) ‖ message */
export function buildEip191DataPayload(intendedValidator: Address, message: string | Uint8Array): Eip191Payload {
  const msg = messageToBytes(message);
  const validator = hexToBytes(intendedValidator);
  if (validator.length !== 20) throw new Error("EIP-191 v0: intendedValidator must be 20 bytes");
  const payloadBytes = concatBytes(
    Uint8Array.from([0x19, EIP191_VERSION_DATA]),
    validator,
    msg,
  );
  return {
    version: EIP191_VERSION_DATA,
    versionLabel: "data-with-intended-validator",
    intendedValidator,
    message,
    payloadBytes,
    payloadHex: `0x${Buffer.from(payloadBytes).toString("hex")}` as Hex,
    hash: keccak256(payloadBytes),
  };
}

/** `\x19` ‖ 0x45 (`E`) ‖ `thereum Signed Message:\n` ‖ len ‖ message (personal_sign) */
export function buildEip191MessagePayload(message: string | Uint8Array): Eip191Payload {
  const msg = messageToBytes(message);
  // Version byte 0x45 is the leading `E` of "Ethereum Signed Message" (EIP-191).
  const header = new TextEncoder().encode(`thereum Signed Message:\n${msg.length}`);
  const payloadBytes = concatBytes(Uint8Array.from([0x19, EIP191_VERSION_MESSAGE]), header, msg);
  return {
    version: EIP191_VERSION_MESSAGE,
    versionLabel: "ethereum-signed-message",
    message,
    payloadBytes,
    payloadHex: `0x${Buffer.from(payloadBytes).toString("hex")}` as Hex,
    hash: keccak256(payloadBytes),
  };
}

export function buildEip191Payload(input: {
  version?: Eip191Version;
  intendedValidator?: Address;
  message: string | Uint8Array;
}): Eip191Payload {
  const version = input.version ?? EIP191_VERSION_MESSAGE;
  if (version === EIP191_VERSION_DATA) {
    if (!input.intendedValidator) throw new Error("EIP-191 v0 requires intendedValidator");
    return buildEip191DataPayload(input.intendedValidator, input.message);
  }
  return buildEip191MessagePayload(input.message);
}

/** Hash for personal_sign — must match viem `hashMessage`. */
export function eip191MessageHash(message: string | Uint8Array): Hex {
  return viemHashMessage(typeof message === "string" ? message : { raw: message });
}

export async function verifyEip191Signature(input: {
  message: string | Uint8Array;
  signature: Hex;
  expectedAddress: Address;
  version?: Eip191Version;
  intendedValidator?: Address;
}): Promise<boolean> {
  const version = input.version ?? EIP191_VERSION_MESSAGE;
  if (version === EIP191_VERSION_MESSAGE) {
    return viemVerifyMessage({
      address: input.expectedAddress,
      message: typeof input.message === "string" ? input.message : { raw: input.message },
      signature: input.signature,
    });
  }
  const payload = buildEip191DataPayload(input.intendedValidator!, input.message);
  const recovered = await recoverAddress({ hash: payload.hash, signature: input.signature });
  return recovered.toLowerCase() === input.expectedAddress.toLowerCase();
}

export type Eip191SignedArtifact = {
  kind: "eip191-signature";
  version: "1.0.0";
  updatedAt: string;
  signer: Address;
  eip191: {
    version: number;
    versionLabel: string;
    intendedValidator?: Address;
    messagePreview: string;
    payloadHex: Hex;
    hash: Hex;
  };
  signature: Hex;
  verifiedLocally: boolean;
  honesty: {
    notL1Mint: true;
    not137EthClaim: true;
    note: string;
  };
};

export function buildWalletAttestationMessage(input: {
  wallet: Address;
  seal: string;
  binding?: string;
}): string {
  return [
    "AETHERION_EIP191_WALLET_ATTEST_v1",
    `wallet=${input.wallet.toLowerCase()}`,
    `seal=${input.seal}`,
    input.binding ?? "137-proof-ledger-not-l1-wei",
  ].join("\n");
}
