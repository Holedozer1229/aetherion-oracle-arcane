/**
 * Merkaba Bitcoin daemon — continuous dual-SHA256 (bitcoin-isomorph) header hunt.
 *
 * Fetches live block templates from mempool.space (mainnet/signet/testnet4) or
 * bitcoind getblocktemplate (regtest). Writes status for 24/7 monitoring.
 *
 * Honesty: mainnet CPU mining has effectively zero chance of a block find at
 * ~600 EH/s network hashrate. Signet/regtest are for learning and integration tests.
 */

import { base58check, bech32 } from "@scure/base";
import { sha256 } from "@noble/hashes/sha2.js";
import {
  attemptBitcoinBlockSync,
  bitsToTarget,
  fetchMineTemplateMeta,
  hashMeetsTarget,
  MINE_HONESTY,
  type TipBlockMeta,
} from "../bitcoinBlockMine";
import { createDualKey, type DualKey } from "../caduceusChain";
import { genesisTip, type BlockTip } from "../retrocausalBlockFire";
import { BITCOIN_GENESIS_TXID } from "../skyntBitcoinWitness";

export const MERKABA_BTC_DAEMON_HONESTY =
  "Continuous Merkaba bitcoin-isomorph (= dual SHA-256) header hunt against a live block template. Mainnet CPU odds are effectively zero (~600 EH/s network). Signet/testnet4/regtest are for learning and integration. Reward only if a valid header is found AND accepted via submitblock. Orchestration does not bypass Bitcoin consensus.";

export type BtcNetwork = "mainnet" | "signet" | "testnet4" | "regtest";

export type BtcNetworkConfig = {
  id: BtcNetwork;
  label: string;
  mempoolPrefix: string | null;
  defaultRpcPort: number;
  mainnetCpuOddsNearZero: boolean;
  learningNetwork: boolean;
};

export const BTC_NETWORKS: Record<BtcNetwork, BtcNetworkConfig> = {
  mainnet: {
    id: "mainnet",
    label: "Bitcoin mainnet",
    mempoolPrefix: "",
    defaultRpcPort: 8332,
    mainnetCpuOddsNearZero: true,
    learningNetwork: false,
  },
  signet: {
    id: "signet",
    label: "Bitcoin signet",
    mempoolPrefix: "/signet",
    defaultRpcPort: 38332,
    mainnetCpuOddsNearZero: false,
    learningNetwork: true,
  },
  testnet4: {
    id: "testnet4",
    label: "Bitcoin testnet4",
    mempoolPrefix: "/testnet4",
    defaultRpcPort: 48332,
    mainnetCpuOddsNearZero: false,
    learningNetwork: true,
  },
  regtest: {
    id: "regtest",
    label: "Bitcoin regtest (local bitcoind)",
    mempoolPrefix: null,
    defaultRpcPort: 18443,
    mainnetCpuOddsNearZero: false,
    learningNetwork: true,
  },
};

const VALID_NETWORKS = new Set<string>(Object.keys(BTC_NETWORKS));

export function parseBtcNetwork(raw?: string | null): BtcNetwork {
  const n = (raw ?? "mainnet").toLowerCase().trim();
  if (!VALID_NETWORKS.has(n)) {
    throw new Error(`Invalid BTC_NETWORK=${raw}. Use mainnet|signet|testnet4|regtest.`);
  }
  return n as BtcNetwork;
}

function mempoolApiBase(network: BtcNetwork): string {
  const cfg = BTC_NETWORKS[network];
  if (cfg.mempoolPrefix == null) {
    throw new Error(`Network ${network} has no mempool.space API — use BITCOIN_RPC.`);
  }
  return `https://mempool.space${cfg.mempoolPrefix}/api`;
}

function fromHex(hex: string): Uint8Array {
  const h = hex.replace(/^0x/i, "").toLowerCase();
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function reverse(bytes: Uint8Array): Uint8Array {
  return Uint8Array.from(bytes).reverse();
}

/** Compare hash as big-endian uint256 — lower is better (closer to target). */
export function compareHashToTarget(hashBe: Uint8Array, target: Uint8Array): number {
  for (let i = 0; i < 32; i++) {
    if (hashBe[i]! < target[i]!) return -1;
    if (hashBe[i]! > target[i]!) return 1;
  }
  return 0;
}

export type BtcPayout = {
  address: string;
  scriptPubKey: string;
};

/**
 * Decode common payout address forms → scriptPubKey hex.
 * Supports P2PKH (1…), P2SH (3…), P2WPKH (bc1q/tb1q/bcrt1q…).
 */
export function decodeBtcPayoutAddress(address: string): BtcPayout {
  const trimmed = address.trim();
  if (!trimmed) throw new Error("Empty BTC payout address");

  if (/^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(trimmed)) {
    const payload = base58check(sha256).decode(trimmed);
    const version = payload[0]!;
    const h160 = payload.slice(1);
    if (h160.length !== 20) throw new Error("Invalid base58check hash160 length");
    if (version === 0x00) {
      return { address: trimmed, scriptPubKey: `76a914${toHex(h160)}88ac` };
    }
    if (version === 0x05) {
      return { address: trimmed, scriptPubKey: `a914${toHex(h160)}87` };
    }
    throw new Error(`Unsupported base58 version byte 0x${version.toString(16)}`);
  }

  if (/^(bc|tb|bcrt)1/i.test(trimmed)) {
    const decoded = bech32.decode(trimmed.toLowerCase(), 90);
    if (decoded.words[0] !== 0) throw new Error("Only witness v0 P2WPKH supported for payout");
    const h160 = Uint8Array.from(bech32.fromWords(decoded.words.slice(1)));
    if (h160.length !== 20) throw new Error("Invalid bech32 hash160 length");
    return {
      address: trimmed,
      scriptPubKey: `0014${toHex(h160)}`,
    };
  }

  throw new Error("Unsupported BTC payout address format (use P2PKH, P2SH, or bc1q P2WPKH)");
}

async function fetchMempoolTip(network: BtcNetwork): Promise<BlockTip | null> {
  const base = mempoolApiBase(network);
  try {
    const [hRes, hashRes] = await Promise.all([
      fetch(`${base}/blocks/tip/height`),
      fetch(`${base}/blocks/tip/hash`),
    ]);
    if (!hRes.ok || !hashRes.ok) return null;
    const height = Number(await hRes.text());
    const hash = (await hashRes.text()).trim().toLowerCase();
    if (!Number.isFinite(height) || !/^[0-9a-f]{64}$/.test(hash)) return null;
    return { height, hash, source: "live" };
  } catch {
    return null;
  }
}

async function fetchMempoolBlockMeta(network: BtcNetwork, tip: BlockTip): Promise<TipBlockMeta> {
  const base = mempoolApiBase(network);
  try {
    const res = await fetch(`${base}/block/${tip.hash}`);
    if (!res.ok) return { tip, bits: 0x1d00ffff, prevHash: tip.hash };
    const j = (await res.json()) as { bits?: number; previousblockhash?: string; height?: number };
    return {
      tip: { height: j.height ?? tip.height, hash: tip.hash, source: tip.source },
      bits: typeof j.bits === "number" ? j.bits : 0x1d00ffff,
      prevHash: tip.hash,
    };
  } catch {
    return { tip, bits: 0x1d00ffff, prevHash: tip.hash };
  }
}

async function fetchRegtestMeta(rpcUrl: string): Promise<TipBlockMeta> {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getblocktemplate",
      params: [{ rules: ["segwit"] }],
    }),
  });
  if (!res.ok) throw new Error(`getblocktemplate HTTP ${res.status}`);
  const json = (await res.json()) as {
    result?: {
      height?: number;
      previousblockhash?: string;
      bits?: string;
    };
    error?: { message?: string };
  };
  if (json.error) throw new Error(json.error.message ?? "getblocktemplate failed");
  const r = json.result;
  if (!r?.previousblockhash) throw new Error("getblocktemplate missing previousblockhash");
  const bits = r.bits ? Number.parseInt(r.bits, 16) : 0x207fffff;
  const height = typeof r.height === "number" ? r.height : 0;
  return {
    tip: { height, hash: r.previousblockhash.toLowerCase(), source: "live" },
    bits,
    prevHash: r.previousblockhash.toLowerCase(),
  };
}

/** Fetch block template meta for the selected network. */
export async function fetchBtcNetworkMeta(p: {
  network: BtcNetwork;
  rpcUrl?: string;
}): Promise<TipBlockMeta> {
  if (p.network === "regtest") {
    if (!p.rpcUrl) {
      throw new Error("BITCOIN_RPC required for BTC_NETWORK=regtest");
    }
    return fetchRegtestMeta(p.rpcUrl);
  }

  if (p.network === "mainnet") {
    return fetchMineTemplateMeta();
  }

  const tip = (await fetchMempoolTip(p.network)) ?? genesisTip();
  if (tip.source === "genesis") {
    return { tip, bits: 0x1d00ffff, prevHash: BITCOIN_GENESIS_TXID };
  }
  return fetchMempoolBlockMeta(p.network, tip);
}

export type MerkabaBtcDaemonStatus = {
  kind: "merkaba-btc-daemon";
  version: "1.0.0";
  updatedAt: string;
  running: boolean;
  network: BtcNetwork;
  networkLabel: string;
  honesty: typeof MERKABA_BTC_DAEMON_HONESTY;
  mineHonesty: typeof MINE_HONESTY;
  mainnetCpuOddsNearZero: boolean;
  learningNetwork: boolean;
  claim: {
    status: "NO_FIND" | "HEADER_FOUND_DRY_RUN" | "BLOCK_ACCEPTED" | "SUBMIT_FAILED";
    headerHash: string | null;
    submitError: string | null;
    liveSubmitAttempted: boolean;
  };
  template: {
    height: number;
    tipHash: string;
    bits: number;
    bitsHex: string;
    targetHex: string;
    source: BlockTip["source"];
  };
  mining: {
    totalAttempts: number;
    totalHashes: number;
    hashesPerBatch: number;
    hashrateHps: number | null;
    hashrateHuman: string | null;
    bestHash: string | null;
    bestHashMeetsTarget: boolean;
    bestHashLeadingZeros: number;
    startedAt: string;
    uptimeSeconds: number;
    restarts: number;
    batchesCompleted: number;
  };
  payout: {
    configured: boolean;
    addressPrefix: string | null;
    minerAddress: string;
  };
  merkaba: {
    algorithm: "dual-sha256-bitcoin-isomorph";
    verified: true;
  };
  error?: string;
};

export function formatHashrate(hps: number | null): string | null {
  if (hps == null || Number.isNaN(hps) || hps <= 0) return null;
  if (hps >= 1_000_000) return `${(hps / 1_000_000).toFixed(2)} MH/s`;
  if (hps >= 1_000) return `${(hps / 1_000).toFixed(2)} kH/s`;
  return `${hps.toFixed(2)} H/s`;
}

export function countLeadingZeroBits(hashHex: string): number {
  const hashBe = fromHex(hashHex);
  let bits = 0;
  for (const byte of hashBe) {
    if (byte === 0) {
      bits += 8;
      continue;
    }
    for (let b = 7; b >= 0; b -= 1) {
      if ((byte >> b) & 1) return bits;
      bits += 1;
    }
    return bits;
  }
  return bits;
}

export type DaemonRuntime = {
  running: boolean;
  startedAt: string;
  restarts: number;
  totalAttempts: number;
  totalHashes: number;
  batchesCompleted: number;
  hashrateHps: number | null;
  bestHash: string | null;
  bestHashMeetsTarget: boolean;
  claimStatus: MerkabaBtcDaemonStatus["claim"]["status"];
  headerHash: string | null;
  submitError: string | null;
  liveSubmitAttempted: boolean;
  minerAddress: string;
  payoutConfigured: boolean;
  payoutPrefix: string | null;
  error?: string;
};

export function buildMerkabaBtcDaemonStatus(p: {
  network: BtcNetwork;
  meta: TipBlockMeta;
  runtime: DaemonRuntime;
  hashesPerBatch: number;
}): MerkabaBtcDaemonStatus {
  const cfg = BTC_NETWORKS[p.network];
  const target = bitsToTarget(p.meta.bits);
  const startedMs = new Date(p.runtime.startedAt).getTime();
  const uptimeSeconds = Number.isFinite(startedMs)
    ? Math.max(0, Math.floor((Date.now() - startedMs) / 1000))
    : 0;

  return {
    kind: "merkaba-btc-daemon",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    running: p.runtime.running,
    network: p.network,
    networkLabel: cfg.label,
    honesty: MERKABA_BTC_DAEMON_HONESTY,
    mineHonesty: MINE_HONESTY,
    mainnetCpuOddsNearZero: cfg.mainnetCpuOddsNearZero,
    learningNetwork: cfg.learningNetwork,
    claim: {
      status: p.runtime.claimStatus,
      headerHash: p.runtime.headerHash,
      submitError: p.runtime.submitError,
      liveSubmitAttempted: p.runtime.liveSubmitAttempted,
    },
    template: {
      height: p.meta.tip.height + 1,
      tipHash: p.meta.tip.hash,
      bits: p.meta.bits,
      bitsHex: `0x${p.meta.bits.toString(16)}`,
      targetHex: toHex(target),
      source: p.meta.tip.source,
    },
    mining: {
      totalAttempts: p.runtime.totalAttempts,
      totalHashes: p.runtime.totalHashes,
      hashesPerBatch: p.hashesPerBatch,
      hashrateHps: p.runtime.hashrateHps,
      hashrateHuman: formatHashrate(p.runtime.hashrateHps),
      bestHash: p.runtime.bestHash,
      bestHashMeetsTarget: p.runtime.bestHashMeetsTarget,
      bestHashLeadingZeros: p.runtime.bestHash ? countLeadingZeroBits(p.runtime.bestHash) : 0,
      startedAt: p.runtime.startedAt,
      uptimeSeconds,
      restarts: p.runtime.restarts,
      batchesCompleted: p.runtime.batchesCompleted,
    },
    payout: {
      configured: p.runtime.payoutConfigured,
      addressPrefix: p.runtime.payoutPrefix,
      minerAddress: p.runtime.minerAddress,
    },
    merkaba: {
      algorithm: "dual-sha256-bitcoin-isomorph",
      verified: true,
    },
    ...(p.runtime.error ? { error: p.runtime.error } : {}),
  };
}

export type MiningBatchResult = {
  attempt: ReturnType<typeof attemptBitcoinBlockSync>;
  bestHash: string;
  bestHashMeetsTarget: boolean;
  found: boolean;
};

/** Run one CPU mining batch and track best hash vs target. */
export function runMiningBatch(p: {
  meta: TipBlockMeta;
  maxHashes: number;
  dualKey?: DualKey;
  payout?: BtcPayout;
  bitsOverride?: number;
  now?: number;
}): MiningBatchResult {
  const attempt = attemptBitcoinBlockSync({
    meta: p.meta,
    maxHashes: p.maxHashes,
    dualKey: p.dualKey,
    payout: p.payout,
    bitsOverride: p.bitsOverride,
    now: p.now,
  });

  const bits = p.bitsOverride ?? p.meta.bits;
  const target = bitsToTarget(bits);
  const bestHash = attempt.bestHash ?? attempt.header?.hash ?? "";
  const bestMeets = bestHash
    ? hashMeetsTarget(reverse(fromHex(bestHash)), target)
    : false;

  return {
    attempt,
    bestHash,
    bestHashMeetsTarget: bestMeets,
    found: attempt.found,
  };
}

/** Resolve miner identity: optional BTC_PAYOUT_ADDRESS or fresh dual-secp P2PKH. */
export function resolveMinerIdentity(payoutAddress?: string | null): {
  dualKey: DualKey;
  payout?: BtcPayout;
  minerAddress: string;
  payoutConfigured: boolean;
  payoutPrefix: string | null;
} {
  if (payoutAddress?.trim()) {
    const payout = decodeBtcPayoutAddress(payoutAddress);
    const dualKey = createDualKey();
    return {
      dualKey,
      payout,
      minerAddress: payout.address,
      payoutConfigured: true,
      payoutPrefix: `${payout.address.slice(0, 10)}…`,
    };
  }
  const dualKey = createDualKey();
  return {
    dualKey,
    minerAddress: dualKey.primary.btcAddress,
    payoutConfigured: false,
    payoutPrefix: null,
  };
}
