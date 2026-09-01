/**
 * Treasure vault registry — legacy vault (read-only dust) vs active vault (new operations).
 * Private keys never appear in committed artifacts.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { privateKeyToAccount } from "viem/accounts";
import { LEGACY_TREASURE_VAULT } from "./pirateTreasureFunding";

export const VAULT_REGISTRY_PATH = "/treasure/vault-registry.json";

export type VaultEntry = {
  role: "legacy" | "active";
  address: `0x${string}`;
  label: string;
  createdAt: string;
  note: string;
  /** Masked key hint only — never full private key */
  keyHint?: string;
};

export type VaultRegistry = {
  kind: "vault-registry";
  version: "1.0.0";
  updatedAt: string;
  legacy: VaultEntry;
  active: VaultEntry;
  honesty: {
    legacyKeyAbsent: boolean;
    legacyDustUnreachableWithoutKey: boolean;
    activeStartsEmpty: boolean;
    note: string;
  };
};

export function maskPrivateKey(privateKey: string): string {
  const pk = privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`;
  if (pk.length < 12) return "0x…";
  return `${pk.slice(0, 6)}…${pk.slice(-4)}`;
}

export function addressFromPrivateKey(privateKey: string): `0x${string}` {
  const pk = (privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`) as `0x${string}`;
  return privateKeyToAccount(pk).address;
}

/** Resolve active vault: VAULT_EOA env → key-derived address → legacy fallback. */
export function resolveActiveVaultAddress(
  env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {},
): `0x${string}` {
  const explicit = env.VAULT_EOA?.trim();
  if (explicit && /^0x[a-fA-F0-9]{40}$/.test(explicit)) {
    return explicit as `0x${string}`;
  }
  const pk = env.TREASURE_BRIDGE_PRIVATE_KEY ?? env.PRIVATE_KEY;
  if (pk) {
    try {
      return addressFromPrivateKey(pk);
    } catch {
      /* fall through */
    }
  }
  return LEGACY_TREASURE_VAULT as `0x${string}`;
}

export function buildVaultRegistry(input: {
  activeAddress: `0x${string}`;
  activeCreatedAt?: string;
  activeKeyHint?: string;
  updatedAt?: string;
}): VaultRegistry {
  const now = input.updatedAt ?? new Date().toISOString();
  return {
    kind: "vault-registry",
    version: "1.0.0",
    updatedAt: now,
    legacy: {
      role: "legacy",
      address: LEGACY_TREASURE_VAULT as `0x${string}`,
      label: "Legacy treasure vault (zkSync dust — key absent)",
      createdAt: "2026-01-01T00:00:00.000Z",
      note: "0xc5a47…cb20 holds ~0.006665 ETH on zkSync. Cannot withdraw without original TREASURE_BRIDGE_PRIVATE_KEY.",
    },
    active: {
      role: "active",
      address: input.activeAddress,
      label: "Active treasure vault (new operations)",
      createdAt: input.activeCreatedAt ?? now,
      note: "Fund this vault with L1 ETH for gas. Collection rails target this address.",
      ...(input.activeKeyHint ? { keyHint: input.activeKeyHint } : {}),
    },
    honesty: {
      legacyKeyAbsent: true,
      legacyDustUnreachableWithoutKey: true,
      activeStartsEmpty: true,
      note: "New vault starts empty. Old vault dust stays on legacy EOA until original key is restored.",
    },
  };
}

export function loadVaultRegistry(root: string): VaultRegistry | null {
  const path = join(root, "public", VAULT_REGISTRY_PATH.replace(/^\//, ""));
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as VaultRegistry;
  } catch {
    return null;
  }
}

export function serializeVaultRegistry(registry: VaultRegistry): string {
  return `${JSON.stringify(registry, null, 2)}\n`;
}
