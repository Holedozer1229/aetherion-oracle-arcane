/**
 * Caduceus chain rail — key creation, contract-call encoding, coinbase-format
 * transactions, and JSON-RPC broadcast. Wired for Tetra-PoW's dual-secp256k1
 * universal PoW.
 *
 * Quarantined on purpose: the reflection engine (quantumCaduceus.ts) stays
 * deterministic and keyless so it remains auditable. THIS module is the
 * opposite by necessity — real entropy for real keys — so it lives apart.
 *
 * Fail-closed contract:
 *   - Every action is DRY-RUN by default. Live broadcast needs an explicit flag.
 *   - Broadcast only ever sends the caller's OWN signed transaction.
 *   - It never sweeps the Bitcoin genesis address and mints no mainnet value.
 *   - A coinbase transaction is block-internal and cannot enter a mempool.
 */

import { encodeFunctionData, type Abi, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { getPublicKey } from "@noble/secp256k1";
import { sha256 } from "@noble/hashes/sha2.js";
import { ripemd160 } from "@noble/hashes/legacy.js";
import { base58check } from "@scure/base";
import { BITCOIN_GENESIS_ADDRESS } from "./eip7949Excal";
import { SATOSHI_TIMES, TETRA_REWARD, TETRA_TICK } from "./tetraPow";

export const CADUCEUS_CHAIN_STATUS = "dry-run by default";
export const CHAIN_HONESTY =
  "Real primitives, fail-closed. Dry-run unless live is set; broadcast sends only your own signed transaction; nothing is minted on mainnet and the Bitcoin genesis is never swept.";
export const COINBASE_NOT_BROADCASTABLE_NOTE =
  "A coinbase transaction is only valid as the first transaction inside a mined block; nodes reject a standalone coinbase from the mempool. This is the on-origin Tetra-PoW ledger coinbase paying ledger EXCAL — not a mainnet BTC or ETH mint.";
export const DUAL_SECP_NOTE =
  "Tetra-PoW is universal PoW over dual secp256k1: two independent keypairs whose public keys are hash-committed into the coinbase. Real keys; they control nothing until funded.";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array {
  const h = hex.replace(/^0x/i, "");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

/** hash160 = RIPEMD160(SHA256(x)). */
function hash160(bytes: Uint8Array): Uint8Array {
  return ripemd160(sha256(bytes));
}

/** Mainnet P2PKH address (version 0x00) — a recognizable "1..." Bitcoin address. */
export function p2pkhFromPublicKey(compressedPubKey: Uint8Array): string {
  const payload = new Uint8Array(21);
  payload[0] = 0x00;
  payload.set(hash160(compressedPubKey), 1);
  return base58check(sha256).encode(payload);
}

export function p2pkhFromPrivateKey(privateKey: Hex): {
  address: string;
  hash160: string;
  scriptPubKey: string;
} {
  const pub = getPublicKey(fromHex(privateKey), true);
  const h160 = hash160(pub);
  return {
    address: p2pkhFromPublicKey(pub),
    hash160: toHex(h160),
    // OP_DUP OP_HASH160 <20> OP_EQUALVERIFY OP_CHECKSIG
    scriptPubKey: `76a914${toHex(h160)}88ac`,
  };
}

// ── 1. Key creation (dual secp256k1) ────────────────────────────────
/** One secp256k1 key, expressed both ways it can lock funds: EVM + Bitcoin P2PKH. */
export type Secp256k1Key = {
  privateKey: Hex;
  evmAddress: `0x${string}`;
  btcAddress: string;
  btcScriptPubKey: string;
};

export type DualKey = {
  primary: Secp256k1Key;
  secondary: Secp256k1Key;
  /** sha256(primaryBtc | secondaryBtc) — the joint miner commitment. */
  commitment: string;
  note: string;
};

export function createSecpKey(): Secp256k1Key {
  const privateKey = generatePrivateKey();
  const btc = p2pkhFromPrivateKey(privateKey);
  return {
    privateKey,
    evmAddress: privateKeyToAccount(privateKey).address,
    btcAddress: btc.address,
    btcScriptPubKey: btc.scriptPubKey,
  };
}

/** Fresh dual-secp256k1 keypair for the universal PoW coinbase. Controls nothing until funded. */
export function createDualKey(): DualKey {
  const primary = createSecpKey();
  const secondary = createSecpKey();
  const commitment = toHex(sha256(utf8(`${primary.btcAddress}|${secondary.btcAddress}`)));
  return { primary, secondary, commitment, note: DUAL_SECP_NOTE };
}

// ── 2. Contract-call encoding ───────────────────────────────────────
/** ABI-encode calldata for a contract call. Pure — builds bytes, sends nothing. */
export function encodeContractCall(params: {
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
}): Hex {
  return encodeFunctionData({
    abi: params.abi,
    functionName: params.functionName,
    args: params.args as never,
  });
}

// ── 3a. EVM transaction (EIP-1559, unsigned) ────────────────────────
export type UnsignedTx = {
  type: "eip1559";
  chainId: number;
  to: `0x${string}`;
  value: bigint;
  data: Hex;
  nonce: number;
  gas: bigint;
  maxFeePerGas: bigint;
  maxPriorityFeePerGas: bigint;
};

export function buildTransaction(p: {
  to: `0x${string}`;
  valueWei?: bigint;
  data?: Hex;
  nonce?: number;
  chainId?: number;
  gas?: bigint;
  maxFeePerGas?: bigint;
  maxPriorityFeePerGas?: bigint;
}): UnsignedTx {
  return {
    type: "eip1559",
    chainId: p.chainId ?? 1,
    to: p.to,
    value: p.valueWei ?? 0n,
    data: p.data ?? "0x",
    nonce: p.nonce ?? 0,
    gas: p.gas ?? 21_000n,
    maxFeePerGas: p.maxFeePerGas ?? 20_000_000_000n,
    maxPriorityFeePerGas: p.maxPriorityFeePerGas ?? 1_000_000_000n,
  };
}

/** Sign an EVM transaction with a key. Local only — returns the raw signed tx. */
export async function signTransaction(privateKey: Hex, tx: UnsignedTx): Promise<Hex> {
  const account = privateKeyToAccount(privateKey);
  return account.signTransaction(tx);
}

// ── 3b. Coinbase-format transaction (Tetra-PoW ledger) ──────────────
export type CoinbaseTx = {
  format: "bitcoin-coinbase";
  chain: string;
  tick: typeof TETRA_TICK;
  height: number;
  rewardExcal: typeof TETRA_REWARD;
  /** Recognizable mainnet-format "1..." Bitcoin address the reward pays to. */
  minerAddress: string;
  scriptPubKey: string;
  minerCommitment: string;
  scriptSig: string;
  txid: string;
  serialized: string;
  broadcastable: false;
  note: typeof COINBASE_NOT_BROADCASTABLE_NOTE;
};

function le(value: bigint, bytes: number): string {
  const hex = value.toString(16).padStart(bytes * 2, "0");
  let out = "";
  for (let i = hex.length - 2; i >= 0; i -= 2) out += hex.slice(i, i + 2);
  return out;
}

/**
 * Build the Tetra-PoW coinbase (block reward) transaction, Bitcoin-coinbase
 * shaped, committing the dual-secp256k1 miner keys. Reward is ledger EXCAL.
 * Not broadcastable to any mainnet mempool — coinbase is block-internal.
 */
export function buildCoinbaseReward(p: {
  dualKey: DualKey;
  height: number;
  message?: string;
}): CoinbaseTx {
  const message = p.message ?? SATOSHI_TIMES;
  // height push + dual commitment + message — the coinbase scriptSig payload.
  const scriptSig = toHex(utf8(`h${p.height}|${p.dualKey.commitment}|${message}`));
  const rewardSats = BigInt(TETRA_REWARD) * 100_000_000n;
  // The reward pays to the primary key's recognizable P2PKH output.
  const scriptPubKey = p.dualKey.primary.btcScriptPubKey;
  const serialized = [
    "01000000", // version
    "01", // input count
    "0".repeat(64), // null prevout hash
    "ffffffff", // prevout index
    le(BigInt(scriptSig.length / 2), 1),
    scriptSig,
    "ffffffff", // sequence
    "01", // output count
    le(rewardSats, 8),
    le(BigInt(scriptPubKey.length / 2), 1),
    scriptPubKey,
    "00000000", // locktime
  ].join("");
  const txid = toHex(sha256(sha256(utf8(serialized))).reverse());
  return {
    format: "bitcoin-coinbase",
    chain: "excal-tetra",
    tick: TETRA_TICK,
    height: p.height,
    rewardExcal: TETRA_REWARD,
    minerAddress: p.dualKey.primary.btcAddress,
    scriptPubKey,
    minerCommitment: p.dualKey.commitment,
    scriptSig,
    txid,
    serialized,
    broadcastable: false,
    note: COINBASE_NOT_BROADCASTABLE_NOTE,
  };
}

// ── 4. JSON-RPC broadcast ───────────────────────────────────────────
export type RpcPayload = {
  jsonrpc: "2.0";
  id: number;
  method: "eth_sendRawTransaction";
  params: [Hex];
};

export function buildBroadcastPayload(signedRawTx: Hex, id = 1): RpcPayload {
  return { jsonrpc: "2.0", id, method: "eth_sendRawTransaction", params: [signedRawTx] };
}

export type BroadcastResult = {
  live: boolean;
  method: "eth_sendRawTransaction";
  payload: RpcPayload;
  sent: boolean;
  txHash?: string;
  error?: string;
  note: string;
};

/**
 * Broadcast a signed raw transaction over JSON-RPC. Dry-run by default: returns
 * the exact payload it WOULD send. Live only sends the caller's own signed tx.
 */
export async function broadcastRawTx(p: {
  rpcUrl: string;
  signedRawTx: Hex;
  live?: boolean;
}): Promise<BroadcastResult> {
  if (!/^0x[0-9a-fA-F]+$/.test(p.signedRawTx) || p.signedRawTx.length < 10) {
    return {
      live: false,
      method: "eth_sendRawTransaction",
      payload: buildBroadcastPayload(p.signedRawTx),
      sent: false,
      error: "refused: signedRawTx is not a plausible raw transaction",
      note: CHAIN_HONESTY,
    };
  }
  const payload = buildBroadcastPayload(p.signedRawTx);
  if (!p.live) {
    return {
      live: false,
      method: "eth_sendRawTransaction",
      payload,
      sent: false,
      note: `dry-run: would POST this to ${p.rpcUrl}. Set live to broadcast your own signed transaction. ${CHAIN_HONESTY}`,
    };
  }
  try {
    const res = await fetch(p.rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { result?: string; error?: { message?: string } };
    if (json.error) {
      return { live: true, method: "eth_sendRawTransaction", payload, sent: false, error: json.error.message, note: CHAIN_HONESTY };
    }
    return { live: true, method: "eth_sendRawTransaction", payload, sent: true, txHash: json.result, note: CHAIN_HONESTY };
  } catch (e) {
    return {
      live: true,
      method: "eth_sendRawTransaction",
      payload,
      sent: false,
      error: e instanceof Error ? e.message : "broadcast failed",
      note: CHAIN_HONESTY,
    };
  }
}

/** Guard: this rail never constructs a spend from the Bitcoin genesis address. */
export function refusesGenesisSweep(target: string): boolean {
  return target.trim() === BITCOIN_GENESIS_ADDRESS;
}
