/**
 * Day-zero pirate helm — dock an empty frigate before the gold exists.
 *
 * 1. Burn the longboat only if zkSync leftover beats L1 gas, then CREATE2-dock.
 * 2. Vacuum own tide-line only (vault / SKYNT / operator / Solana deploy).
 * 3. Hunt refunds, not strangers — wrecks feed the keel inequality.
 * 4. Sail at slack tide (weekend / Asia-night / cheap base fee).
 * 5. Letter of marque: trace → vacuum → inject empty → claim value 0 → swap.
 * 6. Captain's cut drips into the predetermined CREATE2 berth, not the EOA vault.
 * 7. Ghost galleon (137 ETH proof ledger) is title, never keel capital.
 */

import { CREATE2_SALT } from "./skyntProvenance";
import {
  CREATE2_FACTORY,
  ETHEREUM_MAINNET_CHAIN_ID,
  GENESIS_CREATE2_SALT,
  encodeCreate2FactoryCall,
  encodeBridgeConstructor,
  predictSphinxBridgeAddress,
} from "./bootyInject";
import {
  ENGINE_GAS,
  OPERATOR_EVM,
  SKYNT_PORTFOLIO,
  SOLANA_DEPLOY_WALLET,
  evmTransferCostWei,
  weiToEthNumber,
} from "./dustVacuum";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "./pirateTreasureFunding";
import type { Hex } from "viem";

export const DAY_ZERO_STATUS_PATH = "/treasure/day-zero-status.json";
export const SLACK_MAX_BASE_FEE_WEI = 1_000_000_000n; // 1 gwei

export const LETTER_OF_MARQUE = [
  "npm run trace:skynt",
  "npm run vacuum:dust",
  "npm run inject:booty",
  "npm run claim:zkstarknet",
  "npm run swap:booty",
] as const;

export type DayZeroNextAction =
  | "withdraw_zksync_then_create2"
  | "create2_dock_empty"
  | "beachcomb_only"
  | "wait_slack_tide";

export type DayZeroKeel = {
  reclaimableWei: bigint;
  refundWei: bigint;
  sweepFeeWei: bigint;
  l1DeployGasWei: bigint;
  zkWithdrawCostWei: bigint;
  zkSyncLeftoverWei: bigint;
  /** IF (reclaimable + refunds) > (sweep_fee + one_L1_deploy_gas) */
  engineKeelFunded: boolean;
  ghostGalleonExcludedWei: string;
};

export type DayZeroStatus = {
  kind: "day-zero-sail";
  version: "1.0.0";
  updatedAt: string;
  chainId: number;
  vault: string;
  skynt: string;
  operatorEvm: string;
  solanaDeploy: string;
  slackTide: boolean;
  nextAction: DayZeroNextAction;
  engineKeel: "FUNDED" | "BEACHCOMB";
  create2: {
    factory: string;
    salt: string;
    saltBytes32: string;
    predictedBridge: string | null;
    emptyBerth: true;
  };
  captainsCutDest: string | null;
  claimValueWei: "0";
  letterOfMarque: readonly string[];
  keel: {
    reclaimableWei: string;
    refundWei: string;
    sweepFeeWei: string;
    l1DeployGasWei: string;
    zkWithdrawCostWei: string;
    zkSyncLeftoverWei: string;
    engineKeelFunded: boolean;
    ghostGalleonExcludedWei: string;
  };
  blockers: string[];
  nextCommand: string;
};

export function isSlackTide(
  now = new Date(),
  baseFeeWei = 0n,
  slackMaxBaseFeeWei = SLACK_MAX_BASE_FEE_WEI,
): boolean {
  const day = now.getUTCDay();
  const hour = now.getUTCHours();
  const weekend = day === 0 || day === 6;
  const asiaNightOrUsNight = hour < 8 || hour >= 14;
  const cheapGas = baseFeeWei > 0n && baseFeeWei <= slackMaxBaseFeeWei;
  return cheapGas || weekend || asiaNightOrUsNight;
}

export function evaluateDayZeroKeel(input: {
  reclaimableWei: bigint;
  refundWei?: bigint;
  sweepFeeWei: bigint;
  l1WeiPerGas: bigint;
  zkWeiPerGas: bigint;
  zkSyncLeftoverWei: bigint;
}): DayZeroKeel {
  const refundWei = input.refundWei ?? 0n;
  const l1DeployGasWei = evmTransferCostWei(input.l1WeiPerGas, ENGINE_GAS.l1Deploy);
  const zkWithdrawCostWei =
    evmTransferCostWei(input.zkWeiPerGas, ENGINE_GAS.zkWithdrawL2) +
    evmTransferCostWei(input.l1WeiPerGas, ENGINE_GAS.zkWithdrawL1Finalize);
  const engineKeelFunded =
    input.reclaimableWei + refundWei > input.sweepFeeWei + l1DeployGasWei;
  return {
    reclaimableWei: input.reclaimableWei,
    refundWei,
    sweepFeeWei: input.sweepFeeWei,
    l1DeployGasWei,
    zkWithdrawCostWei,
    zkSyncLeftoverWei: input.zkSyncLeftoverWei,
    engineKeelFunded,
    ghostGalleonExcludedWei: BigInt(Math.floor(CANONICAL_BOOTY_ETH * 1e18)).toString(),
  };
}

/**
 * Withdraw the zkSync longboat first only when leftover covers withdraw + L1 deploy.
 * Otherwise CREATE2-dock empty if the keel inequality holds. Else beachcomb.
 */
export function decideDayZeroAction(input: {
  keel: DayZeroKeel;
  slackTide: boolean;
  hasVaultKey: boolean;
  hasL1SignerGas: boolean;
}): DayZeroNextAction {
  if (!input.slackTide) return "wait_slack_tide";

  const leftoverCoversWithdrawAndDock =
    input.keel.zkSyncLeftoverWei > input.keel.zkWithdrawCostWei + input.keel.l1DeployGasWei;

  if (leftoverCoversWithdrawAndDock && input.hasVaultKey) {
    return "withdraw_zksync_then_create2";
  }
  if (input.keel.engineKeelFunded && input.hasL1SignerGas) {
    return "create2_dock_empty";
  }
  return "beachcomb_only";
}

export function buildDayZeroStatus(input: {
  keel: DayZeroKeel;
  slackTide: boolean;
  nextAction: DayZeroNextAction;
  predictedBridge?: string | null;
  blockers?: string[];
}): DayZeroStatus {
  const blockers = [...(input.blockers ?? [])];
  if (!input.keel.engineKeelFunded) {
    blockers.push(
      `Keel unfunded: reclaimable ${weiToEthNumber(input.keel.reclaimableWei)} ETH + refunds ${weiToEthNumber(input.keel.refundWei)} ETH ≤ sweep ${weiToEthNumber(input.keel.sweepFeeWei)} + deploy ${weiToEthNumber(input.keel.l1DeployGasWei)} ETH`,
    );
  }
  blockers.push("137 ETH ghost galleon excluded from keel — proof-locked map, not L1 capital");

  let nextCommand = "npm run dayzero";
  if (input.nextAction === "withdraw_zksync_then_create2") {
    nextCommand = "DAYZERO_LIVE=1 npm run dayzero -- withdraw";
  } else if (input.nextAction === "create2_dock_empty") {
    nextCommand = "DAYZERO_LIVE=1 npm run dayzero -- dock";
  } else if (input.nextAction === "wait_slack_tide") {
    nextCommand = "Wait for weekend / Asia-night / baseFee ≤ 1 gwei, then npm run dayzero";
  } else {
    nextCommand = "npm run vacuum:dust && npm run profit:test";
  }

  const predicted = input.predictedBridge ?? null;

  return {
    kind: "day-zero-sail",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    chainId: ETHEREUM_MAINNET_CHAIN_ID,
    vault: TREASURE_VAULT,
    skynt: SKYNT_PORTFOLIO,
    operatorEvm: OPERATOR_EVM,
    solanaDeploy: SOLANA_DEPLOY_WALLET,
    slackTide: input.slackTide,
    nextAction: input.nextAction,
    engineKeel: input.keel.engineKeelFunded ? "FUNDED" : "BEACHCOMB",
    create2: {
      factory: CREATE2_FACTORY,
      salt: CREATE2_SALT,
      saltBytes32: GENESIS_CREATE2_SALT,
      predictedBridge: predicted,
      emptyBerth: true,
    },
    captainsCutDest: predicted,
    claimValueWei: "0",
    letterOfMarque: LETTER_OF_MARQUE,
    keel: {
      reclaimableWei: input.keel.reclaimableWei.toString(),
      refundWei: input.keel.refundWei.toString(),
      sweepFeeWei: input.keel.sweepFeeWei.toString(),
      l1DeployGasWei: input.keel.l1DeployGasWei.toString(),
      zkWithdrawCostWei: input.keel.zkWithdrawCostWei.toString(),
      zkSyncLeftoverWei: input.keel.zkSyncLeftoverWei.toString(),
      engineKeelFunded: input.keel.engineKeelFunded,
      ghostGalleonExcludedWei: input.keel.ghostGalleonExcludedWei,
    },
    blockers: [...new Set(blockers)],
    nextCommand,
  };
}

export function dayZeroInitCode(bytecode: Hex, stateSig: Hex, vault = TREASURE_VAULT): Hex {
  return encodeBridgeConstructor(bytecode, stateSig, vault);
}

export function dayZeroBerth(initCode: Hex): { address: `0x${string}`; factoryCalldata: Hex } {
  return {
    address: predictSphinxBridgeAddress(initCode),
    factoryCalldata: encodeCreate2FactoryCall(initCode),
  };
}
