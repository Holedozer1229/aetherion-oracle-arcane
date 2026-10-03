/**
 * CPU profit maximizer — honest assessment of XMR / BTC / ETH / STX and max stack.
 *
 * Cannot make CPU "extremely profitable" on mainnet BTC/ETH/STX by software alone.
 * ETH = PoS (no hash mining). STX = Proof of Transfer (BTC bids, not CPU hash).
 * BTC = ASIC farms. Monero RandomX = only honest CPU fiat micro-path.
 */

import { cpus } from "node:os";
import { fetchXmrUsdPrice, fetchBtcUsdPrice, formatHashrate } from "./miningProfitGate";
import { estimateDailyXmr } from "./quantumMoneroBoost";
import { estimateProfitability, rankPoolsByProfitability } from "./miningProfitability";
import { detectOptimalThreadBudget } from "./miningScale";
import { breakEvenMoneroHashrateForUsd } from "./miningProfitGate";

export const CPU_PROFIT_MAX_HONESTY =
  "Software orchestration cannot multiply hashrate. Monero RandomX is the only CPU-minable " +
  "coin in {XMR,BTC,ETH,STX} on mainnet with real fiat. ETH is PoS; STX is Proof-of-Transfer " +
  "(BTC bids + signer stack, not xmrig-style CPU hash). BTC needs ASICs (~600 EH/s network). " +
  "Extreme daily profit requires hardware scale, not Merkaba/Grover/phase-shift alone.";

export type CpuMineableAsset = "XMR" | "BTC" | "ETH" | "STX";

export type AssetProfitVerdict = {
  asset: CpuMineableAsset;
  label: string;
  mineableOnCpu: boolean;
  mechanism: string;
  estimatedDailyUsd: number;
  estimatedDailyNative: string;
  extremelyProfitable: boolean;
  blocker: string | null;
  npmAction: string | null;
  rank: number;
};

export type HardwareScaleTarget = {
  targetDailyUsd: number;
  moneroHashrateKHps: number;
  moneroHashrateHuman: string;
  btcAsicThs: number;
  note: string;
};

export type CpuProfitMaxReport = {
  kind: "cpu-profit-max";
  version: "1.0.0";
  updatedAt: string;
  honesty: typeof CPU_PROFIT_MAX_HONESTY;
  vm: { cores: number; threads: number; measuredXmrHps: number };
  prices: { xmrUsd: number; btcUsd: number };
  extremeProfitTargetUsd: number;
  ranked: AssetProfitVerdict[];
  bestCpuAsset: AssetProfitVerdict | null;
  maxMoneroDailyUsd: number;
  gapToExtremeUsd: number;
  hardwareToReachTarget: HardwareScaleTarget;
  optimizationStack: string[];
  recommendation: string;
  actions: {
    startMoneroMaxStack: boolean;
    startBtc: boolean;
    startEth: boolean;
    startStx: boolean;
    reason: string;
  };
};

const BTC_NETWORK_HPS = 600e18;
const BTC_BLOCK_REWARD = 3.125;
const BTC_BLOCK_TIME_SEC = 600;

function btcDailyUsd(hashrateHps: number, btcUsd: number): number {
  const share = hashrateHps / BTC_NETWORK_HPS;
  const blocksPerDay = 86400 / BTC_BLOCK_TIME_SEC;
  const btcPerDay = share * blocksPerDay * BTC_BLOCK_REWARD;
  return btcPerDay * btcUsd;
}

function defaultExtremeTargetUsd(): number {
  return Number(process.env.EXTREME_PROFIT_TARGET_USD ?? "10");
}

export async function buildCpuProfitMaxReport(input?: {
  measuredXmrHps?: number;
  extremeTargetUsd?: number;
  walletConfigured?: boolean;
}): Promise<CpuProfitMaxReport> {
  const threads = detectOptimalThreadBudget();
  const cores = cpus().length;
  const xmrHps =
    input?.measuredXmrHps ??
    Number(process.env.MINING_MEASURED_HASHRATE_HPS ?? process.env.STEADY_INCOME_HASHRATE_HPS ?? "1400");
  const extremeTargetUsd = input?.extremeTargetUsd ?? defaultExtremeTargetUsd();

  const [xmrUsd, btcUsd] = await Promise.all([fetchXmrUsdPrice(), fetchBtcUsdPrice()]);
  const moneroNet = 6.3e9;
  const primaryPool = rankPoolsByProfitability({ networkHashRate: moneroNet })[0]!;
  const xmrEst = estimateProfitability({
    hashrateHps: xmrHps,
    networkHashRate: moneroNet,
    poolFeePct: primaryPool.feePct,
    poolId: primaryPool.id,
  });
  const maxMoneroDailyUsd = xmrEst.netDailyXmr * xmrUsd;
  const btcCpuDailyUsd = btcDailyUsd(500_000, btcUsd);

  const assets: Omit<AssetProfitVerdict, "rank">[] = [
    {
      asset: "XMR",
      label: "Monero (RandomX)",
      mineableOnCpu: true,
      mechanism: "RandomX rx/0 via xmrig — CPU-friendly",
      estimatedDailyUsd: maxMoneroDailyUsd,
      estimatedDailyNative: `${xmrEst.netDailyXmr.toFixed(8)} XMR/day`,
      extremelyProfitable: maxMoneroDailyUsd >= extremeTargetUsd,
      blocker: maxMoneroDailyUsd >= extremeTargetUsd ? null : `Need ~${Math.ceil(breakEvenMoneroHashrateForUsd({ targetDailyUsd: extremeTargetUsd, networkHashRate: moneroNet, xmrUsdPrice: xmrUsd }) / 1000)} kH/s RandomX`,
      npmAction: "npm run mine:merkaba-monero:daemon",
    },
    {
      asset: "BTC",
      label: "Bitcoin (SHA256d)",
      mineableOnCpu: false,
      mechanism: "Dual SHA-256 — ASIC dominated (~600 EH/s)",
      estimatedDailyUsd: btcCpuDailyUsd,
      estimatedDailyNative: `${(btcCpuDailyUsd / btcUsd).toExponential(3)} BTC/day @500kH/s`,
      extremelyProfitable: false,
      blocker: "CPU ~500 kH/s ≈ $0/day — need ASIC farm (PH/s+)",
      npmAction: "npm run mine:merkaba-btc:daemon",
    },
    {
      asset: "ETH",
      label: "Ethereum",
      mineableOnCpu: false,
      mechanism: "Proof of Stake since The Merge (Sept 2022) — no hash mining",
      estimatedDailyUsd: 0,
      estimatedDailyNative: "0 ETH from CPU hash — stake validators instead",
      extremelyProfitable: false,
      blocker: "ETH PoW ended — CPU mining not consensus-valid",
      npmAction: null,
    },
    {
      asset: "STX",
      label: "Stacks (STX)",
      mineableOnCpu: false,
      mechanism: "Proof of Transfer (PoX) — miners bid BTC, run Stacks signer/node",
      estimatedDailyUsd: 0,
      estimatedDailyNative: "STX rewards require BTC bids + signer — not RandomX/SHA256d CPU hash",
      extremelyProfitable: false,
      blocker: "Not xmrig-style mining — needs BTC capital + Stacks infrastructure",
      npmAction: null,
    },
  ];

  const ranked = assets
    .sort((a, b) => {
      if (a.mineableOnCpu !== b.mineableOnCpu) return a.mineableOnCpu ? -1 : 1;
      return b.estimatedDailyUsd - a.estimatedDailyUsd;
    })
    .map((a, i) => ({ ...a, rank: i + 1 }));

  const bestCpuAsset = ranked.find((a) => a.mineableOnCpu) ?? null;
  const gapToExtreme = Math.max(0, extremeTargetUsd - maxMoneroDailyUsd);

  const targetKhps = breakEvenMoneroHashrateForUsd({
    targetDailyUsd: extremeTargetUsd,
    networkHashRate: moneroNet,
    xmrUsdPrice: xmrUsd,
  });
  const btcThForTarget = (() => {
    const btcPerDayNeeded = extremeTargetUsd / btcUsd;
    const blocksPerDay = 86400 / BTC_BLOCK_TIME_SEC;
    const networkShare = btcPerDayNeeded / (blocksPerDay * BTC_BLOCK_REWARD);
    return (networkShare * BTC_NETWORK_HPS) / 1e12;
  })();

  const hardwareToReachTarget: HardwareScaleTarget = {
    targetDailyUsd: extremeTargetUsd,
    moneroHashrateKHps: Math.ceil(targetKhps / 1000),
    moneroHashrateHuman: formatHashrate(targetKhps) ?? `${targetKhps} H/s`,
    btcAsicThs: Math.ceil(btcThForTarget),
    note:
      `For $${extremeTargetUsd}/day: ~${Math.ceil(targetKhps / 1000)} kH/s RandomX (Monero) OR ~${Math.ceil(btcThForTarget)} TH/s ASIC (BTC). This VM: ~${(xmrHps / 1000).toFixed(2)} kH/s.`,
  };

  const optimizationStack = [
    "MoneroOcean 0% fee pool + failover (miningProfitability)",
    "Grover lane prioritization (quantumMoneroBoost)",
    "Extradimensional fold-ledger projection (extraDimensionalMine)",
    "Phase-shift nonce orbit Δt→stride (phaseShiftNonceRelation)",
    "Max CPU threads + affinity (miningScale)",
    "24/7 daemon auto-restart (merkaba-monero-daemon)",
  ];

  const walletOk = input?.walletConfigured ?? !!process.env.MONERO_WALLET;
  const startMonero = walletOk && bestCpuAsset?.asset === "XMR";

  let recommendation: string;
  if (bestCpuAsset?.extremelyProfitable) {
    recommendation = `Monero meets $${extremeTargetUsd}/day target — run max stack 24/7.`;
  } else if (bestCpuAsset) {
    recommendation =
      `Best CPU path: Monero ~$${maxMoneroDailyUsd.toFixed(4)}/day on this VM. ` +
      `Gap to $${extremeTargetUsd}/day: $${gapToExtreme.toFixed(2)} — need ${hardwareToReachTarget.moneroHashrateHuman} RandomX or ASIC scale. ` +
      `ETH/STX not CPU-hash mineable.`;
  } else {
    recommendation = "No CPU-hash mineable asset in target set.";
  }

  return {
    kind: "cpu-profit-max",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    honesty: CPU_PROFIT_MAX_HONESTY,
    vm: { cores, threads, measuredXmrHps: xmrHps },
    prices: { xmrUsd, btcUsd },
    extremeProfitTargetUsd: extremeTargetUsd,
    ranked,
    bestCpuAsset,
    maxMoneroDailyUsd,
    gapToExtremeUsd: gapToExtreme,
    hardwareToReachTarget,
    optimizationStack,
    recommendation,
    actions: {
      startMoneroMaxStack: startMonero,
      startBtc: false,
      startEth: false,
      startStx: false,
      reason: startMonero
        ? "Monero is only CPU fiat path — starting max optimization stack."
        : walletOk
          ? "Wallet set but Monero not selected."
          : "Set MONERO_WALLET to start Monero max stack.",
    },
  };
}

export function cpuProfitMaxTraceLines(report: CpuProfitMaxReport): string[] {
  return [
    "CPU PROFIT MAX — XMR / BTC / ETH / STX honest assessment",
    report.honesty,
    "",
    report.recommendation,
    "",
    `target · $${report.extremeProfitTargetUsd}/day · gap · $${report.gapToExtremeUsd.toFixed(2)}`,
    `VM · ${report.vm.cores} cores · ${(report.vm.measuredXmrHps / 1000).toFixed(2)} kH/s XMR est`,
    "",
    "── assets ──",
    ...report.ranked.map(
      (a) =>
        `#${a.rank} ${a.label} · $${a.estimatedDailyUsd.toFixed(4)}/day · ` +
        `cpu=${a.mineableOnCpu} · extreme=${a.extremelyProfitable}` +
        (a.blocker ? ` · ${a.blocker}` : ""),
    ),
    "",
    "── hardware to hit target ──",
    report.hardwareToReachTarget.note,
    "",
    "── max stack (already wired) ──",
    ...report.optimizationStack.map((s) => `· ${s}`),
    "",
    report.actions.startMoneroMaxStack
      ? "→ npm run mine:max-profit -- --apply"
      : "→ set MONERO_WALLET then npm run mine:max-profit -- --apply",
  ];
}
