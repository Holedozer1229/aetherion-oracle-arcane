/**
 * Client-side burner wallet — viem ephemeral key.
 * Session-only by default. Never sent to the server. Not a vault key.
 */

import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

export const BURNER_STORAGE_KEY = "aetherion.burner.v1";

export type BurnerWallet = {
  address: `0x${string}`;
  /** Present only in the same tab session after create/reveal. Never logged. */
  privateKey?: `0x${string}`;
  source: "session" | "fresh";
};

export function isBurnerAddress(value: string | null | undefined): boolean {
  return !!value && /^0x[a-fA-F0-9]{40}$/.test(value);
}

export function readBurnerAddress(): `0x${string}` | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(BURNER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { address?: string };
    return isBurnerAddress(parsed.address) ? (parsed.address as `0x${string}`) : null;
  } catch {
    return null;
  }
}

export function createBurnerWallet(): BurnerWallet {
  const privateKey = generatePrivateKey();
  const account = privateKeyToAccount(privateKey);
  if (typeof sessionStorage !== "undefined") {
    sessionStorage.setItem(BURNER_STORAGE_KEY, JSON.stringify({ address: account.address }));
  }
  return { address: account.address, privateKey, source: "fresh" };
}

export function clearBurnerWallet(): void {
  if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(BURNER_STORAGE_KEY);
}

export function loadOrCreateBurner(): BurnerWallet {
  const existing = readBurnerAddress();
  if (existing) return { address: existing, source: "session" };
  return createBurnerWallet();
}
