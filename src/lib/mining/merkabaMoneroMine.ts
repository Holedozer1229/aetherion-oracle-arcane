/**
 * Merkaba × Monero (RandomX) — novel orchestration lab.
 *
 * Monero mainnet PoW is RandomX — NOT dual SHA-256. Merkaba bitcoin-isomorph does
 * not replace RandomX. This module uses Merkaba + Quantum Grover boost to:
 *   1. Bind Tetra-PoW tip + quantumRoot + network height into a mining job seal
 *   2. Partition nonce search into six rhombi lanes (hexagram six-fold)
 *   3. Grover-prioritize lanes and allocate xmrig threads by amplitude weight
 *   4. Select profitable pool + generate optimized xmrig config
 *
 * Real XMR rewards require: RandomX hashrate + valid Monero wallet on pool.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sha256 } from "@noble/hashes/sha2.js";
import { merkabaDigest, hexagramSequenceHash } from "../sacredGeometry/hexagramSequenceHash";
import { TETRA_POW_PATH } from "../tetraPow";
import {
  bindExtradimensionalMining,
  extradimensionalTraceLines,
  mergeExtradimensionalPriorities,
  EXTRADIMENSIONAL_HONESTY,
  type ExtradimensionalMiningBinding,
} from "./extraDimensionalMine";
import {
  bindQuantumMerkabaSeal,
  loadTetraQuantumRoot,
  quantumMoneroTraceLines,
  selectProfitablePool,
  allocateThreadsByGroverWeights,
  QUANTUM_MONERO_BOOST_HONESTY,
  type QuantumMoneroBinding,
  type QuantumLanePriority,
} from "./quantumMoneroBoost";
import { buildPoolFailoverList } from "./miningProfitability";
import {
  buildScaledRxProfiles,
  detectOptimalThreadBudget,
  workerPassSuffix,
} from "./miningScale";
import {
  attemptMerkabaAsRandomXMask,
  MERKABA_RANDOMX_MASK_HONESTY,
} from "./merkabaRandomXMask";

export const MERKABA_MONERO_HONESTY =
  "Monero uses RandomX CPU PoW — not Merkaba/dual-SHA256. Merkaba masks the orchestration layer (job seal, worker pass, lane priority); RandomX is the consensus layer — xmrig computes rx/0. Set MONERO_WALLET for pool rewards.";

export const MERKABA_ORCHESTRATION_VS_CONSENSUS =
  "Orchestration: Merkaba + Grover + extradimensional fold bind the mining job. Consensus: RandomX rx/0 only — Merkaba digest is metadata, never a hash substitute.";

export type MoneroNetworkSnapshot = {
  height: number;
  difficulty: number;
  hashRate: number;
  source: string;
  fetchedAt: string;
};

export type MerkabaNonceLane = {
  lane: number;
  label: string;
  nonceStart: number;
  nonceEnd: number;
  merkabaLaneSeed: string;
};

export type MerkabaMoneroJob = {
  kind: "merkaba-monero-job";
  version: "1.2.0";
  updatedAt: string;
  network: MoneroNetworkSnapshot;
  tetraTipHash: string;
  quantumRoot: string;
  merkabaSeal: string;
  merkabaDigestHex: string;
  geometryDigestHex: string;
  quantum: QuantumMoneroBinding;
  extradimensional: ExtradimensionalMiningBinding;
  lanes: MerkabaNonceLane[];
  lanePriorities: QuantumLanePriority[];
  algorithm: "rx/0";
  randomXNote: "RandomX is native in xmrig — Merkaba masks orchestration only, not the PoW hash";
  maskVerdict: "CANNOT_MINE_MAINNET_WITH_MERKABA_HASH" | "USE_RANDOMX_DELEGATION";
  workerId: string;
  poolUrl: string;
  poolId: string;
  cpuThreads: number;
  honesty: typeof MERKABA_MONERO_HONESTY;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function loadTetraTipHash(): string {
  return loadTetraQuantumRoot().tipHash;
}

/** Public Monero network snapshot (no auth). */
export async function fetchMoneroNetwork(): Promise<MoneroNetworkSnapshot> {
  const fetchedAt = new Date().toISOString();
  try {
    const res = await fetch("https://xmrchain.net/api/networkinfo");
    if (res.ok) {
      const j = (await res.json()) as {
        data?: { height?: number; difficulty?: number; hash_rate?: number };
      };
      const d = j.data ?? {};
      return {
        height: Number(d.height ?? 0),
        difficulty: Number(d.difficulty ?? 0),
        hashRate: Number(d.hash_rate ?? 0),
        source: "xmrchain.net/api/networkinfo",
        fetchedAt,
      };
    }
  } catch {
    /* fallback */
  }
  try {
    const res = await fetch("https://api.moneroocean.stream/network/stats");
    if (res.ok) {
      const j = (await res.json()) as { height?: number; difficulty?: number; hash?: number };
      return {
        height: Number(j.height ?? 0),
        difficulty: Number(j.difficulty ?? 0),
        hashRate: Number(j.hash ?? 0),
        source: "moneroocean.stream/network/stats",
        fetchedAt,
      };
    }
  } catch {
    /* fail */
  }
  return { height: 0, difficulty: 0, hashRate: 0, source: "fail-closed", fetchedAt };
}

/** Six rhombi lanes — hexagram six-fold nonce partition (2^32 space). */
export function merkabaSixFoldNonceLanes(merkabaDigestHex: string): MerkabaNonceLane[] {
  const digest = merkabaDigestHex.replace(/^0x/i, "").padEnd(64, "0").slice(0, 64);
  const laneSize = Math.floor(0xffffffff / 6);
  const labels = ["alpha", "beta", "gamma", "delta", "epsilon", "zeta"];
  return labels.map((label, i) => {
    const slice = digest.slice(i * 8, i * 8 + 8);
    const laneSeed = toHex(sha256(new TextEncoder().encode(`merkaba-lane|${i}|${slice}|${digest}`)));
    return {
      lane: i,
      label,
      nonceStart: i * laneSize,
      nonceEnd: i === 5 ? 0xffffffff : (i + 1) * laneSize - 1,
      merkabaLaneSeed: laneSeed.slice(0, 16),
    };
  });
}

export function buildMerkabaMoneroJob(input?: {
  tetraTipHash?: string;
  quantumRoot?: string;
  network?: MoneroNetworkSnapshot;
  poolUrl?: string;
  wallet?: string;
  cpuThreads?: number;
}): MerkabaMoneroJob {
  const updatedAt = new Date().toISOString();
  const tetra = loadTetraQuantumRoot();
  const tetraTipHash = input?.tetraTipHash ?? tetra.tipHash;
  const quantumRootHex = input?.quantumRoot ?? tetra.quantumRoot;
  const network = input?.network ?? {
    height: 0,
    difficulty: 0,
    hashRate: 0,
    source: "pending",
    fetchedAt: updatedAt,
  };

  const merkaba = merkabaDigest(tetraTipHash, `monero|h${network.height}`, {
    mode: "bitcoin-isomorph",
  });
  const geometry = hexagramSequenceHash(
    new TextEncoder().encode(`monero-geometry|${tetraTipHash}|${network.height}`),
    { mode: "geometry" },
  );

  const lanes = merkabaSixFoldNonceLanes(merkaba.digestHex);
  const geometryDigestHex = toHex(geometry);
  const quantum = bindQuantumMerkabaSeal({
    tetraTipHash,
    quantumRootHex,
    merkabaDigestHex: merkaba.digestHex,
    geometryDigestHex,
    networkHeight: network.height,
    lanes,
  });

  const extradimensional = bindExtradimensionalMining({
    tetraTipHash,
    quantumRootHex,
    merkabaDigestHex: merkaba.digestHex,
    geometryDigestHex,
    networkHeight: network.height,
    lanes,
  });

  const mergedPriorities = mergeExtradimensionalPriorities(
    quantum.lanePriorities,
    extradimensional.laneProjections,
    0.5,
  );

  const pool = selectProfitablePool({
    networkHashRate: network.hashRate,
    override: input?.poolUrl,
  });
  const cpuThreads = input?.cpuThreads ?? detectOptimalThreadBudget();
  const lanePriorities = allocateThreadsByGroverWeights(mergedPriorities, cpuThreads);

  const wallet = input?.wallet ?? process.env.MONERO_WALLET ?? "";
  const workerId = wallet
    ? `${wallet.slice(0, 8)}…quantum-${quantum.merkabaSeal.slice(0, 8)}`
    : `quantum-bench-${quantum.merkabaSeal.slice(0, 12)}`;

  const maskAttempt = attemptMerkabaAsRandomXMask({
    orchestration: {
      tetraTipHash,
      merkabaDigestHex: merkaba.digestHex,
      merkabaSeal: extradimensional.extradimensionalSeal,
      groverTipHash: quantum.groverTipHash,
      extradimensionalSeal: extradimensional.extradimensionalSeal,
      networkHeight: network.height,
    },
  });

  return {
    kind: "merkaba-monero-job",
    version: "1.2.0",
    updatedAt,
    network,
    tetraTipHash,
    quantumRoot: quantumRootHex,
    merkabaSeal: extradimensional.extradimensionalSeal,
    merkabaDigestHex: merkaba.digestHex,
    geometryDigestHex,
    quantum,
    extradimensional,
    lanes,
    lanePriorities,
    algorithm: "rx/0",
    randomXNote: "RandomX is native in xmrig — Merkaba masks orchestration only, not the PoW hash",
    maskVerdict: maskAttempt.verdict,
    workerId,
    poolUrl: pool.url,
    poolId: pool.id,
    cpuThreads,
    honesty: MERKABA_MONERO_HONESTY,
  };
}

/** xmrig JSON config — Grover-weighted RandomX + pool failover + quantum seal pass. */
export function buildMerkabaXmrigConfig(
  job: MerkabaMoneroJob,
  wallet: string,
  input?: { poolOverride?: string; workerIndex?: number },
): object {
  const rxProfiles = buildScaledRxProfiles(job.lanePriorities, job.cpuThreads);
  const failoverPools = buildPoolFailoverList({
    networkHashRate: job.network.hashRate,
    override: input?.poolOverride,
  });
  const pass = workerPassSuffix({
    merkabaSeal: job.merkabaSeal,
    groverTipHash: job.quantum.groverTipHash,
    extradimensionalSeal: job.extradimensional.extradimensionalSeal,
    workerIndex: input?.workerIndex,
  });

  return {
    api: { id: null, "worker-id": null },
    autosave: false,
    background: false,
    colors: false,
    cpu: {
      enabled: true,
      "huge-pages": true,
      "hw-aes": null,
      priority: 5,
      asm: true,
      msr: true,
      rx: rxProfiles,
    },
    opencl: { enabled: false },
    cuda: { enabled: false },
    pools: failoverPools.map((p) => ({
      algo: job.algorithm,
      coin: "XMR",
      url: p.url,
      user: wallet || "benchmark",
      pass,
      tls: p.tls || p.url.includes(":443"),
      keepalive: true,
    })),
    "print-time": 10,
    "health-print-time": 60,
    reties: 3,
    "retry-pause": 5,
    "donate-level": 0,
    "user-agent": `Aetherion-Quantum/${job.merkabaSeal.slice(0, 8)}`,
  };
}

export async function composeMerkabaMoneroJob(): Promise<MerkabaMoneroJob> {
  const network = await fetchMoneroNetwork();
  return buildMerkabaMoneroJob({
    network,
    wallet: process.env.MONERO_WALLET,
  });
}

export function merkabaMoneroTraceLines(job: MerkabaMoneroJob): string[] {
  return [
    "MERKABA × MONERO (RandomX) — extradimensional fold-ledger + Grover lane orchestration",
    job.honesty,
    MERKABA_ORCHESTRATION_VS_CONSENSUS,
    MERKABA_RANDOMX_MASK_HONESTY,
    `mask verdict · ${job.maskVerdict} — Merkaba cannot replace RandomX on mainnet`,
    QUANTUM_MONERO_BOOST_HONESTY,
    EXTRADIMENSIONAL_HONESTY,
    "",
    `network · h${job.network.height} · diff ${job.network.difficulty.toExponential(2)} · ${job.network.source}`,
    `tetra tip · ${job.tetraTipHash.slice(0, 16)}…`,
    `quantumRoot · ${job.quantumRoot.slice(0, 16)}…`,
    `extradimensional seal · ${job.merkabaSeal}`,
    `merkaba digest · ${job.merkabaDigestHex.slice(0, 24)}…`,
    `algorithm · ${job.algorithm} (RandomX via xmrig)`,
    `pool · ${job.poolId} (${job.poolUrl})`,
    `cpu threads · ${job.cpuThreads}`,
    `worker · ${job.workerId}`,
    "",
    ...extradimensionalTraceLines(job.extradimensional).slice(4),
    "",
    ...quantumMoneroTraceLines(job.quantum).slice(4),
    "",
    job.randomXNote,
    walletHint(job),
  ];
}

function walletHint(job: MerkabaMoneroJob): string {
  if (process.env.MONERO_WALLET) {
    return "MONERO_WALLET set — pool mining enabled when xmrig runs live.";
  }
  return "No MONERO_WALLET — use XMRIG_BENCH=1 for RandomX benchmark only (no rewards).";
}

export {
  quantumMoneroTraceLines,
  QUANTUM_MONERO_BOOST_HONESTY,
} from "./quantumMoneroBoost";

export {
  EXTRADIMENSIONAL_HONESTY,
  extradimensionalTraceLines,
} from "./extraDimensionalMine";

export {
  MERKABA_RANDOMX_MASK_HONESTY,
  attemptMerkabaAsRandomXMask,
  merkabaRandomXMaskTraceLines,
  type MerkabaRandomXMaskVerdict,
} from "./merkabaRandomXMask";

/** Build status artifact payload for public/treasure/merkaba-randomx-mask.json */
export function buildMerkabaRandomXMaskStatus(): ReturnType<typeof attemptMerkabaAsRandomXMask> {
  const job = buildMerkabaMoneroJob();
  return attemptMerkabaAsRandomXMask({
    orchestration: {
      tetraTipHash: job.tetraTipHash,
      merkabaDigestHex: job.merkabaDigestHex,
      merkabaSeal: job.merkabaSeal,
      groverTipHash: job.quantum.groverTipHash,
      extradimensionalSeal: job.extradimensional.extradimensionalSeal,
      networkHeight: job.network.height,
    },
  });
}
