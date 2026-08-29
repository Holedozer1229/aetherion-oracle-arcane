/**
 * Self-funding, self-compounding capital extraction — own funds only.
 *
 * Loop: extract leftover → keep a gas reserve → reinvest 100% of the rest
 * into the predetermined CREATE2 berth. Captain's cut (333 bps of *real*
 * period profit) drips into the same berth. 137 ETH title is never extracted.
 */

import { CANONICAL_BOOTY_ETH } from "./pirateTreasureFunding";
import { ENGINE_GAS, evmTransferCostWei, weiToEthNumber } from "./dustVacuum";

export const COMPOUND_STATUS_PATH = "/treasure/compound-status.json";
/** Same share as captains-cut-worker. */
export const CAPTAINS_CUT_SHARE_BPS = 333n;
export const BPS_DENOM = 10_000n;

export type CompoundPhase =
  | "extract"
  | "reserve_gas"
  | "reinvest_berth"
  | "deploy_empty"
  | "drip_captains_cut"
  | "blocked";

export type CompoundPlan = {
  extractableWei: bigint;
  sweepFeeWei: bigint;
  netExtractedWei: bigint;
  gasReserveWei: bigint;
  reinvestWei: bigint;
  captainsCutWei: bigint;
  selfFunding: boolean;
  compoundsPerCycle: number;
  nextPhase: CompoundPhase;
};

export type CompoundStatus = {
  kind: "self-compound-mainnet";
  version: "1.0.0";
  updatedAt: string;
  berth: string | null;
  claimValueWei: "0";
  ghostGalleonExcludedWei: string;
  captainsCutShareBps: number;
  plan: {
    extractableWei: string;
    sweepFeeWei: string;
    netExtractedWei: string;
    gasReserveWei: string;
    reinvestWei: string;
    captainsCutWei: string;
    selfFunding: boolean;
    compoundsPerCycle: number;
    nextPhase: CompoundPhase;
  };
  deploy: {
    attempted: boolean;
    live: boolean;
    txHash?: string;
    status: "DRY_RUN" | "BROADCAST" | "FAIL_CLOSED" | "ALREADY_DEPLOYED";
    detail: string;
  };
  blockers: string[];
  nextCommand: string;
};

export function captainsCutFromProfit(periodProfitWei: bigint): bigint {
  if (periodProfitWei <= 0n) return 0n;
  return (periodProfitWei * CAPTAINS_CUT_SHARE_BPS) / BPS_DENOM;
}

/**
 * Extract → reserve one L1 transfer of gas → reinvest the rest into the berth.
 * Self-funding iff net leftover covers one empty CREATE2 deploy.
 */
export function planSelfCompound(input: {
  extractableWei: bigint;
  sweepFeeWei: bigint;
  l1WeiPerGas: bigint;
  periodProfitWei?: bigint;
  berthBalanceWei?: bigint;
}): CompoundPlan {
  const net = input.extractableWei > input.sweepFeeWei ? input.extractableWei - input.sweepFeeWei : 0n;
  const gasReserveWei = evmTransferCostWei(input.l1WeiPerGas, ENGINE_GAS.l1Transfer);
  const deployWei = evmTransferCostWei(input.l1WeiPerGas, ENGINE_GAS.l1Deploy);
  const reinvestWei = net > gasReserveWei ? net - gasReserveWei : 0n;
  const captainsCutWei = captainsCutFromProfit(input.periodProfitWei ?? 0n);
  const fuel = reinvestWei + (input.berthBalanceWei ?? 0n) + captainsCutWei;
  const selfFunding = fuel >= deployWei && deployWei > 0n;
  const compoundsPerCycle = deployWei > 0n ? Number(fuel / deployWei) : 0;

  let nextPhase: CompoundPhase = "blocked";
  if (net === 0n && captainsCutWei === 0n) nextPhase = "blocked";
  else if (!selfFunding && reinvestWei > 0n) nextPhase = "reinvest_berth";
  else if (selfFunding) nextPhase = "deploy_empty";
  else if (captainsCutWei > 0n) nextPhase = "drip_captains_cut";
  else nextPhase = "extract";

  return {
    extractableWei: input.extractableWei,
    sweepFeeWei: input.sweepFeeWei,
    netExtractedWei: net,
    gasReserveWei,
    reinvestWei,
    captainsCutWei,
    selfFunding,
    compoundsPerCycle,
    nextPhase,
  };
}

export function buildCompoundStatus(input: {
  plan: CompoundPlan;
  berth?: string | null;
  deploy: CompoundStatus["deploy"];
  blockers?: string[];
}): CompoundStatus {
  const blockers = [...(input.blockers ?? [])];
  blockers.push(
    `137 ETH ghost galleon (${CANONICAL_BOOTY_ETH} ETH) is not extractable — not in the compound loop`,
  );
  if (!input.plan.selfFunding) {
    blockers.push(
      `Not self-funding yet: reinvest ${weiToEthNumber(input.plan.reinvestWei)} ETH < one L1 deploy (need signer gas on the berth operator)`,
    );
  }

  let nextCommand = "npm run compound";
  if (input.plan.nextPhase === "deploy_empty") {
    nextCommand = "COMPOUND_LIVE=1 npm run compound:live";
  } else if (input.plan.nextPhase === "reinvest_berth") {
    nextCommand = "npm run vacuum:dust && npm run dayzero";
  }

  return {
    kind: "self-compound-mainnet",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    berth: input.berth ?? null,
    claimValueWei: "0",
    ghostGalleonExcludedWei: BigInt(Math.floor(CANONICAL_BOOTY_ETH * 1e18)).toString(),
    captainsCutShareBps: Number(CAPTAINS_CUT_SHARE_BPS),
    plan: {
      extractableWei: input.plan.extractableWei.toString(),
      sweepFeeWei: input.plan.sweepFeeWei.toString(),
      netExtractedWei: input.plan.netExtractedWei.toString(),
      gasReserveWei: input.plan.gasReserveWei.toString(),
      reinvestWei: input.plan.reinvestWei.toString(),
      captainsCutWei: input.plan.captainsCutWei.toString(),
      selfFunding: input.plan.selfFunding,
      compoundsPerCycle: input.plan.compoundsPerCycle,
      nextPhase: input.plan.nextPhase,
    },
    deploy: input.deploy,
    blockers: [...new Set(blockers)],
    nextCommand,
  };
}
