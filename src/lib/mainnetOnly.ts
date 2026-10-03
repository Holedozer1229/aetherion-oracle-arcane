/**
 * Mainnet-only policy — Ethereum L1 chainId 1, zkSync Era mainnet 324.
 * Refuses Sepolia, Hardhat, Cardona, and other test/dev chains for treasure ops.
 */

import { ETHEREUM_RPC_DEFAULT, ZKSYNC_RPC_DEFAULT, ethereumRpc, zksyncRpc } from "./mainnetRpc";
import { ETHEREUM_MAINNET } from "./eipConformance";

export const ETHEREUM_MAINNET_CHAIN_ID = 1;
export const ZKSYNC_ERA_MAINNET_CHAIN_ID = 324;
export const MAINNET_ONLY_PATH = "/treasure/mainnet-only.json";

/** Chains explicitly refused for L1 treasure / bridge / inscription scripts. */
export const REFUSED_CHAIN_IDS: readonly number[] = [
  11155111, // Sepolia
  31337, // Hardhat / Anvil default
  5, // Goerli
  17000, // Holesky
  2442, // Polygon zkEVM Cardona
  280, // zkSync Sepolia
  300, // zkSync Sepolia (alt)
  421614, // Arbitrum Sepolia
  11155420, // Optimism Sepolia
];

export type MainnetOnlyPolicy = {
  kind: "mainnet-only-policy";
  version: "1.0.0";
  updatedAt: string;
  ethereum: {
    chainId: number;
    hexChainId: string;
    name: string;
    rpcDefault: string;
    explorer: string;
  };
  zksyncEra: {
    chainId: number;
    name: string;
    rpcDefault: string;
    explorer: string;
    note: string;
  };
  refusedChainIds: number[];
  genesis: {
    format: "eip-7949";
    file: string;
    chainId: number;
    note: string;
  };
  refused: {
    sepolia: true;
    hardhatLocalhost: true;
    proofLedgerAsL1: true;
  };
  honesty: {
    mainnetL1Only: true;
    noTestnetBroadcast: true;
    note: string;
  };
};

export function buildMainnetOnlyPolicy(now = new Date().toISOString()): MainnetOnlyPolicy {
  return {
    kind: "mainnet-only-policy",
    version: "1.0.0",
    updatedAt: now,
    ethereum: {
      chainId: ETHEREUM_MAINNET_CHAIN_ID,
      hexChainId: ETHEREUM_MAINNET.hexChainId,
      name: ETHEREUM_MAINNET.name,
      rpcDefault: ETHEREUM_RPC_DEFAULT,
      explorer: "https://etherscan.io",
    },
    zksyncEra: {
      chainId: ZKSYNC_ERA_MAINNET_CHAIN_ID,
      name: "zkSync Era Mainnet",
      rpcDefault: ZKSYNC_RPC_DEFAULT,
      explorer: "https://explorer.zksync.io",
      note: "L2 mainnet only — not sepolia.era.zksync.dev",
    },
    refusedChainIds: [...REFUSED_CHAIN_IDS],
    genesis: {
      format: "eip-7949",
      file: "/treasure/genesis-mainnet.json",
      chainId: 1,
      note: "Select Ethereum Mainnet in wallet — not Sepolia or Localhost (Hardhat)",
    },
    refused: {
      sepolia: true,
      hardhatLocalhost: true,
      proofLedgerAsL1: true,
    },
    honesty: {
      mainnetL1Only: true,
      noTestnetBroadcast: true,
      note: "Treasure inscriptions, bridge attestations, and spendable loot use Ethereum mainnet (1) only. Testnets cannot unlock 137 ETH proof-ledger.",
    },
  };
}

type ChainIdClient = { getChainId: () => Promise<number> };

export function isRefusedChainId(chainId: number): boolean {
  return chainId !== ETHEREUM_MAINNET_CHAIN_ID && REFUSED_CHAIN_IDS.includes(chainId);
}

export async function assertEthereumMainnet(client: ChainIdClient, label = "ETHEREUM_RPC"): Promise<void> {
  const chainId = await client.getChainId();
  if (chainId !== ETHEREUM_MAINNET_CHAIN_ID) {
    const hint = isRefusedChainId(chainId)
      ? " Sepolia/Hardhat/testnet detected."
      : "";
    throw new Error(
      `mainnet-only: ${label} returned chainId ${chainId} — expected Ethereum mainnet (${ETHEREUM_MAINNET_CHAIN_ID}).${hint} Use ${ETHEREUM_RPC_DEFAULT}`,
    );
  }
}

export async function assertZkSyncEraMainnet(client: ChainIdClient, label = "ZKSYNC_RPC"): Promise<void> {
  const chainId = await client.getChainId();
  if (chainId !== ZKSYNC_ERA_MAINNET_CHAIN_ID) {
    throw new Error(
      `mainnet-only: ${label} returned chainId ${chainId} — expected zkSync Era mainnet (${ZKSYNC_ERA_MAINNET_CHAIN_ID}). Use ${ZKSYNC_RPC_DEFAULT}`,
    );
  }
}

export function assertMainnetEnvChainId(): void {
  const raw = process.env.CHAIN_ID ?? process.env.VITE_CHAIN_ID;
  if (!raw) return;
  const id = Number(raw);
  if (!Number.isFinite(id) || id !== ETHEREUM_MAINNET_CHAIN_ID) {
    throw new Error(
      `mainnet-only: CHAIN_ID=${raw} — treasure scripts require Ethereum mainnet (${ETHEREUM_MAINNET_CHAIN_ID})`,
    );
  }
}

export function mainnetRpcUrls(): { ethereum: string; zksync: string } {
  return { ethereum: ethereumRpc(), zksync: zksyncRpc() };
}
