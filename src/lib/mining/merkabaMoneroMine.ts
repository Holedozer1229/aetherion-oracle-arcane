/**
 * Merkaba × Monero (RandomX) — novel orchestration lab.
 *
 * Monero mainnet PoW is RandomX — NOT dual SHA-256. Merkaba bitcoin-isomorph does
 * not replace RandomX. This module uses Merkaba to:
 *   1. Bind Tetra-PoW tip + network height into a mining job seal
 *   2. Partition nonce search into six rhombi lanes (hexagram six-fold)
 *   3. Generate xmrig config with Merkaba-derived worker id + lane threads
 *
 * Real XMR rewards require: RandomX hashrate + valid Monero wallet on pool.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sha256 } from "@noble/hashes/sha2.js";
import { merkabaDigest, hexagramSequenceHash } from "../sacredGeometry/hexagramSequenceHash";
import { TETRA_POW_PATH } from "../tetraPow";

export const MERKABA_MONERO_HONESTY =
  "Monero uses RandomX CPU PoW — not Merkaba/dual-SHA256. Merkaba orchestrates job binding and six-fold nonce lanes; xmrig (or compatible miner) must run RandomX. Set MONERO_WALLET for pool rewards. Benchmark mode proves hashrate without a wallet.";

export const MERKABA_TM_POW_HONESTY =
  "TM-PoW (TetraMerkaba-PoW) replaces RandomX only on EXCAL/Tetra lab chain — NOT on Monero mainnet. Pools require rx/0; use algorithm tm-pow with npm run mine:tm-pow for lab mining.";

/** Mining algorithm: RandomX for Monero mainnet pools, TM-PoW for EXCAL lab. */
export type MerkabaMiningAlgorithm = "rx/0" | "tm-pow";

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
  version: "1.0.0";
  updatedAt: string;
  network: MoneroNetworkSnapshot;
  tetraTipHash: string;
  merkabaSeal: string;
  merkabaDigestHex: string;
  /** geometry mode digest — distinct from RandomX; used for lane seeds only */
  geometryDigestHex: string;
  lanes: MerkabaNonceLane[];
  algorithm: MerkabaMiningAlgorithm;
  /** Human-readable note on which PoW engine applies */
  powNote: string;
  workerId: string;
  poolUrl: string;
  honesty: string;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function loadTetraTipHash(): string {
  try {
    const raw = readFileSync(join(process.cwd(), "public", TETRA_POW_PATH.replace(/^\//, "")), "utf8");
    const j = JSON.parse(raw) as { tip?: { hash?: string } };
    return j.tip?.hash ?? "0".repeat(64);
  } catch {
    return "0".repeat(64);
  }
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
  network?: MoneroNetworkSnapshot;
  poolUrl?: string;
  wallet?: string;
  /** rx/0 = Monero RandomX (default); tm-pow = TetraMerkaba lab PoW */
  algorithm?: MerkabaMiningAlgorithm;
}): MerkabaMoneroJob {
  const updatedAt = new Date().toISOString();
  const tetraTipHash = input?.tetraTipHash ?? loadTetraTipHash();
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

  const sealPayload = `${merkaba.digestHex}|${toHex(geometry)}|${network.height}`;
  const merkabaSeal = toHex(sha256(new TextEncoder().encode(sealPayload)));
  const lanes = merkabaSixFoldNonceLanes(merkaba.digestHex);

  const algorithm: MerkabaMiningAlgorithm =
    input?.algorithm ??
    (process.env.MERKABA_ALGO === "tm-pow" ? "tm-pow" : "rx/0");

  const wallet = input?.wallet ?? process.env.MONERO_WALLET ?? "";
  const workerId = wallet
    ? `${wallet.slice(0, 8)}…merkaba-${merkabaSeal.slice(0, 8)}`
    : `merkaba-bench-${merkabaSeal.slice(0, 12)}`;

  const powNote =
    algorithm === "tm-pow"
      ? "TM-PoW (Tetra ingress + Merkaba scratchpad) — EXCAL lab only; Monero pools reject this hash"
      : "RandomX is native in xmrig — Merkaba does not substitute the hash function";

  return {
    kind: "merkaba-monero-job",
    version: "1.0.0",
    updatedAt,
    network,
    tetraTipHash,
    merkabaSeal,
    merkabaDigestHex: merkaba.digestHex,
    geometryDigestHex: toHex(geometry),
    lanes,
    algorithm,
    powNote,
    workerId,
    poolUrl: input?.poolUrl ?? process.env.MONERO_POOL ?? "pool.supportxmr.com:443",
    honesty: algorithm === "tm-pow" ? MERKABA_TM_POW_HONESTY : MERKABA_MONERO_HONESTY,
  };
}

/** xmrig JSON config — Merkaba worker + RandomX algo. */
export function buildMerkabaXmrigConfig(job: MerkabaMoneroJob, wallet: string): object {
  const user = wallet.includes(".")
    ? wallet
    : `${wallet}.${job.workerId.replace(/….*$/, "")}`;

  return {
    api: { id: null, "worker-id": null },
    autosave: false,
    background: false,
    colors: false,
    cpu: {
      enabled: true,
      "hw-aes": null,
      priority: null,
      asm: true,
      rx: [{ intensity: 1, threads: Math.min(4, job.lanes.length), affinity: -1 }],
    },
    opencl: { enabled: false },
    cuda: { enabled: false },
    pools: [
      {
        algo: job.algorithm,
        coin: "XMR",
        url: job.poolUrl,
        user: wallet || "benchmark",
        pass: `merkaba=${job.merkabaSeal.slice(0, 16)}`,
        tls: job.poolUrl.includes(":443"),
        keepalive: true,
      },
    ],
    "print-time": 10,
    "health-print-time": 60,
    reties: 2,
    "retry-pause": 5,
    "donate-level": 0,
    "user-agent": `Aetherion-Merkaba/${job.merkabaSeal.slice(0, 8)}`,
  };
}

export async function composeMerkabaMoneroJob(options?: {
  algorithm?: MerkabaMiningAlgorithm;
}): Promise<MerkabaMoneroJob> {
  const network = await fetchMoneroNetwork();
  return buildMerkabaMoneroJob({
    network,
    wallet: process.env.MONERO_WALLET,
    algorithm: options?.algorithm,
  });
}

export function merkabaMoneroTraceLines(job: MerkabaMoneroJob): string[] {
  return [
    "MERKABA × MONERO (RandomX) — novel six-fold lane orchestration",
    job.honesty,
    "",
    `network · h${job.network.height} · diff ${job.network.difficulty.toExponential(2)} · ${job.network.source}`,
    `tetra tip · ${job.tetraTipHash.slice(0, 16)}…`,
    `merkaba seal · ${job.merkabaSeal}`,
    `merkaba digest · ${job.merkabaDigestHex.slice(0, 24)}…`,
    `geometry lane digest · ${job.geometryDigestHex.slice(0, 24)}…`,
    `algorithm · ${job.algorithm}${job.algorithm === "rx/0" ? " (RandomX via xmrig)" : " (TetraMerkaba lab PoW)"}`,
    `pool · ${job.poolUrl}`,
    `worker · ${job.workerId}`,
    "",
    "six-fold nonce lanes:",
    ...job.lanes.map(
      (l) =>
        `  [${l.lane}] ${l.label} · nonces ${l.nonceStart.toLocaleString()}–${l.nonceEnd.toLocaleString()} · seed ${l.merkabaLaneSeed}`,
    ),
    "",
    job.powNote,
    walletHint(job),
  ];
}

function walletHint(job: MerkabaMoneroJob): string {
  if (process.env.MONERO_WALLET) {
    return "MONERO_WALLET set — pool mining enabled when xmrig runs live.";
  }
  return "No MONERO_WALLET — use XMRIG_BENCH=1 for RandomX benchmark only (no rewards).";
}
