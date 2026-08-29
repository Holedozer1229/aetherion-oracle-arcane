/**
 * Rainbow Wallet deep links — open this dapp in Rainbow without adding RainbowKit.
 * https://rainbow.me/dapp?url=…  (web / universal)
 * rainbow://dapp?url=…           (iOS / Android scheme)
 */

import { SITE_ORIGIN } from "./site";

export const RAINBOW_WEB = "https://rainbow.me/dapp";
export const RAINBOW_APP = "https://rnbwapp.com/dapp";
export const RAINBOW_SCHEME = "rainbow://dapp";

export function dappUrlForRainbow(path = "/"): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : SITE_ORIGIN.replace(/\/$/, "");
  return `${origin}${p}`;
}

export function rainbowDeepLink(path = "/", kind: "web" | "app" | "scheme" = "web"): string {
  const url = encodeURIComponent(dappUrlForRainbow(path));
  if (kind === "app") return `${RAINBOW_APP}?url=${url}`;
  if (kind === "scheme") return `${RAINBOW_SCHEME}?url=${url}`;
  return `${RAINBOW_WEB}?url=${url}`;
}

export type InjectedEthereum = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  isRainbow?: boolean;
};

export async function connectInjectedWallet(
  ethereum: InjectedEthereum | undefined,
): Promise<{ address: `0x${string}`; injected: "rainbow" | "injected" } | null> {
  if (!ethereum?.request) return null;
  const accounts = (await ethereum.request({ method: "eth_requestAccounts" })) as string[];
  const address = accounts?.[0];
  if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) return null;
  return {
    address: address as `0x${string}`,
    injected: ethereum.isRainbow ? "rainbow" : "injected",
  };
}
