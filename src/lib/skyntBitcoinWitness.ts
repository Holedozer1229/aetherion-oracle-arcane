/**
 * Curiosity: speak the SKYNT 20-byte ledger as an OP_RETURN script or as
 * signature slices, then compare to posted attestation hex and live Bitcoin.
 *
 * 20 bytes is not a secp256k1 signature (needs 64/65 bytes). A costume
 * script is not a UTXO. This does not mint 137 BTC.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { ripemd160 } from "@noble/hashes/legacy.js";
import { SKYNT_LEDGER_ADDR } from "./zkStarknetClaim";

/** Same bytes as eip7949Excal.OP_RETURN_HEX — EIP-7949 attestation, not SKYNT. */
export const POSTED_OP_RETURN_HEX = "ff7f8192ec82d08b808082feeba68090b2d4a601ff7ff909";
export const BIP322_SIGNATURE_B64 =
  "H9rZMVmnl3wyEyt6AJ8SQHCQ+Vn152bkJ8HYXYWkcB64EIzAbkE50lAgDa10k2VtKzAioLJOPo3WalJK2Aezs40=";
export const UNIFIED_STATE_SIG = "3edc98233f564b97755d305eb899ae481908ed50dec43e71d5399988d5fc79e9";
/** Uncompressed Satoshi genesis pubkey — hash160 is 1A1zP1… */
export const GENESIS_PUBKEY_UNCOMPRESSED =
  "04678afdb0fe5548271967f1a67130b7105cd6a828e03909a67962e0ea1f61deb649f6bc3f4cef38c4f35504e51ec112de5c384df7ba0b8d578a4c702b6bf11d5f";
export const GENESIS_HASH160 = "62e907b15cbf27d5425399ebf6f0fb50ebb88f18";
export const BITCOIN_GENESIS_TXID = "4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b";

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function fromHex(hex: string): Uint8Array {
  const h = hex.replace(/^0x/i, "");
  if (h.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(h)) throw new Error("invalid hex");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function reverseBytes(bytes: Uint8Array): Uint8Array {
  return Uint8Array.from(bytes).reverse();
}

export function hexContains(haystack: string, needle: string): boolean {
  return haystack.replace(/^0x/i, "").toLowerCase().includes(needle.replace(/^0x/i, "").toLowerCase());
}

export function longestCommonHexBytes(a: string, b: string): number {
  const x = a.replace(/^0x/i, "").toLowerCase();
  const y = b.replace(/^0x/i, "").toLowerCase();
  let best = 0;
  for (let i = 0; i < x.length; i += 2) {
    for (let j = 0; j < y.length; j += 2) {
      let n = 0;
      while (i + n * 2 + 2 <= x.length && j + n * 2 + 2 <= y.length && x.slice(i + n * 2, i + n * 2 + 2) === y.slice(j + n * 2, j + n * 2 + 2)) {
        n += 1;
      }
      if (n > best) best = n;
    }
  }
  return best;
}

/** Standard OP_RETURN locking script: 6a + push(len) + data. */
export function opReturnScriptHex(dataHex: string): string {
  const data = fromHex(dataHex);
  if (data.length > 75) throw new Error("OP_RETURN push too long for single-byte opcode");
  return `6a${data.length.toString(16).padStart(2, "0")}${toHex(data)}`;
}

/** Electrum / Esplora scripthash = reverse(sha256(script)). */
export function esploraScriptHash(scriptHex: string): string {
  return toHex(reverseBytes(sha256(fromHex(scriptHex))));
}

export function hash160Hex(bytes: Uint8Array): string {
  return toHex(ripemd160(sha256(bytes)));
}

export function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export type HexOverlap = {
  name: string;
  haystackBytes: number;
  containsSkynt: boolean;
  longestCommonBytes: number;
};

export type SkyntOpReturnView = {
  dataHex: string;
  scriptHex: string;
  scriptHash: string;
  postedHex: typeof POSTED_OP_RETURN_HEX;
  postedLast20: string;
  postedScriptHex: string;
  postedScriptHash: string;
  equalsPostedLast20: boolean;
  containsPosted: boolean;
};

export type SkyntSignatureView = {
  tooShortToBeSecpSig: true;
  bytes: 20;
  secpNeedsBytes: 64;
  bip322: {
    header: number;
    bytes: number;
    r: string;
    s: string;
    containsSkynt: boolean;
  };
  stateSig: {
    hex: typeof UNIFIED_STATE_SIG;
    first20: string;
    last20: string;
    containsSkynt: boolean;
  };
  genesisPubHash160: typeof GENESIS_HASH160;
  equalsGenesisHash160: boolean;
};

export type SkyntDerivedTxids = {
  sha256: string;
  doubleSha256: string;
  padLeft: string;
  padRight: string;
};

export type SkyntBitcoinWitness = {
  kind: "skynt-bitcoin-witness";
  version: "1.0.0";
  skyntLedger: typeof SKYNT_LEDGER_ADDR;
  hash160Hex: string;
  opReturn: SkyntOpReturnView;
  signatures: SkyntSignatureView;
  derivedTxids: SkyntDerivedTxids;
  overlaps: HexOverlap[];
  honesty: {
    twentyBytesIsNotASignature: true;
    costumeScriptIsNotAUtxo: true;
    noPostedHexOverlap: boolean;
    doesNotMint137Btc: true;
    note: string;
  };
};

export type SkyntWitnessLive = {
  source: "mempool.space";
  control: {
    genesisTxid: typeof BITCOIN_GENESIS_TXID;
    found: boolean;
    coinbaseHasSkynt: boolean;
    coinbaseHasPostedOpReturn: boolean;
  };
  opReturnSkyntTxCount: number;
  opReturnPostedTxCount: number;
  derivedTxidsFound: string[];
};

export function skyntPayloadHex(ledger = SKYNT_LEDGER_ADDR): string {
  const hex = ledger.replace(/^skynt:/i, "").replace(/^0x/i, "");
  if (!/^[0-9a-fA-F]{40}$/.test(hex)) throw new Error("SKYNT ledger payload is not 20 bytes");
  return hex.toLowerCase();
}

export function buildSkyntBitcoinWitness(ledger = SKYNT_LEDGER_ADDR): SkyntBitcoinWitness {
  const dataHex = skyntPayloadHex(ledger);
  const h160 = fromHex(dataHex);
  const scriptHex = opReturnScriptHex(dataHex);
  const postedScriptHex = opReturnScriptHex(POSTED_OP_RETURN_HEX);
  const postedLast20 = POSTED_OP_RETURN_HEX.slice(-40);
  const sig = b64ToBytes(BIP322_SIGNATURE_B64);
  const r = toHex(sig.slice(1, 33));
  const s = toHex(sig.slice(33, 65));
  const genesisH160 = hash160Hex(fromHex(GENESIS_PUBKEY_UNCOMPRESSED));
  if (genesisH160 !== GENESIS_HASH160) {
    throw new Error("genesis pubkey hash160 drifted");
  }

  const overlaps: HexOverlap[] = [
    { name: "posted-opreturn", haystackBytes: POSTED_OP_RETURN_HEX.length / 2, containsSkynt: hexContains(POSTED_OP_RETURN_HEX, dataHex), longestCommonBytes: longestCommonHexBytes(POSTED_OP_RETURN_HEX, dataHex) },
    { name: "bip322-r", haystackBytes: 32, containsSkynt: hexContains(r, dataHex), longestCommonBytes: longestCommonHexBytes(r, dataHex) },
    { name: "bip322-s", haystackBytes: 32, containsSkynt: hexContains(s, dataHex), longestCommonBytes: longestCommonHexBytes(s, dataHex) },
    { name: "stateSig", haystackBytes: 32, containsSkynt: hexContains(UNIFIED_STATE_SIG, dataHex), longestCommonBytes: longestCommonHexBytes(UNIFIED_STATE_SIG, dataHex) },
    { name: "genesis-hash160", haystackBytes: 20, containsSkynt: hexContains(GENESIS_HASH160, dataHex), longestCommonBytes: longestCommonHexBytes(GENESIS_HASH160, dataHex) },
  ];
  const noPosted = !overlaps[0].containsSkynt;

  return {
    kind: "skynt-bitcoin-witness",
    version: "1.0.0",
    skyntLedger: ledger as typeof SKYNT_LEDGER_ADDR,
    hash160Hex: dataHex,
    opReturn: {
      dataHex,
      scriptHex,
      scriptHash: esploraScriptHash(scriptHex),
      postedHex: POSTED_OP_RETURN_HEX,
      postedLast20,
      postedScriptHex,
      postedScriptHash: esploraScriptHash(postedScriptHex),
      equalsPostedLast20: dataHex === postedLast20,
      containsPosted: hexContains(POSTED_OP_RETURN_HEX, dataHex),
    },
    signatures: {
      tooShortToBeSecpSig: true,
      bytes: 20,
      secpNeedsBytes: 64,
      bip322: {
        header: sig[0] ?? 0,
        bytes: sig.length,
        r,
        s,
        containsSkynt: hexContains(r + s, dataHex),
      },
      stateSig: {
        hex: UNIFIED_STATE_SIG,
        first20: UNIFIED_STATE_SIG.slice(0, 40),
        last20: UNIFIED_STATE_SIG.slice(-40),
        containsSkynt: hexContains(UNIFIED_STATE_SIG, dataHex),
      },
      genesisPubHash160: GENESIS_HASH160,
      equalsGenesisHash160: dataHex === GENESIS_HASH160,
    },
    derivedTxids: {
      sha256: toHex(sha256(h160)),
      doubleSha256: toHex(sha256(sha256(h160))),
      padLeft: `000000000000000000000000${dataHex}`,
      padRight: `${dataHex}000000000000000000000000`,
    },
    overlaps,
    honesty: {
      twentyBytesIsNotASignature: true,
      costumeScriptIsNotAUtxo: true,
      noPostedHexOverlap: noPosted,
      doesNotMint137Btc: true,
      note: "SKYNT 20 bytes can be wrapped as OP_RETURN 6a14… or sliced against BIP-322 r/s. Neither is a live Bitcoin witness. 20 bytes cannot be a secp256k1 signature. Posted OP_RETURN ff7f8192… is a different 24-byte blob.",
    },
  };
}
