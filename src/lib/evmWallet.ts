/**
 * Lightweight EIP-1193 helpers for MetaMask / Rainbow (injected).
 * Provider resolution delegates to walletConnect (MetaMask SDK + injected fallback).
 */

import type { EvmChainDef } from "@/lib/bridgeNetworks";
import { URUU_TOKEN } from "@/lib/bridgeNetworks";
import {
  connectWallet,
  detectWalletLabel,
  getActiveProvider,
  switchOrAddChain as walletSwitchOrAddChain,
} from "@/lib/walletConnect";

export type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] | object }) => Promise<unknown>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
  isMetaMask?: boolean;
  isRainbow?: boolean;
};

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

export function getInjectedProvider(): EthereumProvider | null {
  return getActiveProvider();
}

export function detectWalletName(provider: EthereumProvider | null): string {
  return detectWalletLabel(provider);
}

export async function connectEvmWallet(): Promise<string> {
  return connectWallet();
}

export async function getEvmChainId(): Promise<number | null> {
  const eth = getInjectedProvider();
  if (!eth) return null;
  const hex = (await eth.request({ method: "eth_chainId" })) as string;
  return Number.parseInt(hex, 16);
}

export async function switchOrAddChain(chain: EvmChainDef): Promise<void> {
  return walletSwitchOrAddChain(chain);
}

export async function watchUruuToken(): Promise<boolean> {
  const eth = getInjectedProvider();
  if (!eth) throw new Error("No wallet");
  const ok = await eth.request({
    method: "wallet_watchAsset",
    params: {
      type: "ERC20",
      options: {
        address: URUU_TOKEN.address,
        symbol: URUU_TOKEN.symbol,
        decimals: URUU_TOKEN.decimals,
        image: URUU_TOKEN.image,
      },
    },
  });
  return Boolean(ok);
}

export async function getNativeBalance(address: string): Promise<bigint> {
  const eth = getInjectedProvider();
  if (!eth) return 0n;
  const hex = (await eth.request({
    method: "eth_getBalance",
    params: [address, "latest"],
  })) as string;
  return BigInt(hex);
}

export async function getErc20Balance(token: string, owner: string): Promise<bigint> {
  const eth = getInjectedProvider();
  if (!eth) return 0n;
  // balanceOf(address) selector 0x70a08231 + padded address
  const data = `0x70a08231000000000000000000000000${owner.slice(2).toLowerCase()}`;
  const hex = (await eth.request({
    method: "eth_call",
    params: [{ to: token, data }, "latest"],
  })) as string;
  if (!hex || hex === "0x") return 0n;
  return BigInt(hex);
}

export function formatEth(wei: bigint, digits = 4): string {
  const whole = wei / 10n ** 18n;
  const frac = wei % 10n ** 18n;
  const fracStr = frac.toString().padStart(18, "0").slice(0, digits);
  return `${whole.toString()}.${fracStr}`;
}
