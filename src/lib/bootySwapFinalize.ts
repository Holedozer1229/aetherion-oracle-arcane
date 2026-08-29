/**
 * Booty swap finalize — multi-stage ETH → SOL pipeline status and zkSync withdraw helpers.
 */

import { encodeFunctionData, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT, solBudgetFromEthBooty } from "./pirateTreasureFunding";
import { L1_GAS_RESERVE_WEI, type ChainBalances } from "./bootySolSwap";

export const SWAP_STATUS_PATH = "/treasure/swap-booty-status.json";

/** zkSync Era L2 Shared Default Bridge (Bridgehub). */
export const ZKSYNC_L2_SHARED_BRIDGE = "0x0000000000000000000000000000000000010003" as const;

/** Native ETH token address on zkSync Era. */
export const ZKSYNC_L2_ETH_TOKEN = "0x000000000000000000000000000000000000800a" as const;

/** Wormhole-wrapped ETH (WETH) on Solana mainnet — Jupiter input for swap to SOL. */
export const WORMHOLE_WETH_SOLANA = "7vfCXTTRxdY28LJ3g2k5q4J4P8z8jFNqKvPFGoSxBdW";

/** Native SOL mint (wrapped). */
export const NATIVE_SOL_MINT = "So11111111111111111111111111111111111111112";

export const ZKSYNC_WITHDRAW_ABI = [
  {
    type: "function",
    name: "withdraw",
    stateMutability: "nonpayable",
    inputs: [
      { name: "_l1Receiver", type: "address" },
      { name: "_l2Token", type: "address" },
      { name: "_amount", type: "uint256" },
    ],
    outputs: [{ name: "txHash", type: "bytes32" }],
  },
] as const;

export type SwapStageId =
  | "claim"
  | "withdraw_zksync"
  | "finalize_eth_withdrawal"
  | "wormhole_bridge"
  | "redeem_solana"
  | "jupiter_sol"
  | "verify_sol";

export type SwapStageStatus = "pending" | "ready" | "in_progress" | "complete" | "blocked" | "skipped";

export type SwapStage = {
  id: SwapStageId;
  label: string;
  status: SwapStageStatus;
  detail?: string;
  txHash?: string;
  updatedAt?: string;
};

export type BootySwapStatus = {
  kind: "booty-swap-status";
  version: "1.0.0";
  updatedAt: string;
  vault: string;
  solanaRecipient: string;
  canonicalEthBooty: number;
  targetSol: number;
  balances: { ethereumWei: string; zksyncWei: string };
  stages: SwapStage[];
  wormhole?: { ethTxHash?: string; sequence?: string; vaaReady?: boolean };
  jupiter?: { inputMint?: string; outputMint?: string; signature?: string };
  solBalance?: string;
  blockers: string[];
  nextCommand: string;
};

export function encodeZkSyncWithdraw(l1Receiver: `0x${string}`, amountWei: bigint): Hex {
  return encodeFunctionData({
    abi: ZKSYNC_WITHDRAW_ABI,
    functionName: "withdraw",
    args: [l1Receiver, ZKSYNC_L2_ETH_TOKEN, amountWei],
  });
}

export function zkSyncWithdrawableWei(zksyncWei: bigint, gasReserve = 100_000_000_000_000n): bigint {
  return zksyncWei > gasReserve ? zksyncWei - gasReserve : 0n;
}

export function buildInitialSwapStages(): SwapStage[] {
  return [
    { id: "claim", label: "zkStarknet / micro-claim release", status: "pending" },
    { id: "withdraw_zksync", label: "zkSync Era → L1 withdraw", status: "pending" },
    { id: "finalize_eth_withdrawal", label: "L1 finalizeEthWithdrawal (Prover API + log proof)", status: "pending" },
    { id: "wormhole_bridge", label: "Wormhole ETH → Solana WETH", status: "pending" },
    { id: "redeem_solana", label: "Redeem VAA on Solana", status: "pending" },
    { id: "jupiter_sol", label: "Jupiter WETH → native SOL", status: "pending" },
    { id: "verify_sol", label: "Verify SOL balance for deploy", status: "pending" },
  ];
}

export function buildBootySwapStatus(input: {
  solanaRecipient: string;
  balances: ChainBalances;
  stages?: SwapStage[];
  blockers?: string[];
  wormhole?: BootySwapStatus["wormhole"];
  jupiter?: BootySwapStatus["jupiter"];
  solBalanceLamports?: bigint;
}): BootySwapStatus {
  const stages = input.stages ?? buildInitialSwapStages();
  const blockers = input.blockers ?? [];
  const l1 = input.balances.ethereumWei;
  const zk = input.balances.zksyncWei;
  const spendableL1 = l1 > L1_GAS_RESERVE_WEI ? l1 - L1_GAS_RESERVE_WEI : 0n;

  if (spendableL1 === 0n && zk === 0n) {
    blockers.push(
      `No on-chain ETH to swap (L1 ${Number(l1) / 1e18} ETH, zkSync ${Number(zk) / 1e18} ETH). Canonical booty ${CANONICAL_BOOTY_ETH} ETH is proof-ledger only until claimed.`,
    );
  } else if (spendableL1 < BigInt(Math.floor(CANONICAL_BOOTY_ETH * 0.99 * 1e18))) {
    blockers.push(
      `Spendable L1 ${(Number(spendableL1) / 1e18).toFixed(4)} ETH < canonical ${CANONICAL_BOOTY_ETH} ETH — claim or withdraw zkSync first.`,
    );
  }

  let nextCommand = "npm run swap:finalize";
  if (blockers.some((b) => b.includes("TREASURE_BRIDGE"))) {
    nextCommand = "TREASURE_BRIDGE_PRIVATE_KEY=0x… npm run swap:finalize";
  } else if (zk > 0n && spendableL1 === 0n) {
    nextCommand = "TREASURE_BRIDGE_PRIVATE_KEY=0x… npm run swap:finalize -- withdraw";
  }

  return {
    kind: "booty-swap-status",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    vault: TREASURE_VAULT,
    solanaRecipient: input.solanaRecipient,
    canonicalEthBooty: CANONICAL_BOOTY_ETH,
    targetSol: solBudgetFromEthBooty(),
    balances: { ethereumWei: l1.toString(), zksyncWei: zk.toString() },
    stages,
    wormhole: input.wormhole,
    jupiter: input.jupiter,
    solBalance: input.solBalanceLamports?.toString(),
    blockers: [...new Set(blockers)],
    nextCommand,
  };
}

export function patchStage(stages: SwapStage[], id: SwapStageId, patch: Partial<SwapStage>): SwapStage[] {
  return stages.map((s) => (s.id === id ? { ...s, ...patch, updatedAt: new Date().toISOString() } : s));
}
