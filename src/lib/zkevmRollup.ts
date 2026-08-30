/**
 * Mainnet zkEVM rollup manifest — SphinxOS lattice across zkSync Era, Polygon zkEVM, Solana.
 * Served at /rollup/manifest.json for operators and smoke tests.
 */

import {
  BRIDGE_PROFILES,
  DEFAULT_BRIDGE_MODE,
  POLYGON_ZKEVM_MAINNET,
  ZKSYNC_ERA_MAINNET,
} from "@/lib/bridgeNetworks";
import {
  CANONICAL_BOOTY_ETH,
  MAINNET_SOL_BUDGET,
  TREASURE_VAULT,
} from "@/lib/pirateTreasureFunding";
import { URUU_ADDRESS, URUU_CHAIN_ID } from "@/lib/uruu";

export const ROLLUP_MANIFEST_PATH = "/rollup/manifest.json";
export const ROLLUP_COMMAND_CENTER = "/rollup";
export const ZKEVM_BRIDGE_PATH = "/bridge?mode=mainnet";

export type RollupLegStatus = "live" | "pending" | "calculator";

export type ZkevmRollupManifest = {
  name: string;
  version: string;
  generatedAt: string;
  siteUrl: string;
  commandCenter: string;
  bootyEth: number;
  treasureVault: string;
  solanaSolBudget: number;
  deployCommands: string[];
  zkevm: {
    mode: string;
    zkSyncEra: { chainId: number; rpc: string; status: RollupLegStatus };
    polygonZkEvm: { chainId: number; rpc: string; status: RollupLegStatus };
    uruu: { address: string; chainId: number; status: RollupLegStatus };
  };
  solana: {
    cluster: string;
    programId: string;
    status: RollupLegStatus;
  };
  b2b: {
    deliberationPath: string;
    verifyPath: string;
    status: RollupLegStatus;
  };
};

const MAINNET_PROFILE = BRIDGE_PROFILES[DEFAULT_BRIDGE_MODE];

export function buildZkevmRollupManifest(
  siteUrl = "https://www.excaliburcrypto.com",
  solanaStatus: RollupLegStatus = "pending",
): ZkevmRollupManifest {
  return {
    name: "sphinxos-zkevm-rollup",
    version: "1.0.0",
    generatedAt: new Date().toISOString(),
    siteUrl,
    commandCenter: ROLLUP_COMMAND_CENTER,
    bootyEth: CANONICAL_BOOTY_ETH,
    treasureVault: TREASURE_VAULT,
    solanaSolBudget: MAINNET_SOL_BUDGET,
    deployCommands: [
      "npm run mainnet",
      "npm run deploy:runbook",
      "npm run bridge:booty",
      "npm run claim:zkstarknet",
      "npm run claim:withdrawal",
      "npm run inject:booty",
      "npm run swap:booty",
      "npm run deploy:mainnet",
      "npm run booty:mainnet",
    ],
    zkevm: {
      mode: DEFAULT_BRIDGE_MODE,
      zkSyncEra: {
        chainId: ZKSYNC_ERA_MAINNET.chainId,
        rpc: ZKSYNC_ERA_MAINNET.rpcUrls[0],
        status: "live",
      },
      polygonZkEvm: {
        chainId: POLYGON_ZKEVM_MAINNET.chainId,
        rpc: POLYGON_ZKEVM_MAINNET.rpcUrls[0],
        status: "live",
      },
      uruu: {
        address: URUU_ADDRESS,
        chainId: URUU_CHAIN_ID,
        status: "live",
      },
    },
    solana: {
      cluster: MAINNET_PROFILE.solana.cluster,
      programId: "ALe6YqHU3rwxw8FQhmSRjdK9sxMLqbDd9zyRVNmTymo6",
      status: solanaStatus,
    },
    b2b: {
      deliberationPath: "/enterprise/deliberation",
      verifyPath: "/verify/deliberation",
      status: "live",
    },
  };
}

export const ZKEVM_ROLLUP_RUNBOOK_STEPS = [
  { step: 1, label: "Unit tests + build", command: "npm test && npm run build" },
  { step: 2, label: "E2E smoke", command: "npm run test:e2e" },
  { step: 3, label: "Mainnet operator dry-run", command: "npm run mainnet" },
  { step: 4, label: "zkEVM bridge verify", command: "curl -sf $SITE/bridge?mode=mainnet" },
  { step: 5, label: "Rollup manifest", command: "curl -sf $SITE/rollup/manifest.json" },
  { step: 6, label: "Solana mainnet program", command: "npm run booty:mainnet" },
  { step: 7, label: "Vercel production", command: "VERCEL_PRODUCTION=1 npm run deploy:runbook" },
] as const;
