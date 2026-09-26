/**
 * Cross-chain costume of the SKYNT 20-byte ledger.
 * Same width as an EVM address and a Bitcoin-family hash160.
 * Live emptiness does not mint 137 ETH / LTC / BCH.
 */

import { keccak_256 } from "@noble/hashes/sha3.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { base58, base58check, bech32 } from "@scure/base";
import { SKYNT_LEDGER_ADDR, SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import { TREASURE_VAULT } from "./pirateTreasureFunding";
import { skyntPayloadHex } from "./skyntBitcoinWitness";

const b58c = base58check(sha256);

function versioned(hash160: Uint8Array, version: number): string {
  const payload = new Uint8Array(21);
  payload[0] = version;
  payload.set(hash160, 1);
  return b58c.encode(payload);
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export const SKYNT_CHAIN_FINGERPRINT_PATH = "/treasure/skynt-as-bitcoin.json";

export const SKYNT_EVM_RPCS = [
  { id: "ethereum", name: "Ethereum L1", chainId: 1, rpc: "https://ethereum.publicnode.com" },
  { id: "zksync", name: "zkSync Era", chainId: 324, rpc: "https://mainnet.era.zksync.io" },
  { id: "base", name: "Base", chainId: 8453, rpc: "https://mainnet.base.org" },
  { id: "optimism", name: "Optimism", chainId: 10, rpc: "https://mainnet.optimism.io" },
  { id: "arbitrum", name: "Arbitrum One", chainId: 42161, rpc: "https://arb1.arbitrum.io/rpc" },
  { id: "scroll", name: "Scroll", chainId: 534352, rpc: "https://rpc.scroll.io" },
  { id: "linea", name: "Linea", chainId: 59144, rpc: "https://rpc.linea.build" },
  { id: "polygon", name: "Polygon", chainId: 137, rpc: "https://polygon-bor-rpc.publicnode.com" },
  { id: "blast", name: "Blast", chainId: 81457, rpc: "https://rpc.blast.io" },
  { id: "mode", name: "Mode", chainId: 34443, rpc: "https://mainnet.mode.network" },
  { id: "zkevm", name: "Polygon zkEVM", chainId: 1101, rpc: "https://zkevm-rpc.com" },
  { id: "bsc", name: "BNB Chain", chainId: 56, rpc: "https://bsc-dataseed.binance.org" },
  { id: "avalanche", name: "Avalanche C", chainId: 43114, rpc: "https://api.avax.network/ext/bc/C/rpc" },
  { id: "gnosis", name: "Gnosis", chainId: 100, rpc: "https://rpc.gnosischain.com" },
  { id: "mantle", name: "Mantle", chainId: 5000, rpc: "https://rpc.mantle.xyz" },
] as const;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function eip55Address(hex20: string): `0x${string}` {
  const h = hex20.replace(/^0x/i, "").toLowerCase();
  if (!/^[0-9a-f]{40}$/.test(h)) throw new Error("not 20 bytes");
  const hash = toHex(keccak_256(new TextEncoder().encode(h)));
  let out = "0x";
  for (let i = 0; i < 40; i++) {
    out += Number.parseInt(hash[i], 16) >= 8 ? h[i].toUpperCase() : h[i];
  }
  return out as `0x${string}`;
}

export function tronBase58(hash160: Uint8Array): string {
  const payload = new Uint8Array(21);
  payload[0] = 0x41;
  payload.set(hash160, 1);
  const chk = sha256(sha256(payload)).slice(0, 4);
  const full = new Uint8Array(25);
  full.set(payload);
  full.set(chk, 21);
  return base58.encode(full);
}

export type SkyntUtxoCostume = {
  family: string;
  address: string;
};

export type SkyntEvmLive = {
  id: string;
  name: string;
  chainId: number;
  wei: string;
  nonce: number;
  hasCode: boolean;
  rpcOk: boolean;
};

export type SkyntUtxoLive = {
  family: string;
  address: string;
  sats: number;
  txs: number;
  ok: boolean;
};

export type SkyntChainFingerprint = {
  kind: "skynt-chain-fingerprint";
  version: "1.0.0";
  skyntLedger: typeof SKYNT_LEDGER_ADDR;
  evmAddress: `0x${string}`;
  equalsSkyntPortfolio: false | boolean;
  equalsTreasureVault: false | boolean;
  encodings: {
    evm: `0x${string}`;
    bitcoinP2pkh: string;
    litecoinP2pkh: string;
    litecoinP2wpkh: string;
    bitcoinCashLegacy: string;
    dogeP2pkh: string;
    dashP2pkh: string;
    ravenP2pkh: string;
    tron: string;
  };
  notSolanaPubkey: true;
  evm?: SkyntEvmLive[];
  utxo?: SkyntUtxoLive[];
  liveHits: number;
  closestFamily: "evm-address-shape" | "utxo-hash160" | "live-hit";
  verdict: string;
  honesty: {
    costumeOnly: true;
    notL2EthAlready: boolean;
    doesNotMint137: true;
    note: string;
  };
};

export function buildSkyntChainFingerprint(): SkyntChainFingerprint {
  const h160 = fromHex(skyntPayloadHex());
  const evm = eip55Address(toHex(h160));
  const btc = versioned(h160, 0x00);
  return {
    kind: "skynt-chain-fingerprint",
    version: "1.0.0",
    skyntLedger: SKYNT_LEDGER_ADDR,
    evmAddress: evm,
    equalsSkyntPortfolio: evm.toLowerCase() === SKYNT_SOURCE_WALLET.toLowerCase(),
    equalsTreasureVault: evm.toLowerCase() === TREASURE_VAULT.toLowerCase(),
    encodings: {
      evm,
      bitcoinP2pkh: btc,
      litecoinP2pkh: versioned(h160, 0x30),
      litecoinP2wpkh: bech32.encode("ltc", [0, ...bech32.toWords(h160)]),
      bitcoinCashLegacy: btc,
      dogeP2pkh: versioned(h160, 0x1e),
      dashP2pkh: versioned(h160, 0x4c),
      ravenP2pkh: versioned(h160, 0x3c),
      tron: tronBase58(h160),
    },
    notSolanaPubkey: true,
    liveHits: 0,
    closestFamily: "evm-address-shape",
    verdict:
      "20 bytes match Ethereum address width (and every EVM L2). Not LTC/BCH-specific. Empty until live probes attach.",
    honesty: {
      costumeOnly: true,
      notL2EthAlready: true,
      doesNotMint137: true,
      note: "Strip skynt: and you have a checksummed EVM address. That is a costume. The live SKYNT portfolio is 0x5592…, not this payload. 137 ETH stays ledger-only.",
    },
  };
}

export function applySkyntChainLive(
  fp: SkyntChainFingerprint,
  evm: SkyntEvmLive[],
  utxo: SkyntUtxoLive[],
): SkyntChainFingerprint {
  const evmHits = evm.filter((e) => e.rpcOk && (e.wei !== "0" || e.hasCode || e.nonce > 0));
  const utxoHits = utxo.filter((u) => u.ok && (u.sats > 0 || u.txs > 0));
  const liveHits = evmHits.length + utxoHits.length;
  const evmOk = evm.filter((e) => e.rpcOk).length;
  let closestFamily: SkyntChainFingerprint["closestFamily"] = "evm-address-shape";
  let verdict =
    `Looks like Ethereum: ${fp.encodings.evm}. ${evmOk} EVM RPCs report 0 wei / no code / nonce 0, including zkSync and Base. LTC ${fp.encodings.litecoinP2pkh}, BCH-legacy ${fp.encodings.bitcoinCashLegacy}, DOGE/DASH/RVN/TRON also empty. Not the SKYNT portfolio ${SKYNT_SOURCE_WALLET}.`;
  if (liveHits > 0) {
    closestFamily = evmHits.length ? "live-hit" : "utxo-hash160";
    const names = [...evmHits.map((e) => e.id), ...utxoHits.map((u) => u.family)].join(", ");
    verdict = `Live activity on: ${names}. Still a re-encoding of the same 20 bytes — not a key, not 137 ETH.`;
  }
  return {
    ...fp,
    evm,
    utxo,
    liveHits,
    closestFamily,
    verdict,
    honesty: {
      ...fp.honesty,
      notL2EthAlready: evmHits.length === 0,
    },
  };
}
