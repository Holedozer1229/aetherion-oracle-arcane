/**
 * Generate a fresh EVM vault keypair — viem secp256k1.
 * Private key is written to .env locally only (never committed).
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generatePrivateKey } from "viem/accounts";
import {
  addressFromPrivateKey,
  buildVaultRegistry,
  maskPrivateKey,
  serializeVaultRegistry,
  type VaultRegistry,
} from "./vaultRegistry";

export type CreateVaultResult = {
  address: `0x${string}`;
  maskedKey: string;
  privateKey: `0x${string}`;
  envUpdated: boolean;
  registryPath: string;
  registry: VaultRegistry;
};

export type CreateVaultOptions = {
  root: string;
  /** When true, append/update .env with TREASURE_BRIDGE_PRIVATE_KEY and VAULT_EOA */
  writeEnv?: boolean;
  /** When true, write public/treasure/vault-registry.json */
  writeRegistry?: boolean;
  /** Inject deterministic key for tests */
  generateKey?: () => `0x${string}`;
};

const ENV_KEYS = ["TREASURE_BRIDGE_PRIVATE_KEY", "VAULT_EOA"] as const;

function upsertEnvLine(lines: string[], key: string, value: string): string[] {
  const prefix = `${key}=`;
  let found = false;
  const next = lines.map((line) => {
    if (line.startsWith(prefix) || line.startsWith(`${key} =`)) {
      found = true;
      return `${key}=${value}`;
    }
    return line;
  });
  if (!found) next.push(`${key}=${value}`);
  return next;
}

export function writeVaultEnv(root: string, privateKey: `0x${string}`, address: `0x${string}`): boolean {
  const envPath = join(root, ".env");
  const existing = existsSync(envPath) ? readFileSync(envPath, "utf8") : "";
  const lines = existing.length ? existing.replace(/\n$/, "").split("\n") : [];
  let updated = upsertEnvLine(lines, "TREASURE_BRIDGE_PRIVATE_KEY", privateKey);
  updated = upsertEnvLine(updated, "VAULT_EOA", address);
  writeFileSync(envPath, `${updated.join("\n")}\n`, { mode: 0o600 });
  return true;
}

export function createVault(options: CreateVaultOptions): CreateVaultResult {
  const generate = options.generateKey ?? generatePrivateKey;
  const privateKey = generate();
  const address = addressFromPrivateKey(privateKey);
  const maskedKey = maskPrivateKey(privateKey);
  const createdAt = new Date().toISOString();

  const registry = buildVaultRegistry({
    activeAddress: address,
    activeCreatedAt: createdAt,
    activeKeyHint: maskedKey,
    updatedAt: createdAt,
  });

  const registryRel = "public/treasure/vault-registry.json";
  const registryPath = join(options.root, registryRel);

  if (options.writeEnv !== false) {
    writeVaultEnv(options.root, privateKey, address);
  }

  if (options.writeRegistry !== false) {
    mkdirSync(join(options.root, "public/treasure"), { recursive: true });
    writeFileSync(registryPath, serializeVaultRegistry(registry), "utf8");
  }

  return {
    address,
    maskedKey,
    privateKey,
    envUpdated: options.writeEnv !== false,
    registryPath: registryRel,
    registry,
  };
}

export { ENV_KEYS };
