/**
 * Steady small daily income — honest multi-token mining assessment + orchestration.
 *
 * On a typical 4-core cloud VM, only Monero (RandomX) yields real fiat micro-income
 * (~$0.03–0.05/day). EXCAL Tetra-PoW yields lab ledger blocks (not L1 spendable).
 * BTC/mainnet SHA256d CPU ≈ $0. This module ranks options and projects payout timelines.
 */

import { cpus } from "node:os";
import { assessMiningProfitGate, breakEvenMoneroHashrateForUsd, loadMiningProfitGateConfig, type MiningProfitGateConfig } from "./miningProfitGate";
import { estimateDailyXmr } from "./quantumMoneroBoost";
import { detectOptimalThreadBudget } from "./miningScale";
import { scanMerkabaCompatibleCoins } from "./merkabaCompatibleCoins";
import { TETRA_BLOCK_REWARD, TETRA_DIFFICULTY_BITS } from "../tetraPow";

export const STEADY_INCOME_HONESTY =
  "Steady small income on CPU = Monero pool mining (~cents/day on a 4-core VM). " +
  "EXCAL Tetra-PoW mines lab blocks (50 EXCAL/block) — ledger only until CREATE2 live. " +
  "BTC/mainnet CPU ≈ $0. First XMR pool payout often takes weeks at low hashrate (min ~0.003 XMR). " +
  "For dollars/day you need ASICs, GPU farm, or many more CPU cores.";

/** Typical MoneroOcean / SupportXMR minimum payout (XMR). */
export const TYPICAL_XMR_POOL_MIN_PAYOUT = 0.003;

export type SteadyIncomeToken = {
  id: string;
  label: string;
  type: "fiat" | "lab" | "learning";
  algorithm: string;
  estimatedDailyUsd: number;
  estimatedDailyNative: string;
  steady: boolean;
  payoutNote: string;
  npmStart: string | null;
  rank: number;
};

export type SteadyIncomePlan = {
  kind: "steady-income-mining";
  version: "1.0.0";
  updatedAt: string;
  honesty: typeof STEADY_INCOME_HONESTY;
  config: {
    minDailyUsd: number;
    targetDailyUsd: number;
    walletConfigured: boolean;
  };
  bestRealMoney: SteadyIncomeToken | null;
  bestLab: SteadyIncomeToken | null;
  ranked: SteadyIncomeToken[];
  projections: {
    dailyUsd: number;
    weeklyUsd: number;
    monthlyUsd: number;
    daysToFirstXmrPayout: number | null;
    hashrateHps: number;
    xmrUsdPrice: number;
  };
  actions: {
    startMonero: boolean;
    startTetraPow: boolean;
    reason: string;
  };
};

export function defaultSteadyIncomeThresholdUsd(): number {
  return Number(process.env.STEADY_INCOME_MIN_DAILY_USD ?? process.env.MINING_MIN_DAILY_USD ?? "0.03");
}

/** EXCAL blocks/day if tetra:mine runs 24/7 (~8k TetraHash/s, bits=12 target). */
export function estimateExcalBlocksPerDay(hashesPerSec = 8_000): number {
  const avgHashesPerBlock = 2 ** TETRA_DIFFICULTY_BITS;
  return (hashesPerSec * 86400) / avgHashesPerBlock;
}

export async function buildSteadyIncomePlan(input?: {
  moneroHashrateHps?: number;
  minDailyUsd?: number;
  targetDailyUsd?: number;
  walletConfigured?: boolean;
}): Promise<SteadyIncomePlan> {
  const minDailyUsd = input?.minDailyUsd ?? defaultSteadyIncomeThresholdUsd();
  const targetDailyUsd = input?.targetDailyUsd ?? Number(process.env.STEADY_INCOME_TARGET_DAILY_USD ?? "1.00");
  const hashrateHps =
    input?.moneroHashrateHps ??
    Number(process.env.MINING_MEASURED_HASHRATE_HPS || process.env.STEADY_INCOME_HASHRATE_HPS || "1400");
  const walletConfigured = input?.walletConfigured ?? !!process.env.MONERO_WALLET;

  const gateConfig: MiningProfitGateConfig = {
    ...loadMiningProfitGateConfig(),
    minDailyUsd,
    force: false,
    measuredHashrateHps: hashrateHps,
  };

  const gate = await assessMiningProfitGate({ config: gateConfig, moneroHashrateHps: hashrateHps });
  const xmrPrice = gate.network.monero.xmrUsdPrice;
  const moneroCoin = gate.ranked.find((c) => c.coinId === "monero-randomx");
  const dailyXmr = moneroCoin?.estimatedDailyXmr ?? estimateDailyXmr({
    hashrateHps,
    networkHashRate: gate.network.monero.hashRate,
  });
  const dailyUsd =
    Number.isFinite(moneroCoin?.estimatedDailyUsd) && moneroCoin!.estimatedDailyUsd > 0
      ? moneroCoin!.estimatedDailyUsd
      : dailyXmr * xmrPrice;

  const excalBlocksDay = estimateExcalBlocksPerDay(50_000);
  const excalDaily = excalBlocksDay * TETRA_BLOCK_REWARD;

  const coinScan = scanMerkabaCompatibleCoins();
  const bestSha256d = coinScan.ranked.find((c) => c.merkabaCompatible && c.recommendedForCpu);

  const tokens: Omit<SteadyIncomeToken, "rank">[] = [
    {
      id: "monero-randomx",
      label: "Monero (XMR)",
      type: "fiat",
      algorithm: "RandomX rx/0",
      estimatedDailyUsd: dailyUsd,
      estimatedDailyNative: `${dailyXmr.toFixed(8)} XMR/day`,
      steady: dailyUsd >= minDailyUsd,
      payoutNote:
        dailyXmr > 0
          ? `Pool min ~${TYPICAL_XMR_POOL_MIN_PAYOUT} XMR · first payout ~${Math.ceil(TYPICAL_XMR_POOL_MIN_PAYOUT / dailyXmr)} days at current rate`
          : "Set MONERO_WALLET + run daemon",
      npmStart: "npm run mine:merkaba-monero:daemon",
    },
    {
      id: "excal-tetra-pow",
      label: "EXCAL Tetra-PoW",
      type: "lab",
      algorithm: "TetraHash (4-lane XOR)",
      estimatedDailyUsd: 0,
      estimatedDailyNative: `~${excalDaily.toFixed(0)} EXCAL/day (${excalBlocksDay.toFixed(1)} blocks)`,
      steady: true,
      payoutNote: "Ledger blocks in public/treasure/tetra-pow.json — not L1 spendable until CREATE2",
      npmStart: "npm run tetra:mine",
    },
    {
      id: "bitcoin-mainnet",
      label: "Bitcoin mainnet",
      type: "fiat",
      algorithm: "SHA256d",
      estimatedDailyUsd: gate.ranked.find((c) => c.coinId === "bitcoin-mainnet")?.estimatedDailyUsd ?? 0,
      estimatedDailyNative: "~0 BTC/day on CPU",
      steady: false,
      payoutNote: "ASIC-dominated — not viable for steady CPU income",
      npmStart: "npm run mine:merkaba-btc:daemon",
    },
    {
      id: "bitcoin-signet",
      label: bestSha256d?.label ?? "Bitcoin signet",
      type: "learning",
      algorithm: "SHA256d",
      estimatedDailyUsd: 0,
      estimatedDailyNative: "0 (test coins)",
      steady: false,
      payoutNote: "Learning only — Merkaba hash valid, no fiat value",
      npmStart: "BTC_NETWORK=signet npm run mine:merkaba-btc:daemon",
    },
  ];

  const ranked = tokens
    .sort((a, b) => {
      if (a.type === "fiat" && b.type !== "fiat") return -1;
      if (b.type === "fiat" && a.type !== "fiat") return 1;
      return b.estimatedDailyUsd - a.estimatedDailyUsd;
    })
    .map((t, i) => ({ ...t, rank: i + 1 }));

  const bestRealMoney = ranked.find((t) => t.type === "fiat" && t.steady) ?? ranked.find((t) => t.type === "fiat") ?? null;
  const bestLab = ranked.find((t) => t.type === "lab") ?? null;

  const daysToPayout =
    dailyXmr > 0 ? Math.ceil(TYPICAL_XMR_POOL_MIN_PAYOUT / dailyXmr) : null;

  const startMonero = walletConfigured && (bestRealMoney?.steady ?? dailyUsd >= minDailyUsd);
  const startTetraPow = process.env.STEADY_INCOME_INCLUDE_EXCAL !== "0";

  let reason: string;
  if (!walletConfigured) {
    reason = "Set MONERO_WALLET in .env.mining for real XMR income.";
  } else if (startMonero) {
    reason = `Start Monero 24/7 — est. $${dailyUsd.toFixed(4)}/day (~$${(dailyUsd * 30).toFixed(2)}/mo). First pool payout ~${daysToPayout} days.`;
  } else {
    reason = `Below $${minDailyUsd}/day threshold — only EXCAL lab mining recommended on this VM.`;
  }

  return {
    kind: "steady-income-mining",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    honesty: STEADY_INCOME_HONESTY,
    config: {
      minDailyUsd,
      targetDailyUsd,
      walletConfigured,
    },
    bestRealMoney,
    bestLab,
    ranked,
    projections: {
      dailyUsd,
      weeklyUsd: dailyUsd * 7,
      monthlyUsd: dailyUsd * 30,
      daysToFirstXmrPayout: daysToPayout,
      hashrateHps,
      xmrUsdPrice: xmrPrice,
    },
    actions: {
      startMonero,
      startTetraPow,
      reason,
    },
  };
}

export function steadyIncomeTraceLines(plan: SteadyIncomePlan): string[] {
  const be = breakEvenMoneroHashrateForUsd({
    targetDailyUsd: plan.config.targetDailyUsd,
    networkHashRate: 6e9,
    xmrUsdPrice: plan.projections.xmrUsdPrice,
  });
  return [
    "STEADY INCOME MINING — honest small daily income plan",
    plan.honesty,
    "",
    `threshold · $${plan.config.minDailyUsd.toFixed(2)}/day · target · $${plan.config.targetDailyUsd.toFixed(2)}/day`,
    `wallet · ${plan.config.walletConfigured ? "configured" : "MISSING — set MONERO_WALLET"}`,
    plan.actions.reason,
    "",
    "── ranked tokens ──",
    ...plan.ranked.map(
      (t) =>
        `#${t.rank} ${t.label} [${t.type}] · $${t.estimatedDailyUsd.toFixed(4)}/day · ${t.estimatedDailyNative} · steady=${t.steady}`,
    ),
    "",
    "── projections (Monero) ──",
    `hashrate · ${(plan.projections.hashrateHps / 1000).toFixed(2)} kH/s`,
    `daily · $${plan.projections.dailyUsd.toFixed(4)} · weekly · $${plan.projections.weeklyUsd.toFixed(2)} · monthly · $${plan.projections.monthlyUsd.toFixed(2)}`,
    plan.projections.daysToFirstXmrPayout != null
      ? `first XMR payout · ~${plan.projections.daysToFirstXmrPayout} days (pool min ${TYPICAL_XMR_POOL_MIN_PAYOUT} XMR)`
      : "first XMR payout · unknown",
    "",
    `break-even for $${plan.config.targetDailyUsd}/day · ~${(be / 1000).toFixed(0)} kH/s RandomX (${cpus().length} cores now: ${detectOptimalThreadBudget()} threads)`,
    "",
    "── start ──",
    plan.actions.startMonero ? "  npm run mine:steady-income  (Monero + optional EXCAL)" : "  npm run tetra:mine  (lab EXCAL only on this VM)",
  ];
}
