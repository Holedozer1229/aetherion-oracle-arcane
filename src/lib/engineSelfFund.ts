/**
 * Engine self-funding from vacuum leftover.
 *
 * The dry-run net is a STOCK, not a wage. N cycles do not multiply 0.00712 × N
 * unless new leftover arrives. After one real sweep the well is empty → $0/day.
 * 137 ETH proof-ledger / SKYNT in-app is not spendable L1.
 */

import {
  CANONICAL_BOOTY_ETH,
  ETH_USD_ORACLE,
  MAINNET_MIN_PROGRAM_SOL,
  SOL_USD_ORACLE,
} from "./pirateTreasureFunding";
import { VACUUM_INTERVAL_MS_DEFAULT, WATCH_GAS, weiToEthNumber } from "./vacuumWatch";

/** Last recorded L1 gasPrice during the 0.00712 ETH vacuum dry-run (~0.045183 gwei). */
export const FALLBACK_L1_WEI_PER_GAS = 45_183_004n;
/** Last recorded zkSync gasPrice paired with that dry-run (~0.04525 gwei). */
export const FALLBACK_ZK_WEI_PER_GAS = 45_250_000n;

/** Last vacuum dry-run net — same well, not a repeating paycheck. */
export const LAST_VACUUM_NET_WEI = "7123148111589634";

export const ENGINE_SELF_FUND_PATH = "/treasure/engine-self-fund-day.json";

export const ENGINE_GAS = {
  l1Transfer: WATCH_GAS.l1Transfer,
  l1Claim: WATCH_GAS.l1Claim,
  l1Deploy: 1_200_000n,
  zkWithdraw: WATCH_GAS.zkWithdraw,
  zkWithdrawL1Finalize: WATCH_GAS.zkWithdrawL1Finalize,
} as const;

export type EngineOpKind = "transfer" | "claim" | "deploy" | "withdrawPlusFinalize";

export type EngineOpScale = {
  kind: EngineOpKind;
  gasUnits: number;
  costWei: string;
  costEth: number;
  costUsd: number;
  funded: number;
};

export type EngineSelfFund = {
  kind: "engine-self-fund-day";
  version: "1.0.0";
  stock: true;
  updatedAt: string;
  ethUsdOracle: number;
  pileWei: string;
  pileEth: number;
  /** 0.007123 ETH × $2500 ≈ $17.81 — one dry-run, not × cycles. */
  usdPerDryRun: number;
  dryRunCyclesObserved: number;
  /** True: extra cycles re-read the same leftover well. */
  sameWell: true;
  honest: {
    nature: "one-shot-stock";
    usdOnce: number;
    usdPerDayAfterSweep: 0;
    usdPerHourAfterSweep: 0;
    opsPerDayAfterSweep: 0;
    note: string;
  };
  hypotheticalIfRecurring: {
    labeled: "hypothetical";
    watchIntervalMs: number;
    cyclesPerDay: number;
    usdPerDay: number;
    /** Always the 60s helm watch — independent of daemon interval. */
    usdPerDayIf60sWatch: number;
    note: string;
  };
  liveGas: {
    source: "live" | "fallback";
    l1WeiPerGas: string;
    l1Gwei: number;
    zkWeiPerGas: string;
    zkGwei: number;
    l1BaseFeeWei?: string;
  };
  scale: {
    transfersFunded: number;
    claimsFunded: number;
    deploysFunded: number;
    withdrawPlusFinalizeFunded: number;
    ops: EngineOpScale[];
  };
  cannotFund: {
    ghostGalleonEth: number;
    solanaDeployMinSol: number;
    solanaDeployMinUsd: number;
    pileUsd: number;
    reasons: string[];
  };
  spendability: {
    leftoverCanCoverSmallL1OpsIfSpendable: true;
    requiresVaultKeyOrL1Gas: true;
    operatorL1Eth: 0;
    note: string;
  };
};

export function parseWei(value: string | number | bigint | null | undefined): bigint {
  if (value == null) return 0n;
  try {
    if (typeof value === "bigint") return value < 0n ? 0n : value;
    if (typeof value === "number") {
      if (!Number.isFinite(value) || value <= 0) return 0n;
      return BigInt(Math.floor(value));
    }
    const t = String(value).trim();
    if (!t || t === "0x" || t === "0x0") return 0n;
    const n = t.startsWith("0x") || t.startsWith("0X") ? BigInt(t) : BigInt(t);
    return n < 0n ? 0n : n;
  } catch {
    return 0n;
  }
}

export function weiToEth(wei: bigint): number {
  return weiToEthNumber(wei);
}

export function ethToUsd(eth: number, ethUsd = ETH_USD_ORACLE): number {
  return eth * ethUsd;
}

export function roundUsd(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

export function weiPerGasToGwei(weiPerGas: bigint): number {
  return Number(weiPerGas) / 1e9;
}

/** Integer ops this pile buys. Stock — not multiplied by cycle count. */
export function opsFundedByPile(pileWei: bigint, costWei: bigint): number {
  if (pileWei <= 0n || costWei <= 0n) return 0;
  const n = pileWei / costWei;
  if (n > BigInt(Number.MAX_SAFE_INTEGER)) return Number.MAX_SAFE_INTEGER;
  return Number(n);
}

function opScale(
  kind: EngineOpKind,
  pileWei: bigint,
  costWei: bigint,
  gasUnits: bigint,
  ethUsd: number,
): EngineOpScale {
  const cost = costWei > 0n ? costWei : 0n;
  const costEth = weiToEth(cost);
  return {
    kind,
    gasUnits: Number(gasUnits),
    costWei: cost.toString(),
    costEth,
    costUsd: ethToUsd(costEth, ethUsd),
    funded: opsFundedByPile(pileWei, cost),
  };
}

export function engineSelfFundPerDay(input: {
  netWei?: string | number | bigint;
  dryRunCycles?: number;
  intervalMs?: number;
  ethUsd?: number;
  l1WeiPerGas?: string | number | bigint;
  zkWeiPerGas?: string | number | bigint;
  l1BaseFeeWei?: string | number | bigint | null;
  gasSource?: "live" | "fallback";
  updatedAt?: string;
}): EngineSelfFund {
  const pileWei = parseWei(input.netWei ?? LAST_VACUUM_NET_WEI);
  const pileEth = weiToEth(pileWei);
  const ethUsd = input.ethUsd ?? ETH_USD_ORACLE;
  const usdPerDryRun = ethToUsd(pileEth, ethUsd);
  const usdOnce = roundUsd(usdPerDryRun);

  const cyclesObserved = Math.max(1, Math.floor(Number(input.dryRunCycles) || 1));
  const intervalMs =
    input.intervalMs && input.intervalMs > 0 ? input.intervalMs : VACUUM_INTERVAL_MS_DEFAULT;
  const cyclesPerDay = 86_400_000 / intervalMs;

  const l1WeiPerGas = parseWei(input.l1WeiPerGas ?? FALLBACK_L1_WEI_PER_GAS);
  const zkWeiPerGas = parseWei(input.zkWeiPerGas ?? FALLBACK_ZK_WEI_PER_GAS);
  const l1BaseFeeWei = input.l1BaseFeeWei != null ? parseWei(input.l1BaseFeeWei) : undefined;

  const transferCost = l1WeiPerGas * ENGINE_GAS.l1Transfer;
  const claimCost = l1WeiPerGas * ENGINE_GAS.l1Claim;
  const deployCost = l1WeiPerGas * ENGINE_GAS.l1Deploy;
  const withdrawCost =
    zkWeiPerGas * ENGINE_GAS.zkWithdraw + l1WeiPerGas * ENGINE_GAS.zkWithdrawL1Finalize;

  const ops: EngineOpScale[] = [
    opScale("transfer", pileWei, transferCost, ENGINE_GAS.l1Transfer, ethUsd),
    opScale("claim", pileWei, claimCost, ENGINE_GAS.l1Claim, ethUsd),
    opScale("deploy", pileWei, deployCost, ENGINE_GAS.l1Deploy, ethUsd),
    opScale(
      "withdrawPlusFinalize",
      pileWei,
      withdrawCost,
      ENGINE_GAS.zkWithdraw + ENGINE_GAS.zkWithdrawL1Finalize,
      ethUsd,
    ),
  ];

  const pileUsd = usdOnce;
  const solanaDeployMinUsd = MAINNET_MIN_PROGRAM_SOL * SOL_USD_ORACLE;

  return {
    kind: "engine-self-fund-day",
    version: "1.0.0",
    stock: true,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    ethUsdOracle: ethUsd,
    pileWei: pileWei.toString(),
    pileEth,
    usdPerDryRun: usdOnce,
    dryRunCyclesObserved: cyclesObserved,
    sameWell: true,
    honest: {
      nature: "one-shot-stock",
      usdOnce,
      usdPerDayAfterSweep: 0,
      usdPerHourAfterSweep: 0,
      opsPerDayAfterSweep: 0,
      note:
        "One-shot leftover. After a real sweep the well is empty — $0/day until new dust arrives. Extra dry-run cycles re-read the same pile; they do not mint 0.00712 × N.",
    },
    hypotheticalIfRecurring: {
      labeled: "hypothetical",
      watchIntervalMs: intervalMs,
      cyclesPerDay,
      usdPerDay: roundUsd(usdPerDryRun * cyclesPerDay),
      usdPerDayIf60sWatch: roundUsd(usdPerDryRun * 1_440),
      note: "HYPOTHETICAL only — if the same leftover arrived every watch cycle. Not a promised APY or wage.",
    },
    liveGas: {
      source: input.gasSource ?? "fallback",
      l1WeiPerGas: l1WeiPerGas.toString(),
      l1Gwei: weiPerGasToGwei(l1WeiPerGas),
      zkWeiPerGas: zkWeiPerGas.toString(),
      zkGwei: weiPerGasToGwei(zkWeiPerGas),
      ...(l1BaseFeeWei != null ? { l1BaseFeeWei: l1BaseFeeWei.toString() } : {}),
    },
    scale: {
      transfersFunded: ops[0].funded,
      claimsFunded: ops[1].funded,
      deploysFunded: ops[2].funded,
      withdrawPlusFinalizeFunded: ops[3].funded,
      ops,
    },
    cannotFund: {
      ghostGalleonEth: CANONICAL_BOOTY_ETH,
      solanaDeployMinSol: MAINNET_MIN_PROGRAM_SOL,
      solanaDeployMinUsd,
      pileUsd,
      reasons: [
        `${usdOnce.toFixed(2)} USD leftover cannot fund ${CANONICAL_BOOTY_ETH} ETH (proof-ledger / SKYNT in-app only — not spendable L1).`,
        `${usdOnce.toFixed(2)} USD leftover cannot fund Solana deploy (≥${MAINNET_MIN_PROGRAM_SOL} SOL ≈ $${solanaDeployMinUsd}).`,
      ],
    },
    spendability: {
      leftoverCanCoverSmallL1OpsIfSpendable: true,
      requiresVaultKeyOrL1Gas: true,
      operatorL1Eth: 0,
      note: "At ~0.045 gwei this pile can cover many small L1 transfer/claim/deploy gas ops IF it can be spent (vault key / L1 gas). Operator 0xf8F3… has 0 L1 ETH. Vault 0xc5a4… is an EOA.",
    },
  };
}

export function serializeEngineSelfFund(report: EngineSelfFund): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}
