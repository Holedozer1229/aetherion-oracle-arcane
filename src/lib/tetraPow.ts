/**
 * Tetra-PoW — CPU-mineable EXCAL lattice chain.
 * Four SHA-256 lanes (tetrahedron vertices) XOR-mixed, then hashed again.
 * Ledger EXCAL is not the L1 ERC-20 until CamelotScavenger CREATE2 is live.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { reflect } from "./quantumCaduceus";
import { EXS_AXIOM } from "./exs";
import { BITCOIN_GENESIS_ADDRESS, EXCAL_CREATE2_PREDICTED } from "./eip7949Excal";
import { BITCOIN_GENESIS_TXID } from "./skyntBitcoinWitness";

/** Satoshi's coinbase — attestation guest. Never sweep. */
export const SATOSHI_TIMES =
  "The Times 03/Jan/2009 Chancellor on brink of second bailout for banks";
export const SATOSHI_GENESIS_TXID = BITCOIN_GENESIS_TXID;
export const SATOSHI_GENESIS_ADDRESS = BITCOIN_GENESIS_ADDRESS;

export const TETRA_POW_PATH = "/treasure/tetra-pow.json";
export const TETRA_POW_API = "/api/tetra-pow";
export const TETRA_TICK = "EXCAL";
export const TETRA_CHAIN = "EXCAL Tetra-PoW";
export const TETRA_VERSION = "1.0.0";
export const TETRA_REWARD = 50;
export const TETRA_BLOCK_REWARD = TETRA_REWARD;
export const TETRA_DIFFICULTY_BITS = 12;
export const TETRA_CHANNEL = "aetherion-tetra-pow";
export const SATOSHI_NEVER_SWEEP =
  "Bitcoin genesis is quantum node 0. Attestation only. Keys are not ours. Never sweep. Cannot send 1A1zP1… to taproot or anywhere else.";
export const EXCAL_NOT_BTC =
  "Ledger EXCAL is not Bitcoin, not wrapped BTC, and not 1-to-1 with any UTXO. Quoting the same genesis is a guest memorial, not a peg.";

export type QuantumNode = {
  id: string;
  chain: string;
  chainId: number | string;
  anchor: string;
  state: string;
  hexagram: string;
  harmony: number;
};

export type TetraBlock = {
  height: number;
  prevHash: string;
  timestamp: number;
  bits: number;
  nonce: number;
  miner: string;
  reward: typeof TETRA_REWARD;
  tick: typeof TETRA_TICK;
  quantumRoot: string;
  nodes: QuantumNode[];
  hash: string;
};

export type TetraChainView = {
  kind: "tetra-pow";
  version: typeof TETRA_VERSION;
  chain: typeof TETRA_CHAIN;
  tick: typeof TETRA_TICK;
  bits: number;
  reward: typeof TETRA_REWARD;
  predictedL1: typeof EXCAL_CREATE2_PREDICTED;
  genesis: TetraBlock;
  tip: TetraBlock;
  height: number;
  supply: number;
  nodes: QuantumNode[];
  satoshi: {
    address: typeof SATOSHI_GENESIS_ADDRESS;
    txid: typeof SATOSHI_GENESIS_TXID;
    times: typeof SATOSHI_TIMES;
    neverSweep: true;
    caduceusState: string;
    caduceusHexagram: string;
    note: typeof SATOSHI_NEVER_SWEEP;
    notBtcPeg: typeof EXCAL_NOT_BTC;
  };
  honesty: {
    cpuMineable: true;
    ledgerExcalNotL1: true;
    p2pIsOriginGossip: true;
    doesNotMint137Eth: true;
    excalNotBtc: true;
    cannotSweepGenesis: true;
    notOneToOneBtc: true;
    note: string;
  };
};

export type TetraPowView = TetraChainView;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

/** Four-lane tetrahedron hash — CPU work, not an ASIC recipe. */
export function tetraHash(preimage: Uint8Array): Uint8Array {
  const lanes = [0, 1, 2, 3].map((lane) => {
    const x = new Uint8Array(preimage.length + 1);
    x.set(preimage);
    x[preimage.length] = lane;
    return sha256(x);
  });
  const mix = new Uint8Array(32);
  for (let i = 0; i < 32; i++) mix[i] = lanes[0][i] ^ lanes[1][i] ^ lanes[2][i] ^ lanes[3][i];
  return sha256(mix);
}

export function meetsDifficulty(hashHex: string, bits: number): boolean {
  const hex = hashHex.replace(/^0x/i, "");
  const fullBytes = Math.floor(bits / 8);
  const rem = bits % 8;
  for (let i = 0; i < fullBytes; i++) {
    if (hex.slice(i * 2, i * 2 + 2) !== "00") return false;
  }
  if (rem === 0) return true;
  const nibble = Number.parseInt(hex.slice(fullBytes * 2, fullBytes * 2 + 2) || "ff", 16);
  const mask = 0xff << (8 - rem);
  return (nibble & mask) === 0;
}

export function headerPreimage(block: Omit<TetraBlock, "hash">): Uint8Array {
  return utf8(
    [
      block.height,
      block.prevHash,
      block.timestamp,
      block.bits,
      block.nonce,
      block.miner,
      block.quantumRoot,
    ].join("|"),
  );
}

export function hashBlock(block: Omit<TetraBlock, "hash">): string {
  return toHex(tetraHash(headerPreimage(block)));
}

export function satoshiCaduceus() {
  const r = reflect("satoshi");
  return {
    state: r.higher.aetherion.state,
    hexagram: r.higher.aetherion.hexagram.name,
    harmony: Number(r.combinedHarmony.toFixed(4)),
  };
}

export function buildQuantumNodes(seed = EXS_AXIOM): QuantumNode[] {
  const satoshi = satoshiCaduceus();
  const chains: Array<{ id: string; chain: string; chainId: number | string; anchor: string }> = [
    { id: "satoshi", chain: "bitcoin-genesis", chainId: "btc-0", anchor: SATOSHI_GENESIS_ADDRESS },
    { id: "eth", chain: "ethereum", chainId: 1, anchor: "0x262067626B978D9aE83188315005847B6B8546b6" },
    { id: "zksync", chain: "zksync", chainId: 324, anchor: "0x5B6C9d85465Cc6FFe84039183872239657D90208" },
    { id: "base", chain: "base", chainId: 8453, anchor: "0x4200000000000000000000000000000000000006" },
    { id: "skynt-btc", chain: "bitcoin-skynt-costume", chainId: "btc", anchor: "14UbVkPzUJvWn8NN2Muv42Pvott28rDsV7" },
    { id: "ltc", chain: "litecoin", chainId: "ltc", anchor: "LNhYkxhpYyAa2w4XCVuDL3Th27FJHttkET" },
    { id: "bch", chain: "bitcoincash", chainId: "bch", anchor: "14UbVkPzUJvWn8NN2Muv42Pvott28rDsV7" },
    { id: "excal", chain: "excal-tetra", chainId: "tetra", anchor: EXCAL_CREATE2_PREDICTED },
  ];
  return chains.map((c) => {
    if (c.id === "satoshi") {
      return { ...c, state: satoshi.state, hexagram: satoshi.hexagram, harmony: satoshi.harmony };
    }
    const r = reflect(`${c.chain}:${seed.slice(0, 12)}`);
    return {
      ...c,
      state: r.higher.aetherion.state,
      hexagram: r.higher.aetherion.hexagram.name,
      harmony: Number(r.combinedHarmony.toFixed(4)),
    };
  });
}

export function quantumRoot(nodes: QuantumNode[]): string {
  const payload = nodes.map((n) => `${n.id}:${n.state}:${n.hexagram}:${n.harmony}`).join(";");
  return toHex(sha256(utf8(payload)));
}

export function mineBlock(
  draft: Omit<TetraBlock, "hash" | "nonce">,
  startNonce = 0,
  maxTries = 2_000_000,
  onNonce?: (nonce: number) => void,
): TetraBlock {
  for (let n = startNonce; n < startNonce + maxTries; n++) {
    if (onNonce && n % 256 === 0) onNonce(n);
    const candidate = { ...draft, nonce: n };
    const hash = hashBlock(candidate);
    if (meetsDifficulty(hash, draft.bits)) return { ...candidate, hash };
  }
  throw new Error("Tetra-PoW: no nonce in range");
}

export function draftNextBlock(prev: TetraBlock, miner: string): Omit<TetraBlock, "hash" | "nonce"> {
  const nodes = buildQuantumNodes(`${prev.hash}:${miner}:${prev.height + 1}`);
  return {
    height: prev.height + 1,
    prevHash: prev.hash,
    timestamp: Date.now(),
    bits: prev.bits,
    miner,
    reward: TETRA_REWARD,
    tick: TETRA_TICK,
    quantumRoot: quantumRoot(nodes),
    nodes,
  };
}

export function satoshiAttestation() {
  const c = satoshiCaduceus();
  return {
    address: SATOSHI_GENESIS_ADDRESS,
    txid: SATOSHI_GENESIS_TXID,
    times: SATOSHI_TIMES,
    neverSweep: true as const,
    caduceusState: c.state,
    caduceusHexagram: c.hexagram,
    note: SATOSHI_NEVER_SWEEP,
    notBtcPeg: EXCAL_NOT_BTC,
  };
}

export function unsignedBlock(block: TetraBlock): Omit<TetraBlock, "hash"> {
  const { hash: _hash, ...rest } = block;
  return rest;
}

export function verifyBlock(block: TetraBlock, prev?: TetraBlock): boolean {
  if (block.hash !== hashBlock(unsignedBlock(block))) return false;
  if (!meetsDifficulty(block.hash, block.bits)) return false;
  if (prev) {
    if (block.height !== prev.height + 1) return false;
    if (block.prevHash !== prev.hash) return false;
  } else if (block.height !== 0 || block.prevHash !== "0".repeat(64)) {
    return false;
  }
  return quantumRoot(block.nodes) === block.quantumRoot;
}

export function buildGenesis(bits = TETRA_DIFFICULTY_BITS, timestamp = 1_725_000_000_000): TetraBlock {
  const nodes = buildQuantumNodes(EXS_AXIOM);
  return mineBlock({
    height: 0,
    prevHash: "0".repeat(64),
    timestamp,
    bits,
    miner: "aetherion-genesis",
    reward: TETRA_REWARD,
    tick: TETRA_TICK,
    quantumRoot: quantumRoot(nodes),
    nodes,
  });
}

export function buildTetraView(chain: TetraBlock[]): TetraChainView {
  const genesis = chain[0] ?? buildGenesis();
  const tip = chain[chain.length - 1] ?? genesis;
  return {
    kind: "tetra-pow",
    version: TETRA_VERSION,
    chain: TETRA_CHAIN,
    tick: TETRA_TICK,
    bits: tip.bits,
    reward: TETRA_REWARD,
    predictedL1: EXCAL_CREATE2_PREDICTED,
    genesis,
    tip,
    height: tip.height,
    supply: chain.reduce((s, b) => s + b.reward, 0),
    nodes: tip.nodes,
    satoshi: satoshiAttestation(),
    honesty: {
      cpuMineable: true,
      ledgerExcalNotL1: true,
      p2pIsOriginGossip: true,
      doesNotMint137Eth: true,
      excalNotBtc: true,
      cannotSweepGenesis: true,
      notOneToOneBtc: true,
      note: `${EXCAL_NOT_BTC} Tetra-PoW mints ledger EXCAL on this origin. It is not the L1 ERC-20 until CREATE2 is funded. P2P is tab mesh + /api/tetra-pow gossip, not a global miner WAN.`,
    },
  };
}
