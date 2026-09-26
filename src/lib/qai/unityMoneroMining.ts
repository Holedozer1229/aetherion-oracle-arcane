/**
 * Unity Field Monero mining — orchestration-layer optimization for RandomX rx/0.
 *
 * Maps unity field lane weights (4/3 structural · 75/17 oscillatory · sin² balance)
 * to xmrig thread affinity and intensity. RandomX VM work is unchanged — pools
 * still verify canonical rx/0 hashes only.
 */

import { keccak256, stringToHex, type Hex } from "viem";
import {
  FOUR_THIRDS,
  SEVENTY_FIVE_OVER_SEVENTEEN,
  balanceFactor,
  sinCosSquared,
  verifyUnityField,
  UNITY_FIELD_EQUATION,
} from "./unityField";
import { FINE_STRUCTURE_COUPLING } from "./outerRealm137Collateral";

export const UNITY_MONERO_KIND = "unity-monero-boost";
export const UNITY_MONERO_VERSION = "1.0.0";
export const UNITY_MONERO_ARTIFACT_PATH = "/treasure/unity-monero-boost.json";
export const UNITY_XMRIG_CONFIG_PATH = "/treasure/unity-xmrig-config.json";

export const DEFAULT_MONERO_POOL = "gulf.moneroocean.stream:443";
export const DEFAULT_MONERO_POOL_ID = "moneroocean";

export const UNITY_MINING_LANE_LABELS = [
  "alpha",
  "beta",
  "gamma",
  "delta",
  "epsilon",
  "zeta",
] as const;

export type UnityMiningLaneLabel = (typeof UNITY_MINING_LANE_LABELS)[number];

export type UnityMiningLane = {
  lane: number;
  label: UnityMiningLaneLabel;
  phase: number;
  rawWeight: number;
  weight: number;
  amplitude: number;
  threadHint: 0 | 1 | 2;
  marked: boolean;
};

export type UnityRxThread = {
  intensity: number;
  threads: number;
  affinity: number;
  lane: number;
  label: UnityMiningLaneLabel;
  weight: number;
};

export type UnityXmrigConfig = {
  api: { id: null; "worker-id": null };
  autosave: boolean;
  background: boolean;
  colors: boolean;
  cpu: {
    enabled: boolean;
    "huge-pages": boolean;
    "hw-aes": null;
    priority: number | null;
    asm: boolean;
    msr: boolean;
    rx: UnityRxThread[];
  };
  opencl: { enabled: boolean };
  cuda: { enabled: boolean };
  pools: Array<{
    algo: "rx/0";
    coin: "XMR";
    url: string;
    user: string;
    pass: string;
    tls: boolean;
    keepalive: boolean;
  }>;
  "print-time": number;
  "health-print-time": number;
  reties: number;
  "retry-pause": number;
  "donate-level": number;
  "user-agent": string;
};

export type UnityMoneroBoost = {
  kind: typeof UNITY_MONERO_KIND;
  version: typeof UNITY_MONERO_VERSION;
  updatedAt: string;
  equation: typeof UNITY_FIELD_EQUATION;
  unity: ReturnType<typeof verifyUnityField>;
  honesty: {
    randomXUnchanged: true;
    unityBreaksRx0: false;
    orchestrationOnly: true;
    note: string;
  };
  claims: {
    randomXUnchanged: true;
    unityFormulaScope: string;
    realProfitFormula: string;
  };
  unityMining: {
    balanceFactor: number;
    laneCount: number;
    lanes: UnityMiningLane[];
    threadPlan: UnityRxThread[];
    cpuPriority: number;
    reserveCores: number;
    activeThreads: number;
  };
  seal: {
    merkabaDigestHex: Hex;
    workerPassField: string;
    userAgent: string;
  };
  mining: {
    poolId: string;
    poolUrl: string;
    cpuThreads: number;
    hashrateHps: number | null;
    hashrateHuman: string | null;
    estimatedDailyXmr: number | null;
    networkHeight: number | null;
    networkHashRate: number | null;
  };
  configPath: string;
  rails: string[];
};

/** Six rhombi lanes — phase offsets at fine-structure spacing on unity slice x. */
export function unityLaneRawWeight(lane: number, x: number, v: number, u: number): number {
  const phase = x + (lane * Math.PI) / FINE_STRUCTURE_COUPLING;
  // Positive field envelope — cos axes can null a lane at π/2; shift keeps all six rhombi live.
  const field = 0.5 + 0.5 * Math.cos(v + lane * (Math.PI / 6)) * Math.cos(u);
  const osc = sinCosSquared(phase);
  return Math.max(0, field * osc * SEVENTY_FIVE_OVER_SEVENTEEN);
}

export function computeUnityMiningLanes(
  x = 1,
  v = 0,
  u = 0,
): UnityMiningLane[] {
  const raw = UNITY_MINING_LANE_LABELS.map((label, lane) => {
    const phase = x + (lane * Math.PI) / FINE_STRUCTURE_COUPLING;
    const rawWeight = unityLaneRawWeight(lane, x, v, u);
    return { lane, label, phase, rawWeight };
  });
  const sum = raw.reduce((s, l) => s + l.rawWeight, 0) || 1;
  const median =
    [...raw].sort((a, b) => a.rawWeight - b.rawWeight)[Math.floor(raw.length / 2)]?.rawWeight ?? 0;

  return raw
    .map((l) => ({
      ...l,
      weight: Math.round((l.rawWeight / sum) * 10_000) / 10_000,
      amplitude: Math.sqrt(l.rawWeight / sum),
      threadHint: (l.rawWeight >= median ? 2 : 1) as 0 | 1 | 2,
      marked: l.rawWeight >= median,
    }))
    .sort((a, b) => b.weight - a.weight);
}

/** Map unity lanes → xmrig rx threads (affinity + intensity). */
export function buildUnityThreadPlan(input: {
  lanes: UnityMiningLane[];
  cpuCores: number;
  reserveCores?: number;
}): UnityRxThread[] {
  const reserve = input.reserveCores ?? 1;
  const count = Math.max(1, Math.min(input.lanes.length, input.cpuCores - reserve));
  const sorted = [...input.lanes].sort((a, b) => b.weight - a.weight).slice(0, count);

  return sorted.map((lane, i) => ({
    intensity: lane.threadHint >= 2 ? 2 : 1,
    threads: 1,
    affinity: i,
    lane: lane.lane,
    label: lane.label,
    weight: lane.weight,
  }));
}

export function unityMiningSeal(lanes: UnityMiningLane[], x: number): { digest: Hex; pass: string; agent: string } {
  const payload = lanes.map((l) => `${l.label}:${l.weight.toFixed(4)}`).join("|");
  const digest = keccak256(stringToHex(`unity-monero:v1|x=${x}|${payload}`));
  const short = digest.slice(2, 18);
  return {
    digest,
    pass: `unity=${short};field=${x};lanes=6;mask=orchestration-only`,
    agent: `Aetherion-UnityField/${short}`,
  };
}

export function buildUnityXmrigConfig(input: {
  wallet: string;
  poolUrl?: string;
  lanes: UnityMiningLane[];
  threadPlan: UnityRxThread[];
  seal: ReturnType<typeof unityMiningSeal>;
  cpuPriority?: number;
}): UnityXmrigConfig {
  const pool = input.poolUrl ?? DEFAULT_MONERO_POOL;
  return {
    api: { id: null, "worker-id": null },
    autosave: false,
    background: false,
    colors: false,
    cpu: {
      enabled: true,
      "huge-pages": true,
      "hw-aes": null,
      priority: input.cpuPriority ?? null,
      asm: true,
      msr: true,
      rx: input.threadPlan.map(({ intensity, threads, affinity }) => ({
        intensity,
        threads,
        affinity,
      })),
    },
    opencl: { enabled: false },
    cuda: { enabled: false },
    pools: [
      {
        algo: "rx/0",
        coin: "XMR",
        url: pool,
        user: input.wallet,
        pass: input.seal.pass,
        tls: true,
        keepalive: true,
      },
    ],
    "print-time": 10,
    "health-print-time": 60,
    reties: 3,
    "retry-pause": 5,
    "donate-level": 0,
    "user-agent": input.seal.agent,
  };
}

/** Strip orchestration metadata from rx entries for on-disk xmrig JSON. */
export function xmrigConfigForDisk(config: UnityXmrigConfig): Omit<UnityXmrigConfig, "cpu"> & {
  cpu: Omit<UnityXmrigConfig["cpu"], "rx"> & {
    rx: Array<{ intensity: number; threads: number; affinity: number }>;
  };
} {
  return {
    ...config,
    cpu: {
      ...config.cpu,
      rx: config.cpu.rx.map(({ intensity, threads, affinity }) => ({ intensity, threads, affinity })),
    },
  };
}

export function estimateDailyXmr(hashrateHps: number, networkHashRate: number, blockRewardXmr = 0.6): number {
  if (networkHashRate <= 0 || hashrateHps <= 0) return 0;
  const blocksPerDay = (24 * 60 * 60) / 120;
  const networkShare = hashrateHps / networkHashRate;
  return blocksPerDay * blockRewardXmr * networkShare;
}

export function buildUnityMoneroBoost(input: {
  wallet: string;
  poolUrl?: string;
  cpuCores?: number;
  reserveCores?: number;
  hashrateHps?: number | null;
  networkHeight?: number | null;
  networkHashRate?: number | null;
  x?: number;
  v?: number;
  u?: number;
  now?: string;
}): UnityMoneroBoost {
  const x = input.x ?? 1;
  const v = input.v ?? 0;
  const u = input.u ?? 0;
  const unity = verifyUnityField({ x, v, u });
  const lanes = computeUnityMiningLanes(x, v, u);
  const cpuCores = input.cpuCores ?? 4;
  const reserveCores = input.reserveCores ?? 1;
  const threadPlan = buildUnityThreadPlan({ lanes, cpuCores, reserveCores });
  const bal = balanceFactor(x);
  const cpuPriority = Math.min(5, Math.max(1, Math.round(bal)));
  const seal = unityMiningSeal(lanes, x);
  const hashrate = input.hashrateHps ?? null;
  const netHr = input.networkHashRate ?? null;

  return {
    kind: UNITY_MONERO_KIND,
    version: UNITY_MONERO_VERSION,
    updatedAt: input.now ?? new Date().toISOString(),
    equation: UNITY_FIELD_EQUATION,
    unity,
    honesty: {
      randomXUnchanged: true,
      unityBreaksRx0: false,
      orchestrationOnly: true,
      note:
        "Unity formula optimizes thread affinity/intensity and pool worker pass — not RandomX VM math. rx/0 hashrate unchanged; orchestration may reduce variance.",
    },
    claims: {
      randomXUnchanged: true,
      unityFormulaScope: "lane weights from field(v,u)·sin²·(75/17) balanced by 4/3 at x=1",
      realProfitFormula: "RandomX hashrate × uptime × pool luck × (1 - pool fee)",
    },
    unityMining: {
      balanceFactor: bal,
      laneCount: lanes.length,
      lanes,
      threadPlan,
      cpuPriority,
      reserveCores,
      activeThreads: threadPlan.length,
    },
    seal: {
      merkabaDigestHex: seal.digest,
      workerPassField: seal.pass,
      userAgent: seal.agent,
    },
    mining: {
      poolId: DEFAULT_MONERO_POOL_ID,
      poolUrl: input.poolUrl ?? DEFAULT_MONERO_POOL,
      cpuThreads: threadPlan.length,
      hashrateHps: hashrate,
      hashrateHuman: hashrate != null ? `${hashrate.toFixed(2)} H/s` : null,
      estimatedDailyXmr:
        hashrate != null && netHr != null ? estimateDailyXmr(hashrate, netHr) : null,
      networkHeight: input.networkHeight ?? null,
      networkHashRate: netHr,
    },
    configPath: UNITY_XMRIG_CONFIG_PATH,
    rails: [
      `Unity anchor x=${x} — balance factor ${bal.toFixed(6)} scales oscillatory lanes to structural ${FOUR_THIRDS}`,
      "Thread intensity 2 on marked lanes (weight ≥ median) — xmrig RandomX dataset reuse",
      "Reserve core(s) for OS — avoids unity-balanced threads fighting the scheduler",
      "RandomX rx/0 hashrate unchanged — xmrig still performs all hash work",
      "Pools verify RandomX(blob,nonce) — unity field does not substitute Merkaba/SHA256",
    ],
  };
}

export function unityMoneroTraceLines(artifact: UnityMoneroBoost): string[] {
  return [
    "UNITY MONERO — RandomX orchestration via unity field",
    "═".repeat(60),
    artifact.equation,
    "",
    `unity holds · ${artifact.unity.unityHolds ? "yes" : "no"}`,
    `balance factor · ${artifact.unityMining.balanceFactor.toFixed(6)}`,
    `threads · ${artifact.unityMining.activeThreads} (reserve ${artifact.unityMining.reserveCores} core)`,
    "",
    "── lane priorities ──",
    ...artifact.unityMining.lanes.map(
      (l) =>
        `  ${l.label.padEnd(7)} w=${l.weight.toFixed(4)} ${l.marked ? "marked" : "      "} intensity→${l.threadHint}`,
    ),
    "",
    "── thread plan ──",
    ...artifact.unityMining.threadPlan.map(
      (t) => `  core ${t.affinity} · ${t.label} · intensity ${t.intensity} · w=${t.weight.toFixed(4)}`,
    ),
    "",
    `seal · ${artifact.seal.merkabaDigestHex.slice(0, 22)}…`,
    artifact.mining.hashrateHuman ? `hashrate · ${artifact.mining.hashrateHuman}` : "hashrate · (run --benchmark)",
    "",
    artifact.honesty.note,
  ];
}
