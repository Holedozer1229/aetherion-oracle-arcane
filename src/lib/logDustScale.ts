/**
 * Logarithmic micro-dust extraction scale — honest math only.
 *
 * Log scaling redistributes extraction across multi-pass vacuum/compound cycles.
 * It does NOT mint dust, multiply one-shot stock, or unlock 137 ETH proof-ledger.
 *
 * ## Constants
 *   b  = LOG_DUST_BASE           (default 2 — log base)
 *   f  = LOG_DUST_FLOOR_WEI      (reference floor, default 1e12 wei = 0.000001 ETH)
 *   ε  = LOG_DUST_MARGINAL_THRESHOLD (stop when marginal ln-gain < 0.001)
 *   N_max = LOG_DUST_MAX_PASSES   (hard cap 32 passes)
 *
 * ## Per-pass yield from remaining dust R (wei), pass k ≥ 1, gas g (wei):
 *
 *   y_k = max(0, floor(R × ln(1 + R/f) / (ln(b) × k × (1 + ln(1 + R/f)/ln(b))) − g)
 *   R_{k+1} = max(0, R − y_k − g)
 *
 * ## Marginal log gain (stop criterion):
 *
 *   Δ_k = ln(1 + y_k/f) − ln(1 + y_{k−1}/f)   (y_0 = 0)
 *   Stop when y_k = 0 OR Δ_k < ε.
 *
 * ## Path priority score (ranking):
 *
 *   S = ln(1 + netEth / f_eth) × (recoverableToday ? 1000 : 1)
 *
 * ## Honest cap:
 *
 *   T = min(Σ y_k, R_0) — total extracted never exceeds initial stock.
 */

import { CANONICAL_BOOTY_ETH } from "./pirateTreasureFunding";
import { weiToEth } from "./engineSelfFund";

/** Log base b — yield scales as ln(1 + R/f) / ln(b). */
export const LOG_DUST_BASE = 2;

/** Reference dust floor f (wei) — stabilizes ln(1 + R/f) for micro amounts. */
export const LOG_DUST_FLOOR_WEI = 1_000_000_000_000n; // 0.000001 ETH

/** Marginal ln-gain threshold ε — stop multi-pass when Δ_k < this. */
export const LOG_DUST_MARGINAL_THRESHOLD = 0.001;

/** Maximum extraction passes before hard stop. */
export const LOG_DUST_MAX_PASSES = 32;

export const LOG_DUST_FORMULA_DOC =
  "y_k = max(0, floor(R × ln(1+R/f)/ln(b) / (k×(1+ln(1+R/f)/ln(b))) − g); stop when ln(1+y_k/f)−ln(1+y_{k−1}/f) < ε";

export type LogDustPass = {
  pass: number;
  remainingBeforeWei: string;
  remainingBeforeEth: number;
  yieldWei: string;
  yieldEth: number;
  gasWei: string;
  gasEth: number;
  remainingAfterWei: string;
  remainingAfterEth: number;
  marginalLogGain: number;
  cumulativeYieldWei: string;
  cumulativeYieldEth: number;
};

export type LogDustExtractionPlan = {
  initialDustWei: string;
  initialDustEth: number;
  gasPerPassWei: string;
  gasPerPassEth: number;
  base: number;
  floorWei: string;
  floorEth: number;
  marginalThreshold: number;
  maxPasses: number;
  passes: LogDustPass[];
  totalYieldWei: string;
  totalYieldEth: number;
  totalGasWei: string;
  totalGasEth: number;
  netYieldWei: string;
  netYieldEth: number;
  stoppedBecause: "marginal_below_threshold" | "dust_exhausted" | "max_passes" | "no_dust";
  honesty: {
    doesNotMint137Eth: true;
    cappedAtInitialStock: true;
    proofLedgerExcludedEth: number;
    note: string;
  };
};

export type LogDustPathScore = {
  pathId: string;
  netEth: number;
  logScore: number;
  linearUsdRank: number;
  logScaledRank: number;
};

export type LogDustRecoveryCurve = {
  formula: typeof LOG_DUST_FORMULA_DOC;
  base: number;
  floorWei: string;
  marginalThreshold: number;
  pathScores: LogDustPathScore[];
  aggregateInitialWei: string;
  aggregateInitialEth: number;
  projectedTotalWei: string;
  projectedTotalEth: number;
  projectedTotalUsd: number;
  multiPassPlan: LogDustExtractionPlan;
  honesty: {
    doesNotUnlock137Eth: true;
    oneShotStockCap: true;
    note: string;
  };
};

export type LogScaleSection = {
  version: "1.0.0";
  formula: typeof LOG_DUST_FORMULA_DOC;
  constants: {
    base: number;
    floorWei: string;
    floorEth: number;
    marginalThreshold: number;
    maxPasses: number;
  };
  recoveryCurve: LogDustRecoveryCurve;
};

function floorEthToWei(eth: number): bigint {
  if (!Number.isFinite(eth) || eth <= 0) return 0n;
  return BigInt(Math.floor(eth * 1e18));
}

/** ln(1 + x) using natural log — explicit for documentation. */
export function log1pRatio(valueWei: bigint, floorWei = LOG_DUST_FLOOR_WEI): number {
  if (valueWei <= 0n || floorWei <= 0n) return 0;
  const v = Number(valueWei) / 1e18;
  const f = Number(floorWei) / 1e18;
  return Math.log1p(v / f);
}

/** Path priority score S = ln(1 + netEth / f_eth). */
export function logExpectedValueScore(
  netEth: number,
  floorEth = Number(LOG_DUST_FLOOR_WEI) / 1e18,
): number {
  if (!Number.isFinite(netEth) || netEth <= 0) return 0;
  return Math.log1p(netEth / floorEth);
}

/** Single-pass yield: floor(R × ln(1 + R/f) / (ln(b) × k × (1 + ln(1 + R/f)/ln(b)))). */
export function logPassYieldWei(
  remainingWei: bigint,
  passIndex: number,
  base = LOG_DUST_BASE,
  floorWei = LOG_DUST_FLOOR_WEI,
): bigint {
  if (remainingWei <= 0n || passIndex < 1 || base <= 1) return 0n;
  const rEth = Number(remainingWei) / 1e18;
  const fEth = Number(floorWei) / 1e18;
  const logFactor = Math.log1p(rEth / fEth) / Math.log(base);
  const rawEth = (rEth * logFactor) / (passIndex * (1 + logFactor));
  const cappedEth = Math.min(rEth, Math.max(0, rawEth));
  return floorEthToWei(cappedEth);
}

/** Marginal log gain Δ_k = ln(1 + y_k/f) − ln(1 + y_{k−1}/f). */
export function marginalLogGain(
  yieldWei: bigint,
  prevYieldWei: bigint,
  floorWei = LOG_DUST_FLOOR_WEI,
): number {
  return log1pRatio(yieldWei, floorWei) - log1pRatio(prevYieldWei, floorWei);
}

/** Build multi-pass extraction plan until marginal log gain falls below ε. */
export function buildLogExtractionPlan(input: {
  initialDustWei: bigint;
  gasPerPassWei?: bigint;
  base?: number;
  floorWei?: bigint;
  marginalThreshold?: number;
  maxPasses?: number;
}): LogDustExtractionPlan {
  const base = input.base ?? LOG_DUST_BASE;
  const floorWei = input.floorWei ?? LOG_DUST_FLOOR_WEI;
  const floorEth = Number(floorWei) / 1e18;
  const marginalThreshold = input.marginalThreshold ?? LOG_DUST_MARGINAL_THRESHOLD;
  const maxPasses = input.maxPasses ?? LOG_DUST_MAX_PASSES;
  const gasPerPassWei = input.gasPerPassWei ?? 0n;
  const gasEth = weiToEth(gasPerPassWei);

  const initialDustWei = input.initialDustWei > 0n ? input.initialDustWei : 0n;
  const initialDustEth = weiToEth(initialDustWei);

  if (initialDustWei === 0n) {
    return {
      initialDustWei: "0",
      initialDustEth: 0,
      gasPerPassWei: gasPerPassWei.toString(),
      gasPerPassEth: gasEth,
      base,
      floorWei: floorWei.toString(),
      floorEth,
      marginalThreshold,
      maxPasses,
      passes: [],
      totalYieldWei: "0",
      totalYieldEth: 0,
      totalGasWei: "0",
      totalGasEth: 0,
      netYieldWei: "0",
      netYieldEth: 0,
      stoppedBecause: "no_dust",
      honesty: {
        doesNotMint137Eth: true,
        cappedAtInitialStock: true,
        proofLedgerExcludedEth: CANONICAL_BOOTY_ETH,
        note: "No dust stock — log scaling cannot create value from proof-ledger.",
      },
    };
  }

  const passes: LogDustPass[] = [];
  let remaining = initialDustWei;
  let cumulative = 0n;
  let prevYield = 0n;
  let stoppedBecause: LogDustExtractionPlan["stoppedBecause"] = "max_passes";

  for (let k = 1; k <= maxPasses && remaining > 0n; k++) {
    const grossYield = logPassYieldWei(remaining, k, base, floorWei);
    const netYield = grossYield > gasPerPassWei ? grossYield - gasPerPassWei : 0n;
    const delta = marginalLogGain(netYield, prevYield, floorWei);

    if (netYield === 0n) {
      stoppedBecause = "dust_exhausted";
      break;
    }

    cumulative += netYield;
    const after = remaining > netYield + gasPerPassWei ? remaining - netYield - gasPerPassWei : 0n;

    passes.push({
      pass: k,
      remainingBeforeWei: remaining.toString(),
      remainingBeforeEth: weiToEth(remaining),
      yieldWei: netYield.toString(),
      yieldEth: weiToEth(netYield),
      gasWei: gasPerPassWei.toString(),
      gasEth,
      remainingAfterWei: after.toString(),
      remainingAfterEth: weiToEth(after),
      marginalLogGain: Number(delta.toFixed(6)),
      cumulativeYieldWei: cumulative.toString(),
      cumulativeYieldEth: weiToEth(cumulative),
    });

    prevYield = netYield;
    remaining = after;

    if (delta < marginalThreshold) {
      stoppedBecause = "marginal_below_threshold";
      break;
    }
  }

  const totalGasWei = gasPerPassWei * BigInt(passes.length);
  const totalYieldWei = cumulative;
  const netYieldWei = totalYieldWei; // gas already deducted per pass
  const cappedTotal = totalYieldWei > initialDustWei ? initialDustWei : totalYieldWei;

  return {
    initialDustWei: initialDustWei.toString(),
    initialDustEth,
    gasPerPassWei: gasPerPassWei.toString(),
    gasPerPassEth: gasEth,
    base,
    floorWei: floorWei.toString(),
    floorEth,
    marginalThreshold,
    maxPasses,
    passes,
    totalYieldWei: cappedTotal.toString(),
    totalYieldEth: weiToEth(cappedTotal),
    totalGasWei: totalGasWei.toString(),
    totalGasEth: weiToEth(totalGasWei),
    netYieldWei: weiToEth(cappedTotal) >= 0 ? cappedTotal.toString() : "0",
    netYieldEth: weiToEth(cappedTotal),
    stoppedBecause,
    honesty: {
      doesNotMint137Eth: true,
      cappedAtInitialStock: true,
      proofLedgerExcludedEth: CANONICAL_BOOTY_ETH,
      note: `Log-scaled total ${weiToEth(cappedTotal).toFixed(6)} ETH ≤ initial stock ${initialDustEth.toFixed(6)} ETH. Does not unlock ${CANONICAL_BOOTY_ETH} ETH proof-ledger.`,
    },
  };
}

/** Rank micro-dust paths by log(expected_value) and build aggregate recovery curve. */
export function buildLogRecoveryCurve(input: {
  paths: Array<{ id: string; netEth: number; recoverableToday?: boolean; category?: string }>;
  aggregateDustWei: bigint;
  gasPerPassWei?: bigint;
  ethUsd?: number;
  base?: number;
}): LogDustRecoveryCurve {
  const ethUsd = input.ethUsd ?? 2500;
  const floorEth = Number(LOG_DUST_FLOOR_WEI) / 1e18;

  const microPaths = input.paths.filter(
    (p) =>
      p.netEth > 0 &&
      p.id !== "proof-ledger-137" &&
      (p.category === "l1_eth" || p.category === "l2_eth" || !p.category),
  );

  const scored = microPaths
    .map((p) => ({
      pathId: p.id,
      netEth: p.netEth,
      logScore: logExpectedValueScore(p.netEth, floorEth) * (p.recoverableToday ? 1000 : 1),
      linearUsdRank: 0,
      logScaledRank: 0,
    }))
    .sort((a, b) => b.logScore - a.logScore);

  scored.forEach((s, i) => {
    s.logScaledRank = i + 1;
  });

  const byLinear = [...scored].sort((a, b) => b.netEth - a.netEth);
  byLinear.forEach((s, i) => {
    const orig = scored.find((x) => x.pathId === s.pathId);
    if (orig) orig.linearUsdRank = i + 1;
  });

  const multiPassPlan = buildLogExtractionPlan({
    initialDustWei: input.aggregateDustWei,
    gasPerPassWei: input.gasPerPassWei ?? 0n,
    base: input.base,
  });

  const projectedTotalEth = multiPassPlan.totalYieldEth;
  const aggregateInitialEth = weiToEth(input.aggregateDustWei);

  return {
    formula: LOG_DUST_FORMULA_DOC,
    base: input.base ?? LOG_DUST_BASE,
    floorWei: LOG_DUST_FLOOR_WEI.toString(),
    marginalThreshold: LOG_DUST_MARGINAL_THRESHOLD,
    pathScores: scored,
    aggregateInitialWei: input.aggregateDustWei.toString(),
    aggregateInitialEth,
    projectedTotalWei: multiPassPlan.totalYieldWei,
    projectedTotalEth,
    projectedTotalUsd: Math.round(projectedTotalEth * ethUsd * 100) / 100,
    multiPassPlan,
    honesty: {
      doesNotUnlock137Eth: true,
      oneShotStockCap: true,
      note: `Log-scaled projection ~${projectedTotalEth.toFixed(6)} ETH (~$${(projectedTotalEth * ethUsd).toFixed(2)}) from ~${aggregateInitialEth.toFixed(6)} ETH micro-dust stock. 137 ETH proof-ledger excluded.`,
    },
  };
}

/** Build logScale section for windfall/deploy artifacts. */
export function buildLogScaleSection(input: {
  paths: Array<{ id: string; netEth: number; recoverableToday?: boolean; category?: string }>;
  aggregateDustWei: bigint;
  gasPerPassWei?: bigint;
  ethUsd?: number;
}): LogScaleSection {
  const recoveryCurve = buildLogRecoveryCurve(input);
  return {
    version: "1.0.0",
    formula: LOG_DUST_FORMULA_DOC,
    constants: {
      base: LOG_DUST_BASE,
      floorWei: LOG_DUST_FLOOR_WEI.toString(),
      floorEth: Number(LOG_DUST_FLOOR_WEI) / 1e18,
      marginalThreshold: LOG_DUST_MARGINAL_THRESHOLD,
      maxPasses: LOG_DUST_MAX_PASSES,
    },
    recoveryCurve,
  };
}
