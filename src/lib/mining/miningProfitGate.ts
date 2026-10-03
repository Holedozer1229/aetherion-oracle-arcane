/**
 * Mining profit gate — honest USD estimates and worthwhile threshold checks.
 *
 * Only mine when estimated daily profit exceeds MINING_MIN_DAILY_USD (default $1).
 * Mainnet CPU mining on a cloud VM is almost never worthwhile at that threshold.
 */

import { cpus } from "node:os";
import { fetchMoneroNetwork } from "./merkabaMoneroMine";
import { estimateDailyXmr } from "./quantumMoneroBoost";
import {
  estimateProfitability,
  breakEvenHashrate,
  rankPoolsByProfitability,
} from "./miningProfitability";
import { detectOptimalThreadBudget } from "./miningScale";
import { BTC_NETWORKS, type BtcNetwork } from "./merkabaBtcDaemon";

export const MINING_PROFIT_GATE_HONESTY =
  "Worthwhile mining = estimated daily USD ≥ MINING_MIN_DAILY_USD after pool fees. " +
  "Cloud VM CPU RandomX earns cents/day; mainnet SHA256d CPU earns ~$0 vs ASIC farms. " +
  "Signet/testnet are learning-only ($0). Lower threshold for hobby mining or add hardware.";

export type MiningCoinId =
  | "monero-randomx"
  | "bitcoin-mainnet"
  | "bitcoin-signet"
  | "bitcoin-testnet4"
  | "bitcoin-regtest";

export type MiningProfitGateConfig = {
  minDailyUsd: number;
  minHashrateHps: number | null;
  autoStop: boolean;
  force: boolean;
  dailyElectricityUsd: number;
  xmrUsdPrice: number | null;
  btcUsdPrice: number | null;
  measuredHashrateHps: number | null;
  measuredBtcHashrateHps: number | null;
};

export type ShouldMineVerdict = {
  worthwhile: boolean;
  estimatedDailyUsd: number;
  estimatedDailyXmr: number | null;
  estimatedDailyBtc: number | null;
  reason: string;
  recommendation: string;
  learningOk: boolean;
  forced: boolean;
  meetsHashrateFloor: boolean;
};

export type CoinEstimate = {
  coinId: MiningCoinId;
  label: string;
  algorithm: string;
  network: string;
  hashrateHps: number;
  hashrateHuman: string | null;
  estimatedDailyUsd: number;
  estimatedDailyXmr: number | null;
  estimatedDailyBtc: number | null;
  worthwhile: boolean;
  learningOk: boolean;
  rank: number;
  verdict: ShouldMineVerdict;
};

export type MiningProfitGateStatus = {
  kind: "mining-profit-gate";
  version: "1.0.0";
  updatedAt: string;
  honesty: typeof MINING_PROFIT_GATE_HONESTY;
  config: MiningProfitGateConfig;
  activeMiner: MiningCoinId | "IDLE";
  recommendation: string;
  verdict: "WORTHWHILE" | "IDLE" | "FORCED";
  ranked: CoinEstimate[];
  bestWorthwhile: CoinEstimate | null;
  network: {
    monero: { hashRate: number; height: number; source: string; xmrUsdPrice: number };
    bitcoin: { networkHashRateHps: number; blockRewardBtc: number; btcUsdPrice: number; source: string };
  };
  vm: {
    cpuCores: number;
    cpuThreads: number;
    measuredMoneroHashrateHps: number | null;
    measuredBtcHashrateHps: number | null;
  };
  actions: {
    moneroDaemon: "START" | "STOP" | "SKIP_FORCED" | "SKIP_UNPROFITABLE";
    btcDaemon: "START" | "STOP" | "SKIP_FORCED" | "SKIP_UNPROFITABLE" | "SKIP_LEARNING";
  };
};

const BTC_BLOCK_REWARD = 3.125;
const BTC_BLOCK_TIME_SEC = 600;
const BTC_NETWORK_HASHRATE_HPS_DEFAULT = 600e18;

export function formatHashrate(hps: number | null): string | null {
  if (hps == null || !Number.isFinite(hps) || hps <= 0) return null;
  if (hps >= 1e18) return `${(hps / 1e18).toFixed(2)} EH/s`;
  if (hps >= 1e15) return `${(hps / 1e15).toFixed(2)} PH/s`;
  if (hps >= 1e12) return `${(hps / 1e12).toFixed(2)} TH/s`;
  if (hps >= 1e9) return `${(hps / 1e9).toFixed(2)} GH/s`;
  if (hps >= 1e6) return `${(hps / 1e6).toFixed(2)} MH/s`;
  if (hps >= 1e3) return `${(hps / 1e3).toFixed(2)} kH/s`;
  return `${hps.toFixed(2)} H/s`;
}

export function loadMiningProfitGateConfig(
  env: NodeJS.ProcessEnv = process.env,
): MiningProfitGateConfig {
  const minDailyUsd = Number(env.MINING_MIN_DAILY_USD ?? "1.00");
  const minHashrateRaw = env.MINING_MIN_HASHRATE_HPS;
  const minHashrateHps =
    minHashrateRaw != null && minHashrateRaw !== ""
      ? Number(minHashrateRaw)
      : null;
  return {
    minDailyUsd: Number.isFinite(minDailyUsd) ? minDailyUsd : 1.0,
    minHashrateHps:
      minHashrateHps != null && Number.isFinite(minHashrateHps) ? minHashrateHps : null,
    autoStop: env.MINING_AUTO_STOP === "1",
    force: env.MINING_FORCE === "1",
    dailyElectricityUsd: Number(env.MINING_DAILY_ELECTRICITY_USD || 0),
    xmrUsdPrice: env.XMR_USD_PRICE ? Number(env.XMR_USD_PRICE) : null,
    btcUsdPrice: env.BTC_USD_PRICE ? Number(env.BTC_USD_PRICE) : null,
    measuredHashrateHps: env.MINING_MEASURED_HASHRATE_HPS
      ? Number(env.MINING_MEASURED_HASHRATE_HPS)
      : null,
    measuredBtcHashrateHps: env.MINING_MEASURED_BTC_HASHRATE_HPS
      ? Number(env.MINING_MEASURED_BTC_HASHRATE_HPS)
      : null,
  };
}

export async function fetchXmrUsdPrice(fallback = 160): Promise<number> {
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=monero&vs_currencies=usd",
    );
    if (res.ok) {
      const j = (await res.json()) as { monero?: { usd?: number } };
      const price = j.monero?.usd;
      if (typeof price === "number" && price > 0) return price;
    }
  } catch {
    /* fallback */
  }
  return fallback;
}

export async function fetchBtcUsdPrice(fallback = 95000): Promise<number> {
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd",
    );
    if (res.ok) {
      const j = (await res.json()) as { bitcoin?: { usd?: number } };
      const price = j.bitcoin?.usd;
      if (typeof price === "number" && price > 0) return price;
    }
  } catch {
    /* fallback */
  }
  return fallback;
}

export async function fetchBtcNetworkHashrateHps(): Promise<{
  networkHashRateHps: number;
  source: string;
}> {
  try {
    const res = await fetch("https://mempool.space/api/v1/mining/hashrate/1w");
    if (res.ok) {
      const j = (await res.json()) as {
        currentHashrate?: number;
        currentDifficulty?: number;
      };
      if (typeof j.currentHashrate === "number" && j.currentHashrate > 0) {
        return {
          networkHashRateHps: j.currentHashrate,
          source: "mempool.space/api/v1/mining/hashrate/1w",
        };
      }
    }
  } catch {
    /* fallback */
  }
  return {
    networkHashRateHps: BTC_NETWORK_HASHRATE_HPS_DEFAULT,
    source: "fallback-600EH/s",
  };
}

export function estimateBtcDaily(input: {
  hashrateHps: number;
  networkHashRateHps: number;
  blockRewardBtc?: number;
  blockTimeSec?: number;
}): number {
  const { hashrateHps, networkHashRateHps } = input;
  if (!hashrateHps || !networkHashRateHps || networkHashRateHps <= 0) return 0;
  const blockReward = input.blockRewardBtc ?? BTC_BLOCK_REWARD;
  const blockTimeSec = input.blockTimeSec ?? BTC_BLOCK_TIME_SEC;
  const blocksPerDay = 86400 / blockTimeSec;
  const share = hashrateHps / networkHashRateHps;
  return share * blocksPerDay * blockReward;
}

export function defaultMoneroHashrateHps(config: MiningProfitGateConfig): number {
  if (config.measuredHashrateHps && config.measuredHashrateHps > 0) {
    return config.measuredHashrateHps;
  }
  return detectOptimalThreadBudget() * 400;
}

export function defaultBtcHashrateHps(config: MiningProfitGateConfig): number {
  if (config.measuredBtcHashrateHps && config.measuredBtcHashrateHps > 0) {
    return config.measuredBtcHashrateHps;
  }
  return 500_000;
}

function buildRecommendation(input: {
  worthwhile: boolean;
  estimatedDailyUsd: number;
  minDailyUsd: number;
  coinId: MiningCoinId;
  learningOk: boolean;
}): string {
  if (input.worthwhile) {
    return `Estimated $${input.estimatedDailyUsd.toFixed(4)}/day ≥ $${input.minDailyUsd.toFixed(2)} threshold — OK to mine.`;
  }
  if (input.learningOk) {
    return `$0 expected profit — OK for learning/demo only. Set MINING_FORCE=1 or lower MINING_MIN_DAILY_USD for hobby mining.`;
  }
  if (input.coinId === "bitcoin-mainnet") {
    return `Mainnet CPU SHA256d ≈ $0/day vs ~600 EH/s ASIC network. Need ASIC farm or lower threshold for hobby.`;
  }
  if (input.coinId === "monero-randomx") {
    const neededMult = input.minDailyUsd / Math.max(input.estimatedDailyUsd, 1e-9);
    return `~$${input.estimatedDailyUsd.toFixed(4)}/day on this VM — need ~${neededMult.toFixed(0)}× hashrate, cheaper power, or MINING_MIN_DAILY_USD=${Math.max(0.01, input.estimatedDailyUsd * 0.9).toFixed(2)} for hobby.`;
  }
  return `Below $${input.minDailyUsd.toFixed(2)}/day threshold — IDLE recommended.`;
}

export function shouldMine(
  coinId: MiningCoinId,
  input: {
    config: MiningProfitGateConfig;
    estimatedDailyUsd: number;
    estimatedDailyXmr?: number | null;
    estimatedDailyBtc?: number | null;
    hashrateHps: number;
    learningOk?: boolean;
  },
): ShouldMineVerdict {
  const { config, estimatedDailyUsd, hashrateHps } = input;
  const learningOk = input.learningOk ?? false;
  const meetsUsdThreshold = estimatedDailyUsd >= config.minDailyUsd;
  const meetsHashrateFloor =
    config.minHashrateHps == null || hashrateHps >= config.minHashrateHps;
  const forced = config.force;

  let worthwhile = meetsUsdThreshold && meetsHashrateFloor;
  let reason: string;

  if (forced) {
    worthwhile = true;
    reason = "MINING_FORCE=1 — user override; mining despite low profit.";
  } else if (learningOk && !meetsUsdThreshold) {
    worthwhile = false;
    reason = "Learning network — $0 expected profit; not worthwhile at profit threshold.";
  } else if (!meetsHashrateFloor) {
    worthwhile = false;
    reason = `Hashrate ${formatHashrate(hashrateHps)} below MINING_MIN_HASHRATE_HPS floor (${formatHashrate(config.minHashrateHps)}).`;
  } else if (!meetsUsdThreshold) {
    worthwhile = false;
    reason = `Estimated $${estimatedDailyUsd.toFixed(4)}/day < $${config.minDailyUsd.toFixed(2)} MINING_MIN_DAILY_USD threshold.`;
  } else {
    reason = `Estimated $${estimatedDailyUsd.toFixed(4)}/day meets $${config.minDailyUsd.toFixed(2)} threshold.`;
  }

  return {
    worthwhile,
    estimatedDailyUsd,
    estimatedDailyXmr: input.estimatedDailyXmr ?? null,
    estimatedDailyBtc: input.estimatedDailyBtc ?? null,
    reason,
    recommendation: buildRecommendation({
      worthwhile,
      estimatedDailyUsd,
      minDailyUsd: config.minDailyUsd,
      coinId,
      learningOk,
    }),
    learningOk,
    forced,
    meetsHashrateFloor,
  };
}

export async function assessMiningProfitGate(input?: {
  config?: MiningProfitGateConfig;
  moneroHashrateHps?: number;
  btcHashrateHps?: number;
  btcNetwork?: BtcNetwork;
}): Promise<MiningProfitGateStatus> {
  const config = input?.config ?? loadMiningProfitGateConfig();
  const moneroHps = input?.moneroHashrateHps ?? defaultMoneroHashrateHps(config);
  const btcHps = input?.btcHashrateHps ?? defaultBtcHashrateHps(config);

  const [moneroNet, xmrPrice, btcPrice, btcNet] = await Promise.all([
    fetchMoneroNetwork(),
    config.xmrUsdPrice != null ? Promise.resolve(config.xmrUsdPrice) : fetchXmrUsdPrice(),
    config.btcUsdPrice != null ? Promise.resolve(config.btcUsdPrice) : fetchBtcUsdPrice(),
    fetchBtcNetworkHashrateHps(),
  ]);

  const primaryPool = rankPoolsByProfitability({ networkHashRate: moneroNet.hashRate })[0]!;
  const moneroEst = estimateProfitability({
    hashrateHps: moneroHps,
    networkHashRate: moneroNet.hashRate,
    poolFeePct: primaryPool.feePct,
    poolId: primaryPool.id,
  });
  const moneroDailyUsd = moneroEst.netDailyXmr * xmrPrice;
  const moneroDailyUsdNetElec = Math.max(
    0,
    moneroDailyUsd - config.dailyElectricityUsd,
  );

  const btcDailyBtc = estimateBtcDaily({
    hashrateHps: btcHps,
    networkHashRateHps: btcNet.networkHashRateHps,
  });
  const btcDailyUsd = btcDailyBtc * btcPrice;

  const coinDefs: Array<{
    coinId: MiningCoinId;
    label: string;
    algorithm: string;
    network: string;
    hashrateHps: number;
    estimatedDailyUsd: number;
    estimatedDailyXmr: number | null;
    estimatedDailyBtc: number | null;
    learningOk: boolean;
  }> = [
    {
      coinId: "monero-randomx",
      label: "Monero (RandomX)",
      algorithm: "RandomX rx/0",
      network: "mainnet",
      hashrateHps: moneroHps,
      estimatedDailyUsd: moneroDailyUsdNetElec,
      estimatedDailyXmr: moneroEst.netDailyXmr,
      estimatedDailyBtc: null,
      learningOk: false,
    },
    {
      coinId: "bitcoin-mainnet",
      label: "Bitcoin mainnet",
      algorithm: "SHA256d",
      network: "mainnet",
      hashrateHps: btcHps,
      estimatedDailyUsd: btcDailyUsd,
      estimatedDailyXmr: null,
      estimatedDailyBtc: btcDailyBtc,
      learningOk: false,
    },
    {
      coinId: "bitcoin-signet",
      label: "Bitcoin signet",
      algorithm: "SHA256d",
      network: "signet",
      hashrateHps: btcHps,
      estimatedDailyUsd: 0,
      estimatedDailyXmr: null,
      estimatedDailyBtc: 0,
      learningOk: true,
    },
    {
      coinId: "bitcoin-testnet4",
      label: "Bitcoin testnet4",
      algorithm: "SHA256d",
      network: "testnet4",
      hashrateHps: btcHps,
      estimatedDailyUsd: 0,
      estimatedDailyXmr: null,
      estimatedDailyBtc: 0,
      learningOk: true,
    },
    {
      coinId: "bitcoin-regtest",
      label: "Bitcoin regtest",
      algorithm: "SHA256d",
      network: "regtest",
      hashrateHps: btcHps,
      estimatedDailyUsd: 0,
      estimatedDailyXmr: null,
      estimatedDailyBtc: 0,
      learningOk: true,
    },
  ];

  const ranked = coinDefs
    .map((c) => {
      const verdict = shouldMine(c.coinId, {
        config,
        estimatedDailyUsd: c.estimatedDailyUsd,
        estimatedDailyXmr: c.estimatedDailyXmr,
        estimatedDailyBtc: c.estimatedDailyBtc,
        hashrateHps: c.hashrateHps,
        learningOk: c.learningOk,
      });
      return {
        ...c,
        hashrateHuman: formatHashrate(c.hashrateHps),
        worthwhile: verdict.worthwhile,
        rank: 0,
        verdict,
      };
    })
    .sort((a, b) => {
      if (a.worthwhile !== b.worthwhile) return a.worthwhile ? -1 : 1;
      return b.estimatedDailyUsd - a.estimatedDailyUsd;
    })
    .map((c, i) => ({ ...c, rank: i + 1 }));

  const bestWorthwhile = ranked.find((c) => c.worthwhile) ?? null;
  const activeMiner: MiningCoinId | "IDLE" = bestWorthwhile?.coinId ?? "IDLE";
  const verdict: MiningProfitGateStatus["verdict"] = config.force
    ? "FORCED"
    : bestWorthwhile
      ? "WORTHWHILE"
      : "IDLE";

  const recommendation =
    bestWorthwhile != null
      ? `Mine ${bestWorthwhile.label} — est. $${bestWorthwhile.estimatedDailyUsd.toFixed(4)}/day.`
      : config.force
        ? "MINING_FORCE=1 — daemons may run despite unprofitable estimates."
        : `No coin meets $${config.minDailyUsd.toFixed(2)}/day threshold on this VM — IDLE. Lower MINING_MIN_DAILY_USD for hobby mining or add hashrate/ASICs.`;

  const btcNetwork = input?.btcNetwork ?? "mainnet";
  const btcLearning = BTC_NETWORKS[btcNetwork]?.learningNetwork ?? false;

  return {
    kind: "mining-profit-gate",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    honesty: MINING_PROFIT_GATE_HONESTY,
    config,
    activeMiner,
    recommendation,
    verdict,
    ranked,
    bestWorthwhile,
    network: {
      monero: {
        hashRate: moneroNet.hashRate,
        height: moneroNet.height,
        source: moneroNet.source,
        xmrUsdPrice: xmrPrice,
      },
      bitcoin: {
        networkHashRateHps: btcNet.networkHashRateHps,
        blockRewardBtc: BTC_BLOCK_REWARD,
        btcUsdPrice: btcPrice,
        source: btcNet.source,
      },
    },
    vm: {
      cpuCores: cpus().length,
      cpuThreads: detectOptimalThreadBudget(),
      measuredMoneroHashrateHps: config.measuredHashrateHps,
      measuredBtcHashrateHps: config.measuredBtcHashrateHps,
    },
    actions: {
      moneroDaemon: config.force
        ? "SKIP_FORCED"
        : ranked.find((c) => c.coinId === "monero-randomx")?.worthwhile
          ? "START"
          : "SKIP_UNPROFITABLE",
      btcDaemon: config.force
        ? "SKIP_FORCED"
        : btcLearning
          ? "SKIP_LEARNING"
          : ranked.find((c) => c.coinId === "bitcoin-mainnet")?.worthwhile
            ? "START"
            : "SKIP_UNPROFITABLE",
    },
  };
}

/** Gate check for a specific coin daemon — used before start and on periodic re-check. */
export async function checkCoinProfitGate(
  coinId: MiningCoinId,
  input?: {
    config?: MiningProfitGateConfig;
    hashrateHps?: number;
    btcNetwork?: BtcNetwork;
  },
): Promise<ShouldMineVerdict & { coinId: MiningCoinId; gateStatus: MiningProfitGateStatus }> {
  const status = await assessMiningProfitGate({
    config: input?.config,
    moneroHashrateHps:
      coinId === "monero-randomx" ? input?.hashrateHps : undefined,
    btcHashrateHps: coinId.startsWith("bitcoin") ? input?.hashrateHps : undefined,
    btcNetwork: input?.btcNetwork,
  });
  const coin = status.ranked.find((c) => c.coinId === coinId);
  if (!coin) {
    const fallback = shouldMine(coinId, {
      config: status.config,
      estimatedDailyUsd: 0,
      hashrateHps: input?.hashrateHps ?? 0,
      learningOk: coinId !== "monero-randomx" && coinId !== "bitcoin-mainnet",
    });
    return { ...fallback, coinId, gateStatus: status };
  }
  return { ...coin.verdict, coinId, gateStatus: status };
}

export function breakEvenMoneroHashrateForUsd(input: {
  targetDailyUsd: number;
  networkHashRate: number;
  xmrUsdPrice: number;
  poolFeePct?: number;
}): number {
  const xmrNeeded = input.targetDailyUsd / input.xmrUsdPrice;
  const dailyXmrPerHps =
    estimateDailyXmr({ hashrateHps: 1, networkHashRate: input.networkHashRate }) *
    (1 - (input.poolFeePct ?? 0) / 100);
  if (dailyXmrPerHps <= 0) return Infinity;
  return xmrNeeded / dailyXmrPerHps;
}

export function miningProfitGateTraceLines(status: MiningProfitGateStatus): string[] {
  const top = status.ranked.slice(0, 5);
  return [
    "MINING PROFIT GATE — honest worthwhile threshold",
    status.honesty,
    "",
    `threshold · $${status.config.minDailyUsd.toFixed(2)}/day · autoStop=${status.config.autoStop} · force=${status.config.force}`,
    `verdict · ${status.verdict} · active · ${status.activeMiner}`,
    status.recommendation,
    "",
    "── ranked estimates ──",
    ...top.map(
      (c) =>
        `#${c.rank} ${c.label} · ${c.hashrateHuman ?? "?"} · ` +
        `$${c.estimatedDailyUsd.toFixed(4)}/day · worthwhile=${c.worthwhile} · learning=${c.learningOk}`,
    ),
    "",
    `XMR $${status.network.monero.xmrUsdPrice.toFixed(2)} · net ${formatHashrate(status.network.monero.hashRate)}`,
    `BTC $${status.network.bitcoin.btcUsdPrice.toFixed(0)} · net ${formatHashrate(status.network.bitcoin.networkHashRateHps)}`,
  ];
}
