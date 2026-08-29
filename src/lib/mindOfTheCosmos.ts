/**
 * Mind of the Cosmos — Vercel frontend for 24/7 leftover extraction
 * compounded into documented liquidity (not invented 137 ETH).
 */

import { CANONICAL_BOOTY_ETH, ETH_USD_ORACLE, TREASURE_VAULT } from "./pirateTreasureFunding";
import {
  ENGINE_SELF_FUND_PATH,
  LAST_VACUUM_NET_WEI,
  engineSelfFundPerDay,
  type EngineSelfFund,
} from "./engineSelfFund";
import {
  FLYWHEEL_BERTH,
  GAS_TANK_BPS,
  UNCHARTED_FLYWHEEL_PATH,
  buildUnchartedFlywheel,
  flywheelCopy,
  splitGasTankAndBerth,
  type FlywheelReport,
} from "./unchartedDustFlywheel";
import { ARTIFICIAL_DUST_PATH, buildArtificialDust, type ArtificialDustReport } from "./artificialDust";

export {
  ENGINE_SELF_FUND_PATH,
  LAST_VACUUM_NET_WEI,
  engineSelfFundPerDay,
  type EngineSelfFund,
} from "./engineSelfFund";

export {
  FLYWHEEL_BERTH,
  GAS_TANK_BPS,
  UNCHARTED_FLYWHEEL_PATH,
  buildUnchartedFlywheel,
  flywheelCopy,
  splitGasTankAndBerth,
  type FlywheelReport,
} from "./unchartedDustFlywheel";

export { ARTIFICIAL_DUST_PATH, buildArtificialDust, type ArtificialDustReport } from "./artificialDust";

export const MIND_OF_THE_COSMOS = "Mind of the Cosmos";
export const MIND_PATH = "/mind-of-the-cosmos";
export const MIND_STATUS_PATH = "/treasure/dust-vacuum-status.json";
export const MIND_SELF_FUND_PATH = ENGINE_SELF_FUND_PATH;
export const MIND_FLYWHEEL_PATH = UNCHARTED_FLYWHEEL_PATH;
export const MIND_ARTIFICIAL_PATH = ARTIFICIAL_DUST_PATH;
export const MIND_MANIFEST_PATH = "/mind-of-the-cosmos/manifest.json";

/** Empty CREATE2 berth — surplus WETH / captain's-cut destination once docked. */
export const LIQUIDITY_BERTH = FLYWHEEL_BERTH;

/** Documented SKYNT / WETH reference pair (Ethereum). */
export const LIQUIDITY_PAIR = {
  venue: "SKYNT / WETH",
  chain: "ethereum",
  token: "SKYNT",
  quote: "WETH",
} as const;

export const WATCH_INTERVAL_MS = 60_000;
/** Legacy full-reinvest. The flywheel keeps GAS_TANK_BPS in L1 ETH first. */
export const LIQUIDITY_REINVEST_BPS = 10_000;

/** Last recorded 24/7 cycle — used when the live JSON feed is unreachable. */
export const FALLBACK_VACUUM_STATUS = {
  intervalMs: WATCH_INTERVAL_MS,
  cycle: 1,
  mode: "dry-run",
  profit: {
    netWei: LAST_VACUUM_NET_WEI,
    netEth: 0.007123148111589634,
    verdict: "PROFITABLE",
  },
};

export type CosmosVacuumProfit = {
  netWei: string;
  netEth: number;
  verdict: string;
  intervalMs?: number;
  cycle?: number;
  mode?: string;
};

export type LiquidityCompound = {
  extractedEth: number;
  extractedUsd: number;
  reinvestEth: number;
  reinvestUsd: number;
  reinvestBps: number;
  destination: string;
  pair: string;
  ghostGalleonExcludedEth: number;
  watchIntervalMs: number;
  cyclesPerDay: number;
  /** Only meaningful if new leftover arrives every cycle — not a promised APY. */
  ifRecurringUsdPerDay: number;
};

export function weiStringToEth(wei: string | number | bigint): number {
  try {
    const n = typeof wei === "bigint" ? wei : BigInt(String(wei));
    return Number(n) / 1e18;
  } catch {
    return 0;
  }
}

export function ethToUsd(eth: number, ethUsd = ETH_USD_ORACLE): number {
  return eth * ethUsd;
}

/**
 * Compound 100% of extracted net into liquidity. 137 ETH title is excluded.
 */
export function compoundIntoLiquidity(input: {
  netWei: string | bigint;
  intervalMs?: number;
  ethUsd?: number;
}): LiquidityCompound {
  const extractedEth = Math.max(0, weiStringToEth(input.netWei));
  const reinvestBps = LIQUIDITY_REINVEST_BPS;
  const reinvestEth = (extractedEth * reinvestBps) / 10_000;
  const intervalMs = input.intervalMs && input.intervalMs > 0 ? input.intervalMs : WATCH_INTERVAL_MS;
  const cyclesPerDay = 86_400_000 / intervalMs;
  const ethUsd = input.ethUsd ?? ETH_USD_ORACLE;
  return {
    extractedEth,
    extractedUsd: ethToUsd(extractedEth, ethUsd),
    reinvestEth,
    reinvestUsd: ethToUsd(reinvestEth, ethUsd),
    reinvestBps,
    destination: LIQUIDITY_BERTH,
    pair: `${LIQUIDITY_PAIR.venue} → berth`,
    ghostGalleonExcludedEth: CANONICAL_BOOTY_ETH,
    watchIntervalMs: intervalMs,
    cyclesPerDay,
    ifRecurringUsdPerDay: ethToUsd(reinvestEth, ethUsd) * cyclesPerDay,
  };
}

export function readVacuumProfit(raw: unknown): CosmosVacuumProfit {
  const profit = (raw as { profit?: Record<string, unknown> } | null)?.profit ?? {};
  const intervalMs = Number((raw as { intervalMs?: unknown })?.intervalMs ?? WATCH_INTERVAL_MS);
  return {
    netWei: String(profit.netWei ?? "0"),
    netEth: typeof profit.netEth === "number" ? profit.netEth : weiStringToEth(String(profit.netWei ?? "0")),
    verdict: String(profit.verdict ?? "UNPROFITABLE"),
    intervalMs: Number.isFinite(intervalMs) && intervalMs > 0 ? intervalMs : WATCH_INTERVAL_MS,
    cycle: Number((raw as { cycle?: unknown })?.cycle ?? 0) || 0,
    mode: String((raw as { mode?: unknown })?.mode ?? "dry-run"),
  };
}

export function cosmosFlywheel(input: {
  netWei?: string | bigint;
  intervalMs?: number;
  dryRunCycles?: number;
  l1WeiPerGas?: string | bigint;
  zkWeiPerGas?: string | bigint;
  l1BaseFeeWei?: string | bigint | null;
  gasSource?: "live" | "fallback";
} = {}): FlywheelReport {
  return buildUnchartedFlywheel({
    findings: [],
    chartedVacuumNetWei: input.netWei ?? FALLBACK_VACUUM_STATUS.profit.netWei,
    intervalMs: input.intervalMs ?? FALLBACK_VACUUM_STATUS.intervalMs,
    dryRunCycles: input.dryRunCycles ?? FALLBACK_VACUUM_STATUS.cycle,
    l1WeiPerGas: input.l1WeiPerGas,
    zkWeiPerGas: input.zkWeiPerGas,
    l1BaseFeeWei: input.l1BaseFeeWei,
    gasSource: input.gasSource,
  });
}

export function cosmosArtificialDust(input: {
  netWei?: string | bigint;
  live?: boolean;
} = {}): ArtificialDustReport {
  return buildArtificialDust({
    seedWei: input.netWei ?? FALLBACK_VACUUM_STATUS.profit.netWei,
    live: input.live,
  });
}

export function cosmosSelfFund(input: {
  netWei?: string | bigint;
  intervalMs?: number;
  dryRunCycles?: number;
  l1WeiPerGas?: string | bigint;
  zkWeiPerGas?: string | bigint;
  l1BaseFeeWei?: string | bigint | null;
  gasSource?: "live" | "fallback";
} = {}): EngineSelfFund {
  return engineSelfFundPerDay({
    netWei: input.netWei ?? FALLBACK_VACUUM_STATUS.profit.netWei,
    intervalMs: input.intervalMs ?? FALLBACK_VACUUM_STATUS.intervalMs,
    dryRunCycles: input.dryRunCycles ?? FALLBACK_VACUUM_STATUS.cycle,
    l1WeiPerGas: input.l1WeiPerGas,
    zkWeiPerGas: input.zkWeiPerGas,
    l1BaseFeeWei: input.l1BaseFeeWei,
    gasSource: input.gasSource,
  });
}

export function cosmosCopy() {
  const fly = flywheelCopy();
  return {
    title: MIND_OF_THE_COSMOS,
    tagline: "24/7 leftover extraction, gas-tanked, compounded into liquidity.",
    body: `${MIND_OF_THE_COSMOS} is the live helm: inventory uncharted own-key dust, keep ${GAS_TANK_BPS / 100}% as an L1 gas tank so the engine never dies, wrap the rest to WETH, and dock it at the ${LIQUIDITY_PAIR.venue} berth. It does not mint ${CANONICAL_BOOTY_ETH} ETH. Last dry-run is a one-shot stock (~$17.81), not a daily wage. ${fly.tagline}`,
    vault: TREASURE_VAULT,
  };
}
