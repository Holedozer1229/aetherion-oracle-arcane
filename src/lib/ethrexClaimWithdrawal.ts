/**
 * ethrex CommonBridge L2 withdraw + L1 claimWithdrawal (Merkle).
 * Also encodes zkSync Era L2EthToken.withdraw + Mailbox.finalizeEthWithdrawal.
 *
 * FAIL-CLOSED: does not invent funded balances or merkle proofs.
 */

import { encodeFunctionData, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "./pirateTreasureFunding";

/** zkSync Era L2 ETH token — withdraw(address _l1Receiver) payable */
export const ZKSYNC_L2_ETH_TOKEN = "0x000000000000000000000000000000000000800A" as const;

/** zkSync Era L1 Diamond proxy (Mailbox / finalizeEthWithdrawal). */
export const ZKSYNC_L1_DIAMOND = "0x32400084C286CF3E17e7B677ea9583e60c1ace52" as const;

/** Reserve gas on L2 before withdrawing (wei). */
export const L2_GAS_RESERVE_WEI = 200_000_000_000_000n; // 0.0002 ETH

export const CLAIM_WITHDRAWAL_PATH = "/treasure/claim-withdrawal-status.json";

/** ethrex CommonBridge — claimWithdrawal(uint256,uint256,uint256,bytes32[]) */
export const ETHREX_CLAIM_WITHDRAWAL_ABI = [
  {
    type: "function",
    name: "claimWithdrawal",
    stateMutability: "nonpayable",
    inputs: [
      { name: "claimedAmount", type: "uint256" },
      { name: "withdrawalBatchNumber", type: "uint256" },
      { name: "withdrawalMessageId", type: "uint256" },
      { name: "withdrawalProof", type: "bytes32[]" },
    ],
    outputs: [],
  },
] as const;

/** ethrex L2 / zkSync-style withdraw(address) payable */
export const L2_WITHDRAW_ABI = [
  {
    type: "function",
    name: "withdraw",
    stateMutability: "payable",
    inputs: [{ name: "_l1Receiver", type: "address" }],
    outputs: [],
  },
] as const;

/** zkSync Era Mailbox.finalizeEthWithdrawal */
export const ZKSYNC_FINALIZE_ETH_WITHDRAWAL_ABI = [
  {
    type: "function",
    name: "finalizeEthWithdrawal",
    stateMutability: "nonpayable",
    inputs: [
      { name: "_l2BatchNumber", type: "uint256" },
      { name: "_l2MessageIndex", type: "uint256" },
      { name: "_l2TxNumberInBatch", type: "uint16" },
      { name: "_message", type: "bytes" },
      { name: "_merkleProof", type: "bytes32[]" },
    ],
    outputs: [],
  },
] as const;

export type EthrexMerkleProof = {
  claimedAmountWei: string;
  withdrawalBatchNumber: string;
  withdrawalMessageId: string;
  withdrawalProof: Hex[];
};

export type ZkSyncFinalizeProof = {
  l2BatchNumber: string;
  l2MessageIndex: string;
  l2TxNumberInBatch: number;
  message: Hex;
  merkleProof: Hex[];
};

export type WithdrawalBalances = {
  ethereumWei: bigint;
  zksyncWei: bigint;
};

export type WithdrawalPlan = {
  kind: "ethrex-zksync-withdrawal-plan";
  vault: string;
  l1Receiver: string;
  canonicalEthBooty: number;
  balances: { ethereumWei: string; zksyncWei: string };
  withdrawableL2Wei: string;
  withdrawableL2Eth: number;
  l2WithdrawTo: string;
  l2WithdrawCalldata: Hex;
  ethrexClaimCalldata: Hex | null;
  zksyncFinalizeCalldata: Hex | null;
  zksyncL1Diamond: string;
  ethrexCommonBridgeL1: string | null;
  blockers: string[];
  steps: string[];
};

export function computeWithdrawableL2(zksyncWei: bigint, reserveWei = L2_GAS_RESERVE_WEI): bigint {
  return zksyncWei > reserveWei ? zksyncWei - reserveWei : 0n;
}

export function encodeL2Withdraw(l1Receiver: `0x${string}`): Hex {
  return encodeFunctionData({
    abi: L2_WITHDRAW_ABI,
    functionName: "withdraw",
    args: [l1Receiver],
  });
}

export function encodeEthrexClaimWithdrawal(proof: EthrexMerkleProof): Hex {
  if (!proof.withdrawalProof?.length) {
    throw new Error("ethrex claimWithdrawal requires a non-empty merkle proof");
  }
  return encodeFunctionData({
    abi: ETHREX_CLAIM_WITHDRAWAL_ABI,
    functionName: "claimWithdrawal",
    args: [
      BigInt(proof.claimedAmountWei),
      BigInt(proof.withdrawalBatchNumber),
      BigInt(proof.withdrawalMessageId),
      proof.withdrawalProof,
    ],
  });
}

export function encodeZkSyncFinalizeEthWithdrawal(proof: ZkSyncFinalizeProof): Hex {
  if (!proof.merkleProof?.length || !proof.message) {
    throw new Error("zkSync finalizeEthWithdrawal requires message + merkle proof");
  }
  return encodeFunctionData({
    abi: ZKSYNC_FINALIZE_ETH_WITHDRAWAL_ABI,
    functionName: "finalizeEthWithdrawal",
    args: [
      BigInt(proof.l2BatchNumber),
      BigInt(proof.l2MessageIndex),
      proof.l2TxNumberInBatch,
      proof.message,
      proof.merkleProof,
    ],
  });
}

export function buildWithdrawalPlan(
  balances: WithdrawalBalances,
  opts: {
    l1Receiver?: string;
    ethrexCommonBridgeL1?: string | null;
    ethrexProof?: EthrexMerkleProof | null;
    zksyncProof?: ZkSyncFinalizeProof | null;
  } = {},
): WithdrawalPlan {
  const l1Receiver = (opts.l1Receiver ?? TREASURE_VAULT) as `0x${string}`;
  const withdrawableL2Wei = computeWithdrawableL2(balances.zksyncWei);
  const withdrawableL2Eth = Number(withdrawableL2Wei) / 1e18;
  const blockers: string[] = [];

  let ethrexClaimCalldata: Hex | null = null;
  if (opts.ethrexProof) {
    try {
      ethrexClaimCalldata = encodeEthrexClaimWithdrawal(opts.ethrexProof);
    } catch (err) {
      blockers.push(`ethrex proof invalid: ${(err as Error).message}`);
    }
  }

  let zksyncFinalizeCalldata: Hex | null = null;
  if (opts.zksyncProof) {
    try {
      zksyncFinalizeCalldata = encodeZkSyncFinalizeEthWithdrawal(opts.zksyncProof);
    } catch (err) {
      blockers.push(`zkSync finalize proof invalid: ${(err as Error).message}`);
    }
  }

  if (withdrawableL2Wei === 0n) {
    blockers.push(
      `No withdrawable zkSync Era ETH (vault ${Number(balances.zksyncWei) / 1e18} ETH). L2 withdraw needs dust above gas reserve.`,
    );
  }
  if (!opts.ethrexCommonBridgeL1 && !ethrexClaimCalldata) {
    blockers.push(
      "ethrex CommonBridge L1 address unset (ETHREX_COMMON_BRIDGE_L1) — cannot broadcast claimWithdrawal.",
    );
  }
  if (!ethrexClaimCalldata && !zksyncFinalizeCalldata) {
    blockers.push(
      "No L1 merkle proof yet. After L2 withdraw finalizes: set ETHREX_CLAIM_PROOF_PATH or ZKSYNC_WITHDRAWAL_TX_HASH.",
    );
  }
  if (Number(balances.ethereumWei) / 1e18 < CANONICAL_BOOTY_ETH * 0.99) {
    blockers.push(
      `L1 vault holds ~${(Number(balances.ethereumWei) / 1e18).toFixed(6)} ETH — 137 ETH is proof-locked, not spendable L1.`,
    );
  }

  return {
    kind: "ethrex-zksync-withdrawal-plan",
    vault: TREASURE_VAULT,
    l1Receiver,
    canonicalEthBooty: CANONICAL_BOOTY_ETH,
    balances: {
      ethereumWei: balances.ethereumWei.toString(),
      zksyncWei: balances.zksyncWei.toString(),
    },
    withdrawableL2Wei: withdrawableL2Wei.toString(),
    withdrawableL2Eth,
    l2WithdrawTo: ZKSYNC_L2_ETH_TOKEN,
    l2WithdrawCalldata: encodeL2Withdraw(l1Receiver),
    ethrexClaimCalldata,
    zksyncFinalizeCalldata,
    zksyncL1Diamond: ZKSYNC_L1_DIAMOND,
    ethrexCommonBridgeL1: opts.ethrexCommonBridgeL1 ?? null,
    blockers,
    steps: [
      "If vault holds zkSync Era ETH: L2EthToken.withdraw(l1Receiver) from vault EOA",
      "Wait for L2 batch commit + verify (~hours on zkSync Era)",
      "ethrex: CommonBridge.claimWithdrawal(amount, batch, messageId, merkleProof) value 0",
      "or zkSync: Diamond.finalizeEthWithdrawal(...) value 0",
      "Then npm run swap:booty on L1 ETH",
    ],
  };
}
