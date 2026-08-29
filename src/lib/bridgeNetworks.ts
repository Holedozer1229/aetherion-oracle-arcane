/**
 * Bridge network catalog: zkEVM ↔ Solana.
 * Default console mode is Mainnet lattice (zkSync Era 324 + Polygon zkEVM 1101).
 * Faucet lab (Cardona + zkSync Sepolia + Solana Devnet) for dry-runs.
 */

import { URUU_ADDRESS, URUU_CHAIN_ID, URUU_EXPLORER, URUU_TICK } from "@/lib/uruu";

export type BridgeMode = "mainnet" | "faucet-lab";

/** Default console mode — live zkSync Era + Polygon zkEVM mainnet. */
export const DEFAULT_BRIDGE_MODE: BridgeMode = "mainnet";

export function parseBridgeMode(raw: string | null | undefined): BridgeMode {
  if (raw === "mainnet") return "mainnet";
  if (raw === "faucet-lab" || raw === "faucet" || raw === "lab") return "faucet-lab";
  return DEFAULT_BRIDGE_MODE;
}

export type EvmChainDef = {
  chainId: number;
  hexChainId: `0x${string}`;
  name: string;
  nativeCurrency: { name: string; symbol: string; decimals: number };
  rpcUrls: string[];
  blockExplorerUrls: string[];
  faucetUrl?: string;
  faucetLabel?: string;
};

export type SolanaLeg = {
  cluster: "mainnet-beta" | "devnet";
  label: string;
  rpc: string;
  explorerCluster: string;
  faucetUrl?: string;
  faucetLabel?: string;
  /** Live fair_lattice program is deployed on this cluster today. */
  programLive: boolean;
};

export const ZKSYNC_ERA_MAINNET: EvmChainDef = {
  chainId: URUU_CHAIN_ID,
  hexChainId: "0x144",
  name: "zkSync Era",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["https://mainnet.era.zksync.io"],
  blockExplorerUrls: ["https://explorer.zksync.io"],
};

/** Polygon zkEVM mainnet — SphinxOS knight / attestation surface. */
export const POLYGON_ZKEVM_MAINNET: EvmChainDef = {
  chainId: 1101,
  hexChainId: "0x44d",
  name: "Polygon zkEVM",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["https://zkevm-rpc.com"],
  blockExplorerUrls: ["https://zkevm.polygonscan.com"],
};

export const POLYGON_ZKEVM_CARDONA: EvmChainDef = {
  chainId: 2442,
  hexChainId: "0x98a",
  name: "Polygon zkEVM Cardona",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["https://rpc.cardona.zkevm-rpc.com"],
  blockExplorerUrls: ["https://cardona-zkevm.polygonscan.com"],
  faucetUrl: "https://faucet.polygon.technology/",
  faucetLabel: "Polygon faucet (Cardona)",
};

export const ZKSYNC_SEPOLIA: EvmChainDef = {
  chainId: 300,
  hexChainId: "0x12c",
  name: "zkSync Sepolia",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["https://sepolia.era.zksync.dev"],
  blockExplorerUrls: ["https://sepolia.explorer.zksync.io"],
  faucetUrl: "https://faucet.quicknode.com/zksync/sepolia",
  faucetLabel: "zkSync Sepolia faucet",
};

export const SOLANA_MAINNET: SolanaLeg = {
  cluster: "mainnet-beta",
  label: "Solana Mainnet",
  rpc: "https://api.mainnet-beta.solana.com",
  explorerCluster: "",
  programLive: false,
};

export const SOLANA_DEVNET: SolanaLeg = {
  cluster: "devnet",
  label: "Solana Devnet",
  rpc: "https://api.devnet.solana.com",
  explorerCluster: "?cluster=devnet",
  faucetUrl: "https://faucet.solana.com/",
  faucetLabel: "Solana Devnet faucet",
  programLive: true,
};

export type BridgeProfile = {
  mode: BridgeMode;
  title: string;
  blurb: string;
  /** Primary EVM leg for URUU / wrap source. */
  source: EvmChainDef;
  /** Secondary zkEVM surface (Sphinx knight / verification). */
  zkevm: EvmChainDef;
  solana: SolanaLeg;
  uruuAddress: string | null;
  uruuExplorer: string | null;
  wrapLive: boolean;
};

export const BRIDGE_PROFILES: Record<BridgeMode, BridgeProfile> = {
  "faucet-lab": {
    mode: "faucet-lab",
    title: "Faucet lab",
    blurb:
      "Default SphinxOS path: fund zkSync Sepolia + Polygon zkEVM Cardona + Solana Devnet from public faucets, connect MetaMask/Rainbow, then exercise the live fair_lattice program on Devnet.",
    source: ZKSYNC_SEPOLIA,
    zkevm: POLYGON_ZKEVM_CARDONA,
    solana: SOLANA_DEVNET,
    uruuAddress: null,
    uruuExplorer: null,
    wrapLive: false,
  },
  mainnet: {
    mode: "mainnet",
    title: "Mainnet lattice",
    blurb:
      "Engage zkEVM mainnet: connect MetaMask or Rainbow on zkSync Era (324) for live URUU, switch to Polygon zkEVM (1101) for SphinxOS attestation. Use Faucet lab to dry-run on Sepolia/Cardona + Solana Devnet.",
    source: ZKSYNC_ERA_MAINNET,
    zkevm: POLYGON_ZKEVM_MAINNET,
    solana: SOLANA_MAINNET,
    uruuAddress: URUU_ADDRESS,
    uruuExplorer: URUU_EXPLORER,
    wrapLive: false,
  },
};

export const URUU_TOKEN = {
  address: URUU_ADDRESS,
  symbol: URUU_TICK,
  decimals: 18,
  image: "https://www.excaliburcrypto.com/unicornos-logo-192.png",
};

export function allFaucets(profile: BridgeProfile) {
  const list: { label: string; url: string; leg: string }[] = [];
  if (profile.source.faucetUrl) {
    list.push({ label: profile.source.faucetLabel ?? "Source faucet", url: profile.source.faucetUrl, leg: profile.source.name });
  }
  if (profile.zkevm.faucetUrl) {
    list.push({ label: profile.zkevm.faucetLabel ?? "zkEVM faucet", url: profile.zkevm.faucetUrl, leg: profile.zkevm.name });
  }
  if (profile.solana.faucetUrl) {
    list.push({ label: profile.solana.faucetLabel ?? "Solana faucet", url: profile.solana.faucetUrl, leg: profile.solana.label });
  }
  return list;
}
