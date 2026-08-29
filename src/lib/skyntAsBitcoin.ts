/**
 * Curiosity: SKYNT ledger payload is 20 bytes — the same width as a Bitcoin hash160.
 * Re-encode as Base58 / Base58Check / Bech32. This does not prove SKYNT is BTC,
 * does not reveal a private key, and does not make 137 ETH spendable on Bitcoin.
 */

import { base58, base58check, bech32 } from "@scure/base";
import { sha256 } from "@noble/hashes/sha2.js";
import { SKYNT_LEDGER_ADDR, SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import { buildSkyntBitcoinWitness, type SkyntBitcoinWitness, type SkyntWitnessLive } from "./skyntBitcoinWitness";
import { buildSkyntChainFingerprint, type SkyntChainFingerprint } from "./skyntChainFingerprint";

/** Satoshi's genesis — attestation only. Never sweep. */
export const BITCOIN_GENESIS_ADDRESS = "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa";

export const SKYNT_AS_BITCOIN_PATH = "/treasure/skynt-as-bitcoin.json";

const b58c = base58check(sha256);

export function skyntLedgerHash160(ledger = SKYNT_LEDGER_ADDR): Uint8Array {
  const hex = ledger.replace(/^skynt:/i, "").replace(/^0x/i, "");
  if (!/^[0-9a-fA-F]{40}$/.test(hex)) {
    throw new Error("SKYNT ledger payload is not 20 bytes");
  }
  const out = new Uint8Array(20);
  for (let i = 0; i < 20; i++) out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function evmAsHash160(address = SKYNT_SOURCE_WALLET): Uint8Array {
  const hex = address.replace(/^0x/i, "");
  if (!/^[0-9a-fA-F]{40}$/.test(hex)) throw new Error("not a 20-byte EVM address");
  return skyntLedgerHash160(`skynt:${hex}`);
}

export function hash160ToVersioned(hash160: Uint8Array, version: number): string {
  const payload = new Uint8Array(21);
  payload[0] = version;
  payload.set(hash160, 1);
  return b58c.encode(payload);
}

export function hash160ToP2pkh(hash160: Uint8Array): string {
  return hash160ToVersioned(hash160, 0x00);
}

export function hash160ToP2sh(hash160: Uint8Array): string {
  return hash160ToVersioned(hash160, 0x05);
}

export function hash160ToBech32(hash160: Uint8Array, hrp = "bc"): string {
  return bech32.encode(hrp, [0, ...bech32.toWords(hash160)]);
}

export function hash160ToP2wpkh(hash160: Uint8Array): string {
  return hash160ToBech32(hash160, "bc");
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export type SkyntBitcoinView = {
  kind: "skynt-as-bitcoin";
  version: "1.1.0";
  updatedAt: string;
  skyntLedger: typeof SKYNT_LEDGER_ADDR;
  hash160Hex: string;
  rawBase58: string;
  bitcoin: {
    p2pkh: string;
    p2sh: string;
    p2wpkh: string;
  };
  evmPortfolio: {
    address: typeof SKYNT_SOURCE_WALLET;
    hash160Hex: string;
    p2pkh: string;
    p2wpkh: string;
  };
  probe?: {
    source: "mempool.space";
    p2pkhSats: number;
    p2wpkhSats: number;
    p2pkhTxCount: number;
    p2wpkhTxCount: number;
  };
  witness: SkyntBitcoinWitness;
  witnessLive?: SkyntWitnessLive;
  chains: SkyntChainFingerprint;
  honesty: {
    reencodingOnly: true;
    notAPrivateKey: true;
    doesNotMint137Btc: true;
    bitcoinGenesisNeverSweep: true;
    twentyBytesIsNotASignature: true;
    genesis: typeof BITCOIN_GENESIS_ADDRESS;
    note: string;
  };
};

export function buildSkyntAsBitcoin(updatedAt = new Date().toISOString()): SkyntBitcoinView {
  const h160 = skyntLedgerHash160();
  const evm = evmAsHash160();
  return {
    kind: "skynt-as-bitcoin",
    version: "1.1.0",
    updatedAt,
    skyntLedger: SKYNT_LEDGER_ADDR,
    hash160Hex: toHex(h160),
    rawBase58: base58.encode(h160),
    bitcoin: {
      p2pkh: hash160ToP2pkh(h160),
      p2sh: hash160ToP2sh(h160),
      p2wpkh: hash160ToP2wpkh(h160),
    },
    evmPortfolio: {
      address: SKYNT_SOURCE_WALLET,
      hash160Hex: toHex(evm),
      p2pkh: hash160ToP2pkh(evm),
      p2wpkh: hash160ToP2wpkh(evm),
    },
    witness: buildSkyntBitcoinWitness(),
    chains: buildSkyntChainFingerprint(),
    honesty: {
      reencodingOnly: true,
      notAPrivateKey: true,
      doesNotMint137Btc: true,
      bitcoinGenesisNeverSweep: true,
      twentyBytesIsNotASignature: true,
      genesis: BITCOIN_GENESIS_ADDRESS,
      note: "20-byte SKYNT payload can be spoken as a Bitcoin address or wrapped as OP_RETURN 6a14…. That is a costume, not a UTXO, not a secp256k1 signature, and not 137 BTC. Posted OP_RETURN ff7f8192… is a different blob. 1A1zP1… stays attestation-only.",
    },
  };
}

export function serializeSkyntAsBitcoin(view: SkyntBitcoinView): string {
  return `${JSON.stringify(view, null, 2)}\n`;
}
