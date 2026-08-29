/**
 * Booty ETH → SOL swap plan — 137 ETH canonical booty via Wormhole + Jupiter.
 * FAIL-CLOSED: requires on-chain ETH + TREASURE_BRIDGE_PRIVATE_KEY for broadcast.
 */

import { encodeFunctionData, type Hex } from "viem";
import {
  CANONICAL_BOOTY_ETH,
  ETH_USD_ORACLE,
  MAINNET_SOL_BUDGET,
  SOL_USD_ORACLE,
  TREASURE_VAULT,
  solBudgetFromEthBooty,
} from "./pirateTreasureFunding";

/** Wormhole Token Bridge on Ethereum mainnet. */
export const WORMHOLE_TOKEN_BRIDGE_ETH = "0x3ee18B2214AFF97000D974cf647E7C347E8fa585" as const;

/** Wormhole chain id for Solana. */
export const WORMHOLE_SOLANA_CHAIN_ID = 1;

/** Wormhole chain id for Ethereum (VAA API). */
export const WORMHOLE_ETHEREUM_CHAIN_ID = 2;

/** Reserve gas on L1 before bridging (wei). */
export const L1_GAS_RESERVE_WEI = 500_000_000_000_000n; // 0.0005 ETH

export const WRAP_AND_TRANSFER_ETH_ABI = [
  {
    type: "function",
    name: "wrapAndTransferETH",
    stateMutability: "payable",
    inputs: [
      { name: "recipientChain", type: "uint16" },
      { name: "recipient", type: "bytes32" },
      { name: "arbiterFee", type: "uint256" },
      { name: "nonce", type: "uint32" },
    ],
    outputs: [{ name: "sequence", type: "uint64" }],
  },
] as const;

export type ChainBalances = {
  ethereumWei: bigint;
  zksyncWei: bigint;
};

export type BootySolSwapPlan = {
  vault: string;
  solanaRecipient: string;
  canonicalEthBooty: number;
  targetSol: number;
  oracleEthUsd: number;
  oracleSolUsd: number;
  balances: ChainBalances;
  spendableL1Wei: bigint;
  spendableZkWei: bigint;
  bridgeableWei: bigint;
  bridgeableEth: number;
  blockers: string[];
  steps: string[];
  wormhole: {
    tokenBridge: string;
    recipientChain: number;
    recipientBytes32: Hex | null;
  };
};

/** Convert 32-byte Solana pubkey to Wormhole bytes32 recipient (no left-pad beyond 32 bytes). */
export function solanaPubkeyToBytes32(pubkeyBytes: Uint8Array): Hex {
  if (pubkeyBytes.length !== 32) {
    throw new Error(`Solana pubkey must be 32 bytes, got ${pubkeyBytes.length}`);
  }
  const hex = [...pubkeyBytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `0x${hex}` as Hex;
}

export function encodeWrapAndTransferEth(input: {
  recipientChain?: number;
  recipient: Hex;
  arbiterFee?: bigint;
  nonce?: number;
}): Hex {
  return encodeFunctionData({
    abi: WRAP_AND_TRANSFER_ETH_ABI,
    functionName: "wrapAndTransferETH",
    args: [
      input.recipientChain ?? WORMHOLE_SOLANA_CHAIN_ID,
      input.recipient,
      input.arbiterFee ?? 0n,
      input.nonce ?? Math.floor(Date.now() / 1000),
    ],
  });
}

export function computeSpendableL1(ethereumWei: bigint, reserveWei = L1_GAS_RESERVE_WEI): bigint {
  return ethereumWei > reserveWei ? ethereumWei - reserveWei : 0n;
}

export function ethWeiToSolEstimate(ethWei: bigint, ethUsd = ETH_USD_ORACLE, solUsd = SOL_USD_ORACLE): number {
  const eth = Number(ethWei) / 1e18;
  return (eth * ethUsd) / solUsd;
}

export function buildBootySolSwapPlan(
  balances: ChainBalances,
  solanaRecipient: string,
  recipientBytes32: Hex | null,
  canonicalEthBooty = CANONICAL_BOOTY_ETH,
): BootySolSwapPlan {
  const blockers: string[] = [];
  const spendableL1Wei = computeSpendableL1(balances.ethereumWei);
  const spendableZkWei = balances.zksyncWei;
  const bridgeableWei = spendableL1Wei;
  const bridgeableEth = Number(bridgeableWei) / 1e18;
  const targetSol = solBudgetFromEthBooty(canonicalEthBooty);

  const steps = [
    "Claim zkStarknet / Wormhole micro-claim to release ETH to vault (npm run claim:zkstarknet)",
    "If ETH on zkSync Era: npm run claim:withdrawal (L2 withdraw + L1 merkle claim)",
    `Wormhole wrapAndTransferETH → Solana ${solanaRecipient}`,
    "Redeem VAA on Solana (Portal or npm run swap:booty redeem)",
    "Jupiter swap WETH → native SOL on Solana",
    "npm run booty:mainnet",
  ];

  if (!solanaRecipient) blockers.push("Solana deploy wallet address required.");
  if (!recipientBytes32) blockers.push("Invalid Solana recipient — cannot encode Wormhole bytes32.");
  if (bridgeableWei === 0n && spendableZkWei === 0n) {
    blockers.push(
      `No spendable on-chain ETH (L1 ${bridgeableEth.toFixed(6)} ETH, zkSync ${(Number(spendableZkWei) / 1e18).toFixed(6)} ETH). Proofs reference ${canonicalEthBooty} ETH intent only.`,
    );
  }
  if (bridgeableEth < canonicalEthBooty * 0.99) {
    blockers.push(
      `On-chain bridgeable ${bridgeableEth.toFixed(4)} ETH vs canonical ${canonicalEthBooty} ETH — claim/deposit required before full swap.`,
    );
  }

  return {
    vault: TREASURE_VAULT,
    solanaRecipient,
    canonicalEthBooty,
    targetSol,
    oracleEthUsd: ETH_USD_ORACLE,
    oracleSolUsd: SOL_USD_ORACLE,
    balances,
    spendableL1Wei,
    spendableZkWei,
    bridgeableWei,
    bridgeableEth,
    blockers,
    steps,
    wormhole: {
      tokenBridge: WORMHOLE_TOKEN_BRIDGE_ETH,
      recipientChain: WORMHOLE_SOLANA_CHAIN_ID,
      recipientBytes32,
    },
  };
}

export const FULL_SCALE_SOL_TARGET = MAINNET_SOL_BUDGET;
