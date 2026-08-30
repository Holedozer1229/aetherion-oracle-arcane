/**
 * Full mainnet atlas — own wallets, our contracts, third-party rails,
 * and the profit flow to optimize. Honest about what is deployed.
 */

import { TREASURE_VAULT } from "./pirateTreasureFunding";
import { SKYNT_SOURCE_WALLET as SKYNT_PORTFOLIO_EVM } from "./zkStarknetClaim";
import { FLYWHEEL_BERTH } from "./unchartedDustFlywheel";
import { URUU_ADDRESS } from "./uruu";
import {
  CREATE2_FACTORY,
  SOLANA_DEPLOY_WALLET,
  SOLANA_DERIVED_EVM,
} from "./liveMainnetLedger";
import { WORMHOLE_TOKEN_BRIDGE_ETH } from "./bootySolSwap";
import { ZKSYNC_L1_DIAMOND } from "./vacuumWatch";
import { CREATE2_FACTORY as EXCAL_FACTORY, EXCAL_CREATE2_PREDICTED, EXCAL_PASTE_18, opReturnLast20 } from "./eip7949Excal";
import { UMBRELLA_CREATE2_PREDICTED, UMBRELLA_SALT_SHORT } from "./umbrellaBackstop";

export const ATLAS_PATH = "/treasure/contract-atlas.json";
export const CAMELOT_SCAVENGER = "0xd8b934580fcE35a11B58C6D73aDee468a2833fa8";
export const SOLANA_FAIR_LATTICE = "ALe6YqHU3rwxw8FQhmSRjdK9sxMLqbDd9zyRVNmTymo6";

export type AtlasKind =
  | "own_eoa"
  | "own_code"
  | "own_predicted"
  | "own_token_live"
  | "third_party"
  | "ledger_only"
  | "not_deployed";

export type AtlasNode = {
  id: string;
  label: string;
  address: string;
  chain: string;
  chainId: number;
  kind: AtlasKind;
  deployed: boolean;
  role: string;
  explorer: string;
};

export type ProfitEdge = {
  from: string;
  to: string;
  action: string;
  gatedBy: string;
  live: boolean;
};

export type OptimizeStep = {
  rank: number;
  id: string;
  title: string;
  why: string;
  unlocks: string;
};

export type ContractAtlas = {
  kind: "contract-atlas";
  version: "1.0.0";
  updatedAt: string;
  nodes: AtlasNode[];
  profitFlow: ProfitEdge[];
  optimize: OptimizeStep[];
  honesty: {
    ourDeployedContracts: number;
    predictedEmptyBerth: true;
    solanaProgramPending: true;
    ghostGalleonNotAnAddress: true;
    note: string;
  };
  note: string;
};

function etherscan(addr: string, chain: "eth" | "zksync" | "base" | "sol"): string {
  if (chain === "zksync") return `https://explorer.zksync.io/address/${addr}`;
  if (chain === "base") return `https://basescan.org/address/${addr}`;
  if (chain === "sol") return `https://solscan.io/account/${addr}`;
  return `https://etherscan.io/address/${addr}`;
}

export function atlasNodes(): AtlasNode[] {
  return [
    {
      id: "vault",
      label: "Treasure vault",
      address: TREASURE_VAULT,
      chain: "ethereum",
      chainId: 1,
      kind: "own_eoa",
      deployed: false,
      role: "EOA sink / leftover on L1+zk+Base",
      explorer: etherscan(TREASURE_VAULT, "eth"),
    },
    {
      id: "skynt",
      label: "SKYNT portfolio",
      address: SKYNT_PORTFOLIO_EVM,
      chain: "ethereum",
      chainId: 1,
      kind: "own_code",
      deployed: true,
      role: "L1 dust + USDC; has bytecode (not a plain EOA)",
      explorer: etherscan(SKYNT_PORTFOLIO_EVM, "eth"),
    },
    {
      id: "operator",
      label: "Solana-derived operator",
      address: SOLANA_DERIVED_EVM,
      chain: "ethereum",
      chainId: 1,
      kind: "own_eoa",
      deployed: false,
      role: "Broadcast signer if key loaded — 0 L1 ETH",
      explorer: etherscan(SOLANA_DERIVED_EVM, "eth"),
    },
    {
      id: "berth",
      label: "CREATE2 liquidity berth",
      address: FLYWHEEL_BERTH,
      chain: "ethereum",
      chainId: 1,
      kind: "own_predicted",
      deployed: false,
      role: "Empty predicted berth — no code, 0 ETH",
      explorer: etherscan(FLYWHEEL_BERTH, "eth"),
    },
    {
      id: "scavenger",
      label: "CamelotScavenger (EXCAL) CREATE2",
      address: EXCAL_CREATE2_PREDICTED,
      chain: "ethereum",
      chainId: 1,
      kind: "own_predicted",
      deployed: false,
      role: `CREATE2 ${EXCAL_FACTORY.slice(0, 8)}… salt 0x7c2bac1d · paste ${EXCAL_PASTE_18} is 18-byte tail · OP_RETURN ${opReturnLast20().slice(0, 10)}…`,
      explorer: etherscan(EXCAL_CREATE2_PREDICTED, "eth"),
    },
    {
      id: "umbrella",
      label: "Umbrella backstop CREATE2",
      address: UMBRELLA_CREATE2_PREDICTED,
      chain: "ethereum",
      chainId: 1,
      kind: "own_predicted",
      deployed: false,
      role: `Own recovery hierarchy · salt ${UMBRELLA_SALT_SHORT} · pays only ETH it holds`,
      explorer: etherscan(UMBRELLA_CREATE2_PREDICTED, "eth"),
    },
    {
      id: "remix-shaped",
      label: "Posted EIP-7949 alloc 0xd8b934…",
      address: CAMELOT_SCAVENGER,
      chain: "ethereum",
      chainId: 1,
      kind: "ledger_only",
      deployed: false,
      role: "Posted CREATE2 counterfactual in genesis-mainnet.json. Live: no code, ~5.94 ETH. Not compiled CamelotScavenger. Do not sweep.",
      explorer: etherscan(CAMELOT_SCAVENGER, "eth"),
    },
    {
      id: "uruu",
      label: "URUU token",
      address: URUU_ADDRESS,
      chain: "zksync",
      chainId: 324,
      kind: "own_token_live",
      deployed: true,
      role: "Live ERC-20 on zkSync Era. Wrap/curve not live",
      explorer: etherscan(URUU_ADDRESS, "zksync"),
    },
    {
      id: "zk-vault",
      label: "Treasure vault (zkSync)",
      address: TREASURE_VAULT,
      chain: "zksync",
      chainId: 324,
      kind: "own_eoa",
      deployed: false,
      role: "Largest leftover well (~0.00666 ETH)",
      explorer: etherscan(TREASURE_VAULT, "zksync"),
    },
    {
      id: "sol-wallet",
      label: "Solana deploy wallet",
      address: SOLANA_DEPLOY_WALLET,
      chain: "solana",
      chainId: 101,
      kind: "own_eoa",
      deployed: false,
      role: "0 SOL — cannot deploy fair_lattice",
      explorer: etherscan(SOLANA_DEPLOY_WALLET, "sol"),
    },
    {
      id: "sol-program",
      label: "fair_lattice program",
      address: SOLANA_FAIR_LATTICE,
      chain: "solana",
      chainId: 101,
      kind: "not_deployed",
      deployed: false,
      role: "pending_wallet_fund — program id reserved, not live",
      explorer: etherscan(SOLANA_FAIR_LATTICE, "sol"),
    },
    {
      id: "create2",
      label: "Arachnid CREATE2 factory",
      address: CREATE2_FACTORY,
      chain: "ethereum",
      chainId: 1,
      kind: "third_party",
      deployed: true,
      role: "Public factory used to predict the berth",
      explorer: etherscan(CREATE2_FACTORY, "eth"),
    },
    {
      id: "zksync-diamond",
      label: "zkSync Era L1 diamond",
      address: ZKSYNC_L1_DIAMOND,
      chain: "ethereum",
      chainId: 1,
      kind: "third_party",
      deployed: true,
      role: "finalizeEthWithdrawal target",
      explorer: etherscan(ZKSYNC_L1_DIAMOND, "eth"),
    },
    {
      id: "wormhole-bridge",
      label: "Wormhole Token Bridge",
      address: WORMHOLE_TOKEN_BRIDGE_ETH,
      chain: "ethereum",
      chainId: 1,
      kind: "third_party",
      deployed: true,
      role: "Portal — no own unredeemed VAAs",
      explorer: etherscan(WORMHOLE_TOKEN_BRIDGE_ETH, "eth"),
    },
    {
      id: "ghost",
      label: "137 ETH ghost galleon",
      address: "ledger-only",
      chain: "proof-ledger",
      chainId: 0,
      kind: "ledger_only",
      deployed: false,
      role: "SKYNT / treasure proofs — not an L1 balance",
      explorer: "/treasure/booty-manifest.json",
    },
  ];
}

export function profitFlow(): ProfitEdge[] {
  return [
    { from: "zk-vault", to: "operator", action: "L2 withdraw leftover if vault key", gatedBy: "TREASURE_BRIDGE_PRIVATE_KEY + leftover > fee", live: false },
    { from: "skynt", to: "operator", action: "Sweep L1 native + USDC", gatedBy: "key that controls 0x5592…", live: false },
    { from: "vault", to: "operator", action: "Sweep L1 dust", gatedBy: "vault key", live: false },
    { from: "operator", to: "operator", action: "Keep 15% gas tank", gatedBy: "something to sweep", live: false },
    { from: "operator", to: "umbrella", action: "CREATE2-dock Umbrella backstop", gatedBy: "operator L1 gas + UMBRELLA_LIVE", live: false },
    { from: "operator", to: "scavenger", action: "CREATE2-dock CamelotScavenger EXCAL", gatedBy: "operator L1 gas + EXCAL_LIVE", live: false },
    { from: "operator", to: "berth", action: "Wrap 85% to WETH and dock empty berth", gatedBy: "CREATE2 deploy + L1 gas — after EXCAL", live: false },
    { from: "berth", to: "berth", action: "Compound documented liquidity", gatedBy: "berth must have code", live: false },
    { from: "ghost", to: "sol-program", action: "Bridge 137 ETH → SOL deploy", gatedBy: "137 ETH is not on L1", live: false },
    { from: "wormhole-bridge", to: "operator", action: "Redeem own VAAs", gatedBy: "own unredeemed (none)", live: false },
  ];
}

export function optimizeSteps(): OptimizeStep[] {
  return [
    {
      rank: 1,
      id: "unblock-broadcast",
      title: "Unblock the operator",
      why: "0xf8F3… has 0 L1 ETH and TREASURE_BRIDGE_PRIVATE_KEY is unset. Nothing can sweep, withdraw, or dock.",
      unlocks: "Every later step. Fund ~0.01 ETH on the operator or load the vault key as an env secret.",
    },
    {
      rank: 2,
      id: "sweep-zksync",
      title: "Withdraw zkSync vault leftover first",
      why: "Largest real well (~0.00666 ETH). One-shot stock, not a wage.",
      unlocks: "L1 gas tank seed after finalize.",
    },
    {
      rank: 3,
      id: "sweep-skynt-l1",
      title: "Sweep SKYNT L1 native + USDC",
      why: "~0.00016 ETH + ~0.81 USDC already on L1. SKYNT has bytecode — need the controlling key, not just the Solana seed.",
      unlocks: "Adds to the same one-shot pile.",
    },
    {
      rank: 4,
      id: "sweep-base",
      title: "Sweep Base crumbs",
      why: "Vault + SKYNT hold micro ETH on Base. Only after L1 gas exists.",
      unlocks: "Tiny add-on; do not spend more in gas than the crumb.",
    },
    {
      rank: 5,
      id: "dock-umbrella",
      title: "CREATE2-dock Umbrella backstop before inventing insurance",
      why: "Pays only ETH the contract holds. Official path is zkSync native finalize of own leftover. Does not mint 137 ETH or sweep stranger VAAs.",
      unlocks: "Own merkle claim + injectLiquidity once funded.",
    },
    {
      rank: 6,
      id: "dock-excal",
      title: "CREATE2-dock CamelotScavenger EXCAL before the empty berth",
      why: "Arachnid factory is live. Salt 0x7c2bac1d. Posted 0xd08b80… is an 18-byte OP_RETURN tail, not the CREATE2 result. Need operator gas.",
      unlocks: "Live ERC-20 EXCAL + genesis attestation views.",
    },
    {
      rank: 7,
      id: "dock-berth",
      title: "CREATE2-dock the empty WETH berth only after the tank is filled",
      why: "0xc1FDAd… is empty and has no code. Deploying first burns the pile.",
      unlocks: "Documented WETH sink for the 85% compound cut.",
    },
    {
      rank: 8,
      id: "skip-empty-rails",
      title: "Do not chase empty rails",
      why: "Wormhole own ops = 0. Solana program not deployed. 137 ETH is ledger-only. Phantom dust is not profit.",
      unlocks: "Stops wasting cycles on inventory_only theater.",
    },
  ];
}

export function buildContractAtlas(input: { updatedAt?: string; liveDeployed?: Record<string, boolean> } = {}): ContractAtlas {
  const nodes = atlasNodes().map((n) => {
    const live = input.liveDeployed?.[n.id];
    if (live == null) return n;
    return { ...n, deployed: live, kind: live && n.kind === "own_predicted" ? "own_code" : n.kind };
  });
  const ourLive = nodes.filter((n) => n.deployed && (n.kind === "own_code" || n.kind === "own_token_live")).length;
  return {
    kind: "contract-atlas",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    nodes,
    profitFlow: profitFlow(),
    optimize: optimizeSteps(),
    honesty: {
      ourDeployedContracts: ourLive,
      predictedEmptyBerth: true,
      solanaProgramPending: true,
      ghostGalleonNotAnAddress: true,
      note: "URUU is the only documented live token we issued. The CREATE2 berth and fair_lattice are not deployed. 137 ETH is not an address.",
    },
    note: "Optimize the bottleneck first: operator gas / vault key. Then sweep the zkSync well. Do not dock an empty berth.",
  };
}

export function serializeContractAtlas(atlas: ContractAtlas): string {
  return `${JSON.stringify(atlas, null, 2)}\n`;
}
