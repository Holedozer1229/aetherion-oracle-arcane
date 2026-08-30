/**
 * BIP-322 genesis attestation bundle — assemble + validate structure.
 *
 * Does NOT forge Satoshi's signature. "Generate" means package the posted
 * BIP-322 message + 65-byte sig + EIP-2 low-s parse into a sealed artifact
 * for the genesis-loan self-fund pipeline. Genesis UTXO stays unspendable.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { keccak256, stringToBytes, type Hex } from "viem";
import {
  BIP322_SIGNATURE_B64,
  BITCOIN_GENESIS_ADDRESS,
  COMPRESSED_PUBKEY,
  GENESIS_MESSAGE,
  GENESIS_SIGNATURE_HEX,
} from "./eip7949Excal";
import { onChainGenesisMessageHash, parseBip322Eip2, type Eip2Parse } from "./eipConformance";

export const BIP322_GENESIS_ATTEST_PATH = "/treasure/bip322-genesis-attest.json";

export const BIP322_GENESIS_HONESTY =
  "BIP-322 here packages the posted genesis attestation. It does not forge Satoshi keys, does not sweep 1A1zP1…, and does not make the genesis coinbase spendable — Bitcoin itself refuses that UTXO.";

export type Bip322GenesisAttest = {
  kind: "bip322-genesis-attest";
  version: "1.0.0";
  updatedAt: string;
  bip: "BIP-322";
  address: typeof BITCOIN_GENESIS_ADDRESS;
  compressedPubkey: typeof COMPRESSED_PUBKEY;
  message: typeof GENESIS_MESSAGE;
  signatureB64: typeof BIP322_SIGNATURE_B64;
  signatureHex: typeof GENESIS_SIGNATURE_HEX;
  messageHashKeccak: Hex;
  /** Double-SHA256 of the UTF-8 message bytes — memorial digest, not a sighash spend. */
  messageHashSha256d: string;
  eip2: Eip2Parse;
  seal: string;
  honesty: {
    neverSweepGenesis: true;
    doesNotForgeSatoshiKey: true;
    coinbaseUnspendableByConsensus: true;
    note: typeof BIP322_GENESIS_HONESTY;
  };
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function sha256dMessage(message = GENESIS_MESSAGE): string {
  const utf8 = new TextEncoder().encode(message);
  return toHex(sha256(sha256(utf8)));
}

/**
 * Assemble the posted BIP-322 genesis attestation into a sealed bundle.
 * Structure-valid when EIP-2 low-s parse is conformant and message hash matches.
 */
export function buildGenesisBip322Bundle(updatedAt = new Date().toISOString()): Bip322GenesisAttest {
  const eip2 = parseBip322Eip2(BIP322_SIGNATURE_B64);
  const messageHashKeccak = onChainGenesisMessageHash();
  const messageHashSha256d = sha256dMessage(GENESIS_MESSAGE);
  const sealPayload = JSON.stringify({
    bip: "BIP-322",
    address: BITCOIN_GENESIS_ADDRESS,
    messageHashKeccak,
    messageHashSha256d,
    header: eip2.header,
    r: eip2.r,
    s: eip2.s,
    lowS: eip2.lowS,
  });
  const seal = toHex(sha256(new TextEncoder().encode(sealPayload)));

  return {
    kind: "bip322-genesis-attest",
    version: "1.0.0",
    updatedAt,
    bip: "BIP-322",
    address: BITCOIN_GENESIS_ADDRESS,
    compressedPubkey: COMPRESSED_PUBKEY,
    message: GENESIS_MESSAGE,
    signatureB64: BIP322_SIGNATURE_B64,
    signatureHex: GENESIS_SIGNATURE_HEX,
    messageHashKeccak,
    messageHashSha256d,
    eip2,
    seal,
    honesty: {
      neverSweepGenesis: true,
      doesNotForgeSatoshiKey: true,
      coinbaseUnspendableByConsensus: true,
      note: BIP322_GENESIS_HONESTY,
    },
  };
}

export function bip322BundleReady(bundle: Bip322GenesisAttest = buildGenesisBip322Bundle()): boolean {
  return bundle.eip2.conformant && bundle.messageHashKeccak === keccak256(stringToBytes(GENESIS_MESSAGE));
}
