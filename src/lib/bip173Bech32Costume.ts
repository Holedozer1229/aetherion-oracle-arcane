/**
 * BIP-173 Bech32 costumes for the genesis-loan / self-fund pipeline.
 *
 * Witness v0 (bc1q…) from hash160s we re-encode — SKYNT ledger bytes and the
 * genesis pubkey's hash160 as a memorial costume. Never claims control of
 * 1A1zP1… UTXOs. Genesis remains P2PKH attestation; this is BIP-173 geometry.
 */

import { bech32 } from "@scure/base";
import { sha256 } from "@noble/hashes/sha2.js";
import { ripemd160 } from "@noble/hashes/legacy.js";
import { COMPRESSED_PUBKEY, BITCOIN_GENESIS_ADDRESS } from "./eip7949Excal";
import { hash160ToBech32, hash160ToP2pkh, skyntLedgerHash160 } from "./skyntAsBitcoin";
import { SKYNT_LEDGER_ADDR } from "./zkStarknetClaim";
import { GENESIS_HASH160, GENESIS_PUBKEY_UNCOMPRESSED } from "./skyntBitcoinWitness";

export const BIP173_GENESIS_COSTUME_PATH = "/treasure/bip173-genesis-costume.json";

export const BIP173_HONESTY =
  "BIP-173 Bech32 (bc1q…) here is a re-encoding costume from hash160 bytes. It does not move the genesis P2PKH UTXO, does not prove private-key control, and is not a sweep path. EXCAL is not 1-to-1 BTC.";

export type Bip173Address = {
  hrp: "bc";
  witnessVersion: 0;
  address: string;
  hash160Hex: string;
  role:
    | "genesis-uncompressed-costume"
    | "genesis-compressed-costume"
    | "skynt-ledger-costume"
    | "posted-genesis-hash160-check";
};

export type Bip173GenesisCostume = {
  kind: "bip173-genesis-costume";
  version: "1.0.0";
  updatedAt: string;
  bip: "BIP-173";
  genesisP2pkh: typeof BITCOIN_GENESIS_ADDRESS;
  addresses: Bip173Address[];
  /** True when hash160(compressed genesis pubkey) matches the posted genesis hash160. */
  genesisHash160MatchesPosted: boolean;
  /** P2PKH reconstructed from the same hash160 — must equal 1A1zP1… when match is true. */
  reconstructedP2pkh: string;
  seal: string;
  honesty: {
    neverSweepGenesis: true;
    costumeNotUtxoControl: true;
    excalNotBtc: true;
    note: typeof BIP173_HONESTY;
  };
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

export function hash160FromPubkeyHex(pubkeyHex: string): Uint8Array {
  const hex = pubkeyHex.replace(/^0x/i, "");
  const pub = fromHex(hex);
  return ripemd160(sha256(pub));
}

/** Genesis P2PKH uses the uncompressed pubkey — this is the hash160 behind 1A1zP1…. */
export function hash160FromGenesisUncompressed(): Uint8Array {
  return hash160FromPubkeyHex(GENESIS_PUBKEY_UNCOMPRESSED);
}

export function hash160FromCompressedPubkey(pubkeyHex = COMPRESSED_PUBKEY): Uint8Array {
  return hash160FromPubkeyHex(pubkeyHex);
}

/** BIP-173 witness-v0 encode — thin wrapper kept local for the loan pipeline. */
export function encodeBip173P2wpkh(hash160: Uint8Array, hrp: "bc" = "bc"): string {
  if (hash160.length !== 20) throw new Error("BIP-173 P2WPKH requires 20-byte hash160");
  return bech32.encode(hrp, [0, ...bech32.toWords(hash160)]);
}

export function buildBip173GenesisCostume(updatedAt = new Date().toISOString()): Bip173GenesisCostume {
  const genesisH160 = hash160FromGenesisUncompressed();
  const genesisH160Hex = toHex(genesisH160);
  const compressedH160 = hash160FromCompressedPubkey(COMPRESSED_PUBKEY);
  const matchesPosted = genesisH160Hex === GENESIS_HASH160.toLowerCase();
  const reconstructedP2pkh = hash160ToP2pkh(genesisH160);
  const skyntH160 = skyntLedgerHash160(SKYNT_LEDGER_ADDR);

  const addresses: Bip173Address[] = [
    {
      hrp: "bc",
      witnessVersion: 0,
      address: encodeBip173P2wpkh(genesisH160),
      hash160Hex: genesisH160Hex,
      role: "genesis-uncompressed-costume",
    },
    {
      hrp: "bc",
      witnessVersion: 0,
      address: encodeBip173P2wpkh(compressedH160),
      hash160Hex: toHex(compressedH160),
      role: "genesis-compressed-costume",
    },
    {
      hrp: "bc",
      witnessVersion: 0,
      address: hash160ToBech32(skyntH160, "bc"),
      hash160Hex: toHex(skyntH160),
      role: "skynt-ledger-costume",
    },
    {
      hrp: "bc",
      witnessVersion: 0,
      address: encodeBip173P2wpkh(fromHex(GENESIS_HASH160)),
      hash160Hex: GENESIS_HASH160.toLowerCase(),
      role: "posted-genesis-hash160-check",
    },
  ];

  const sealPayload = JSON.stringify({
    bip: "BIP-173",
    genesisH160Hex,
    addresses: addresses.map((a) => a.address),
    matchesPosted,
  });
  const seal = toHex(sha256(new TextEncoder().encode(sealPayload)));

  return {
    kind: "bip173-genesis-costume",
    version: "1.0.0",
    updatedAt,
    bip: "BIP-173",
    genesisP2pkh: BITCOIN_GENESIS_ADDRESS,
    addresses,
    genesisHash160MatchesPosted: matchesPosted,
    reconstructedP2pkh,
    seal,
    honesty: {
      neverSweepGenesis: true,
      costumeNotUtxoControl: true,
      excalNotBtc: true,
      note: BIP173_HONESTY,
    },
  };
}
