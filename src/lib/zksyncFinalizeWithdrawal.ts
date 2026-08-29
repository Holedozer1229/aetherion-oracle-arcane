/**
 * zkSync Era → Ethereum L1 ETH withdrawal finalization.
 *
 * Two complementary sources:
 *   1. Prover API (https://prover-api.zksync.io) — batch witness inputs
 *      GET /proof_generation_data and /proof_generation_data/{batch}
 *      Available ~30 days. Tells you the batch has prover inputs (verified path).
 *   2. zks_getL2ToL1LogProof — merkle proof + id + batchNumber for
 *      Diamond.finalizeEthWithdrawal / L1SharedBridge.finalizeWithdrawal.
 *
 * Prover API alone is not the withdrawal merkle proof. Both are required
 * for a complete "batch proven + message proven" finalize.
 */

import { encodeFunctionData, type Hex } from "viem";

export const ZKSYNC_PROVER_API = "https://prover-api.zksync.io";
export const ZKSYNC_ERA_RPC = "https://mainnet.era.zksync.io";
export const ZKSYNC_ERA_CHAIN_ID = 324;

/** zkSync Era diamond proxy on Ethereum L1. */
export const ZKSYNC_L1_DIAMOND = "0x32400084C286CF3E17e7B677ea9583e60c1ace52" as const;

/** L1 shared bridge (post-gateway finalizeWithdrawal). */
export const ZKSYNC_L1_SHARED_BRIDGE = "0xD7f9f54194C633F36CCD5F3da84ad4a1c38cB2cB" as const;

export const PROVER_BATCH_RETENTION_DAYS = 30;

export const FINALIZE_ETH_WITHDRAWAL_ABI = [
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
  },
] as const;

export const FINALIZE_WITHDRAWAL_SHARED_ABI = [
  {
    type: "function",
    name: "finalizeWithdrawal",
    stateMutability: "nonpayable",
    inputs: [
      { name: "_chainId", type: "uint256" },
      { name: "_l2BatchNumber", type: "uint256" },
      { name: "_l2MessageIndex", type: "uint256" },
      { name: "_l2TxNumberInBatch", type: "uint16" },
      { name: "_message", type: "bytes" },
      { name: "_merkleProof", type: "bytes32[]" },
    ],
  },
] as const;

export type L2ToL1LogProof = {
  proof: Hex[];
  id: number;
  root: Hex;
  batchNumber?: number;
};

export type ProverBatchHint = {
  latestBatch: number | null;
  requestedBatch: number | null;
  available: boolean;
  filename?: string;
  retentionDays: number;
  detail: string;
};

export type FinalizeEthParams = {
  l2BatchNumber: bigint;
  l2MessageIndex: bigint;
  l2TxNumberInBatch: number;
  message: Hex;
  merkleProof: Hex[];
};

export function parseProverFilename(disposition: string | null): { filename?: string; batch?: number } {
  if (!disposition) return {};
  const m = /filename="?([^"]+)"?/i.exec(disposition);
  const filename = m?.[1];
  const batch = filename ? /witness_inputs_(\d+)/.exec(filename)?.[1] : undefined;
  return { filename, batch: batch ? Number(batch) : undefined };
}

export function proverBatchInRetentionWindow(
  batch: number,
  latestBatch: number,
  approxBatchesPerDay = 2000,
  retentionDays = PROVER_BATCH_RETENTION_DAYS,
): boolean {
  if (batch <= 0 || latestBatch <= 0) return false;
  const ageBatches = latestBatch - batch;
  return ageBatches >= 0 && ageBatches <= approxBatchesPerDay * retentionDays;
}

export function encodeFinalizeEthWithdrawal(params: FinalizeEthParams): Hex {
  return encodeFunctionData({
    abi: FINALIZE_ETH_WITHDRAWAL_ABI,
    functionName: "finalizeEthWithdrawal",
    args: [
      params.l2BatchNumber,
      params.l2MessageIndex,
      params.l2TxNumberInBatch,
      params.message,
      params.merkleProof,
    ],
  });
}

export function encodeFinalizeWithdrawalShared(params: FinalizeEthParams, chainId = ZKSYNC_ERA_CHAIN_ID): Hex {
  return encodeFunctionData({
    abi: FINALIZE_WITHDRAWAL_SHARED_ABI,
    functionName: "finalizeWithdrawal",
    args: [
      BigInt(chainId),
      params.l2BatchNumber,
      params.l2MessageIndex,
      params.l2TxNumberInBatch,
      params.message,
      params.merkleProof,
    ],
  });
}

export function assembleFinalizeParams(input: {
  logProof: L2ToL1LogProof;
  l2TxNumberInBatch: number;
  message: Hex;
  l2BatchNumber?: number;
}): FinalizeEthParams {
  const batch = input.l2BatchNumber ?? input.logProof.batchNumber;
  if (batch == null) throw new Error("Missing l2BatchNumber — wait for L2 execution / prover batch");
  return {
    l2BatchNumber: BigInt(batch),
    l2MessageIndex: BigInt(input.logProof.id),
    l2TxNumberInBatch: input.l2TxNumberInBatch,
    message: input.message,
    merkleProof: input.logProof.proof,
  };
}

export function finalizeReady(input: {
  hasL2Tx: boolean;
  logProof: L2ToL1LogProof | null;
  prover: ProverBatchHint | null;
}): { ready: boolean; detail: string } {
  if (!input.hasL2Tx) {
    return { ready: false, detail: "No L2 withdraw tx — initiate withdraw on zkSync Era first" };
  }
  if (!input.logProof?.proof?.length) {
    return {
      ready: false,
      detail: "zks_getL2ToL1LogProof empty — batch not executed on L1 yet (or tx not a withdraw)",
    };
  }
  if (input.prover && !input.prover.available) {
    return {
      ready: false,
      detail: `Prover inputs missing for batch ${input.prover.requestedBatch ?? "?"} (30-day window)`,
    };
  }
  return { ready: true, detail: "Merkle proof + prover batch inputs available — finalizeEthWithdrawal ready" };
}
