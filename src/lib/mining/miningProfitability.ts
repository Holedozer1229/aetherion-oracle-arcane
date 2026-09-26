/**
 * Mining profitability — honest XMR estimates, pool fee comparison, failover ordering.
 *
 * Real profit = RandomX hashrate × uptime × pool luck × (1 - pool fee).
 * Grover/extradimensional orchestration does NOT multiply hashrate.
 */

import { estimateDailyXmr } from "./quantumMoneroBoost";

export const MINING_PROFITABILITY_HONESTY =
  "Profit = RandomX hashrate × uptime × network share × (1 - pool fee). Scaling threads on one VM helps until CPU-bound; real scale = more hardware. Lab Grover √N ≠ PoW break.";

export type MoneroPoolSpec = {
  id: string;
  url: string;
  feePct: number;
  tls: boolean;
  note: string;
  /** Relative reliability weight for failover ordering (higher = preferred). */
  reliability: number;
};

/** Canonical pool catalog — lowest effective fee wins; failover follows rank. */
export const MONERO_POOL_CATALOG: MoneroPoolSpec[] = [
  {
    id: "moneroocean",
    url: "gulf.moneroocean.stream:443",
    feePct: 0,
    tls: true,
    note: "Auto-profit algo switch; 0% XMR fee",
    reliability: 95,
  },
  {
    id: "supportxmr",
    url: "pool.supportxmr.com:443",
    feePct: 0.6,
    tls: true,
    note: "Stable PPLNS, low orphan rate",
    reliability: 98,
  },
  {
    id: "2miners",
    url: "xmr.2miners.com:443",
    feePct: 1,
    tls: true,
    note: "Global nodes, transparent dashboard",
    reliability: 90,
  },
  {
    id: "hashvault",
    url: "pool.hashvault.pro:443",
    feePct: 0.9,
    tls: true,
    note: "EU-friendly, transparent stats",
    reliability: 88,
  },
];

export type RankedPool = MoneroPoolSpec & {
  score: number;
  rank: number;
  netFeeMultiplier: number;
};

/** Score pools — lower fee + reliability bonus; MoneroOcean bonus on high network hash. */
export function rankPoolsByProfitability(input?: {
  networkHashRate?: number;
  override?: string;
}): RankedPool[] {
  const override = input?.override ?? process.env.MONERO_POOL;
  if (override) {
    const known = MONERO_POOL_CATALOG.find((p) => p.url === override);
    const custom: MoneroPoolSpec = known ?? {
      id: "custom",
      url: override,
      feePct: 1,
      tls: override.includes(":443"),
      note: "MONERO_POOL override",
      reliability: 80,
    };
    return [{ ...custom, score: 100, rank: 1, netFeeMultiplier: 1 - custom.feePct / 100 }];
  }

  const netHash = input?.networkHashRate ?? 0;
  const scored = MONERO_POOL_CATALOG.map((p) => {
    let score = 100 - p.feePct * 10 + p.reliability * 0.05;
    if (p.id === "moneroocean" && netHash > 500_000_000) score += 5;
    if (p.id === "supportxmr") score += 3;
    return {
      ...p,
      score,
      rank: 0,
      netFeeMultiplier: 1 - p.feePct / 100,
    };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.map((p, i) => ({ ...p, rank: i + 1 }));
}

/** Primary pool + ordered failover list for xmrig multi-pool config. */
export function buildPoolFailoverList(input?: {
  networkHashRate?: number;
  override?: string;
  maxPools?: number;
}): RankedPool[] {
  const maxPools = input?.maxPools ?? Number(process.env.MINING_POOL_FAILOVER_COUNT || 3);
  return rankPoolsByProfitability(input).slice(0, Math.max(1, maxPools));
}

export type ProfitabilityEstimate = {
  hashrateHps: number;
  networkHashRate: number;
  poolId: string;
  poolFeePct: number;
  grossDailyXmr: number;
  netDailyXmr: number;
  netWeeklyXmr: number;
  netMonthlyXmr: number;
  networkSharePct: number;
  uptimeAssumption: number;
};

export function estimateProfitability(input: {
  hashrateHps: number;
  networkHashRate: number;
  poolFeePct?: number;
  poolId?: string;
  uptimePct?: number;
  blockReward?: number;
  blockTimeSec?: number;
}): ProfitabilityEstimate {
  const uptime = (input.uptimePct ?? 99) / 100;
  const feePct = input.poolFeePct ?? 0;
  const grossDaily = estimateDailyXmr({
    hashrateHps: input.hashrateHps,
    networkHashRate: input.networkHashRate,
    blockReward: input.blockReward,
    blockTimeSec: input.blockTimeSec,
  });
  const netDaily = grossDaily * (1 - feePct / 100) * uptime;
  const share =
    input.networkHashRate > 0 ? (input.hashrateHps / input.networkHashRate) * 100 : 0;

  return {
    hashrateHps: input.hashrateHps,
    networkHashRate: input.networkHashRate,
    poolId: input.poolId ?? "unknown",
    poolFeePct: feePct,
    grossDailyXmr: Number(grossDaily.toFixed(10)),
    netDailyXmr: Number(netDaily.toFixed(10)),
    netWeeklyXmr: Number((netDaily * 7).toFixed(10)),
    netMonthlyXmr: Number((netDaily * 30).toFixed(10)),
    networkSharePct: Number(share.toExponential(4)),
    uptimeAssumption: uptime,
  };
}

/** Hashrate (H/s) needed to break even on daily electricity cost. */
export function breakEvenHashrate(input: {
  networkHashRate: number;
  dailyElectricityUsd: number;
  xmrUsdPrice: number;
  poolFeePct?: number;
  blockReward?: number;
  blockTimeSec?: number;
}): number {
  const { networkHashRate, dailyElectricityUsd, xmrUsdPrice } = input;
  if (!networkHashRate || !xmrUsdPrice || dailyElectricityUsd <= 0) return Infinity;

  const feeMult = 1 - (input.poolFeePct ?? 0) / 100;
  const blockReward = input.blockReward ?? 0.6;
  const blockTimeSec = input.blockTimeSec ?? 120;
  const blocksPerDay = 86400 / blockTimeSec;
  const xmrPerHpsPerDay =
    (blocksPerDay * blockReward * feeMult) / networkHashRate;
  const xmrNeeded = dailyElectricityUsd / xmrUsdPrice;
  if (xmrPerHpsPerDay <= 0) return Infinity;
  return xmrNeeded / xmrPerHpsPerDay;
}

export type MiningProfitabilityDashboard = {
  kind: "mining-profitability";
  version: "1.0.0";
  updatedAt: string;
  honesty: typeof MINING_PROFITABILITY_HONESTY;
  pools: RankedPool[];
  primaryPool: RankedPool;
  failoverPools: RankedPool[];
  estimate: ProfitabilityEstimate | null;
  breakEven: {
    dailyElectricityUsd: number;
    xmrUsdPrice: number;
    breakEvenHashrateHps: number | null;
    breakEvenHashrateHuman: string | null;
  };
  scaling: {
    cpuThreads: number;
    cpuCores: number;
    horizontalWorkers: number;
    note: string;
  };
  runtime?: {
    hashrateHps: number | null;
    hashrateHuman: string | null;
    sharesAccepted: number;
    sharesRejected: number;
    uptimeSeconds: number | null;
    restarts: number;
    poolConnected: boolean;
    activePoolId: string | null;
  };
};

function formatHashrate(hps: number | null): string | null {
  if (hps == null || !Number.isFinite(hps)) return null;
  if (hps >= 1_000_000) return `${(hps / 1_000_000).toFixed(2)} MH/s`;
  if (hps >= 1_000) return `${(hps / 1_000).toFixed(2)} kH/s`;
  return `${hps.toFixed(2)} H/s`;
}

export function buildMiningProfitabilityDashboard(input: {
  hashrateHps?: number | null;
  networkHashRate: number;
  cpuThreads: number;
  cpuCores: number;
  horizontalWorkers?: number;
  poolOverride?: string;
  sharesAccepted?: number;
  sharesRejected?: number;
  uptimeSeconds?: number | null;
  restarts?: number;
  poolConnected?: boolean;
  activePoolId?: string | null;
  dailyElectricityUsd?: number;
  xmrUsdPrice?: number;
}): MiningProfitabilityDashboard {
  const pools = rankPoolsByProfitability({
    networkHashRate: input.networkHashRate,
    override: input.poolOverride,
  });
  const primary = pools[0]!;
  const failover = pools.slice(1);
  const hps = input.hashrateHps ?? 0;

  const estimate =
    hps > 0 && input.networkHashRate > 0
      ? estimateProfitability({
          hashrateHps: hps,
          networkHashRate: input.networkHashRate,
          poolFeePct: primary.feePct,
          poolId: primary.id,
        })
      : null;

  const elecUsd = input.dailyElectricityUsd ?? Number(process.env.MINING_DAILY_ELECTRICITY_USD || 0);
  const xmrPrice = input.xmrUsdPrice ?? Number(process.env.XMR_USD_PRICE || 160);
  const beHps =
    elecUsd > 0
      ? breakEvenHashrate({
          networkHashRate: input.networkHashRate,
          dailyElectricityUsd: elecUsd,
          xmrUsdPrice: xmrPrice,
          poolFeePct: primary.feePct,
        })
      : null;

  return {
    kind: "mining-profitability",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    honesty: MINING_PROFITABILITY_HONESTY,
    pools,
    primaryPool: primary,
    failoverPools: failover,
    estimate,
    breakEven: {
      dailyElectricityUsd: elecUsd,
      xmrUsdPrice: xmrPrice,
      breakEvenHashrateHps: beHps != null && Number.isFinite(beHps) ? beHps : null,
      breakEvenHashrateHuman: formatHashrate(beHps != null && Number.isFinite(beHps) ? beHps : null),
    },
    scaling: {
      cpuThreads: input.cpuThreads,
      cpuCores: input.cpuCores,
      horizontalWorkers: input.horizontalWorkers ?? 1,
      note: "Thread scaling on one VM helps until CPU-bound; horizontal scale = N VMs × threads each.",
    },
    runtime: {
      hashrateHps: input.hashrateHps ?? null,
      hashrateHuman: formatHashrate(input.hashrateHps ?? null),
      sharesAccepted: input.sharesAccepted ?? 0,
      sharesRejected: input.sharesRejected ?? 0,
      uptimeSeconds: input.uptimeSeconds ?? null,
      restarts: input.restarts ?? 0,
      poolConnected: input.poolConnected ?? false,
      activePoolId: input.activePoolId ?? primary.id,
    },
  };
}

/** Detect pool disconnect from xmrig log lines — triggers failover config rebuild. */
export function shouldFailoverPool(logLines: string[], disconnectThresholdMs = 120_000): boolean {
  const joined = logLines.join("\n").toLowerCase();
  if (/disconnect|connection refused|login failed|ban|timeout|socket error/i.test(joined)) {
    return true;
  }
  const lastAccepted = [...logLines]
    .reverse()
    .find((l) => /accepted/i.test(l) && /share|diff/i.test(l));
  if (!lastAccepted) return false;
  const tsMatch = lastAccepted.match(/\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/);
  if (!tsMatch) return false;
  const lastAt = new Date(tsMatch[1]!.replace(" ", "T") + "Z").getTime();
  if (Number.isNaN(lastAt)) return false;
  return Date.now() - lastAt > disconnectThresholdMs;
}

/** Rotate primary pool to next failover candidate. */
export function rotatePoolFailover(
  currentPoolId: string,
  ranked: RankedPool[],
): RankedPool[] {
  if (ranked.length <= 1) return ranked;
  const idx = ranked.findIndex((p) => p.id === currentPoolId);
  if (idx < 0) return ranked;
  const rotated = [...ranked.slice(idx + 1), ...ranked.slice(0, idx + 1)];
  return rotated.map((p, i) => ({ ...p, rank: i + 1 }));
}
