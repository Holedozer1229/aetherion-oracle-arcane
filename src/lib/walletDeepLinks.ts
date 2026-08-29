/**
 * Mobile / desktop deep links for MetaMask and Rainbow.
 * Prefer native SDK (window.ethereum) when injected; fall back to these URIs.
 */

import { SITE_ORIGIN as FALLBACK_ORIGIN } from "@/lib/site";

const SITE_ORIGIN =
  typeof window !== "undefined" ? window.location.origin : FALLBACK_ORIGIN;

/** Path that opens the SphinxOS bridge console (faucet lab by default). */
export const BRIDGE_PATH = "/bridge?mode=faucet-lab";

export function dappAbsoluteUrl(path = BRIDGE_PATH): string {
  const base = SITE_ORIGIN.replace(/\/$/, "");
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${base}${p}`;
}

/** MetaMask mobile deep link → open this dapp in-app browser. */
export function metamaskDappLink(path = BRIDGE_PATH): string {
  // metamask.app.link/dapp/<host><path> — no https:// in the host segment
  const url = new URL(dappAbsoluteUrl(path));
  return `https://metamask.app.link/dapp/${url.host}${url.pathname}${url.search}`;
}

/** Rainbow Wallet deep link → open dapp. */
export function rainbowDappLink(path = BRIDGE_PATH): string {
  const target = encodeURIComponent(dappAbsoluteUrl(path));
  return `https://rainbow.me/dapp?url=${target}`;
}

/** Rainbow alternate scheme used by some mobile clients. */
export function rainbowAppLink(path = BRIDGE_PATH): string {
  const target = encodeURIComponent(dappAbsoluteUrl(path));
  return `https://rnbwapp.com/dapp?url=${target}`;
}

export type WalletDeepLink = {
  id: "metamask" | "rainbow";
  label: string;
  href: string;
  hint: string;
};

export function bridgeWalletDeepLinks(path = BRIDGE_PATH): WalletDeepLink[] {
  return [
    {
      id: "metamask",
      label: "Open in MetaMask",
      href: metamaskDappLink(path),
      hint: "Mobile deep link · zkSync Era / zkEVM",
    },
    {
      id: "rainbow",
      label: "Open in Rainbow",
      href: rainbowDappLink(path),
      hint: "Mobile deep link · EIP-1193 wallet",
    },
  ];
}
