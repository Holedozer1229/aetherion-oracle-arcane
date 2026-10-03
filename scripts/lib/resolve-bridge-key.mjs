/**
 * Resolve EVM signing key for booty bridge scripts.
 * Priority: TREASURE_BRIDGE_PRIVATE_KEY → Solana id.json seed (first 32 bytes).
 * Plain ESM (no TypeScript) so node and tsx both load it.
 */
import { loadProjectEnv } from "./load-env.mjs";

loadProjectEnv();

import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { privateKeyToAccount } from "viem/accounts";
import { evmPrivateKeyFromMnemonic } from "../../src/lib/gasWalletFromMnemonic.ts";

export const DEFAULT_SOLANA_KEYPAIR = join(homedir(), ".config/solana/id.json");
export const SKYNT_PORTFOLIO_EVM = "0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A";
export const TREASURE_VAULT_EVM = "0xc5a47c9adab637d1caa791cce193079d22c8cb20";

export function evmPrivateKeyFromSolanaSecret(secret) {
  if (secret.length < 32) throw new Error("Solana secret key must be at least 32 bytes");
  const hex = [...secret.slice(0, 32)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `0x${hex}`;
}

export function loadSolanaKeypairBytes(path = process.env.SOLANA_KEYPAIR_PATH ?? DEFAULT_SOLANA_KEYPAIR) {
  if (!existsSync(path)) {
    throw new Error(`Solana keypair not found: ${path}`);
  }
  const raw = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(raw) || raw.length < 32) {
    throw new Error(`Invalid Solana keypair JSON at ${path}`);
  }
  return Uint8Array.from(raw);
}

function accountFromEnvPk(envPk, source) {
  const privateKey = envPk.startsWith("0x") ? envPk : `0x${envPk}`;
  const account = privateKeyToAccount(privateKey);
  return {
    privateKey,
    address: account.address,
    source,
    matchesSkyntPortfolio: account.address.toLowerCase() === SKYNT_PORTFOLIO_EVM.toLowerCase(),
    matchesTreasureVault: account.address.toLowerCase() === TREASURE_VAULT_EVM.toLowerCase(),
  };
}

export function resolveBridgeKey() {
  const envPk =
    process.env.GAS_OPERATOR_PRIVATE_KEY ??
    process.env.EXPORT_SENDER_PRIVATE_KEY ??
    process.env.TREASURE_BRIDGE_PRIVATE_KEY ??
    process.env.PRIVATE_KEY;
  if (envPk) {
    return accountFromEnvPk(envPk, "env");
  }

  const kpPath = process.env.SOLANA_KEYPAIR_PATH ?? DEFAULT_SOLANA_KEYPAIR;
  if (!existsSync(kpPath)) return null;

  const privateKey = evmPrivateKeyFromSolanaSecret(loadSolanaKeypairBytes(kpPath));
  const account = privateKeyToAccount(privateKey);
  return {
    privateKey,
    address: account.address,
    source: "solana_keypair",
    solanaKeypairPath: kpPath,
    matchesSkyntPortfolio: account.address.toLowerCase() === SKYNT_PORTFOLIO_EVM.toLowerCase(),
    matchesTreasureVault: account.address.toLowerCase() === TREASURE_VAULT_EVM.toLowerCase(),
  };
}

function accountFromMnemonic(mnemonic, source) {
  const privateKey = evmPrivateKeyFromMnemonic(mnemonic);
  const account = privateKeyToAccount(privateKey);
  return {
    privateKey,
    address: account.address,
    source,
    matchesSkyntPortfolio: account.address.toLowerCase() === SKYNT_PORTFOLIO_EVM.toLowerCase(),
    matchesTreasureVault: account.address.toLowerCase() === TREASURE_VAULT_EVM.toLowerCase(),
  };
}

/** Pick the env key with the highest L1 balance (for gas / CREATE2). */
export async function resolveGasOperatorKey(client) {
  const candidates = [];
  const envKeys = [
    ["GAS_EXPORT_PRIVATE_KEY", "gas_export"],
    ["GAS_OPERATOR_PRIVATE_KEY", "gas_operator"],
    ["EXPORT_SENDER_PRIVATE_KEY", "export_sender"],
    ["TREASURE_BRIDGE_PRIVATE_KEY", "treasure_bridge"],
    ["PRIVATE_KEY", "private_key"],
  ];
  for (const [envName, source] of envKeys) {
    const pk = process.env[envName];
    if (pk) candidates.push(accountFromEnvPk(pk, source));
  }

  if (process.env.GAS_WALLET_MNEMONIC) {
    try {
      candidates.push(accountFromMnemonic(process.env.GAS_WALLET_MNEMONIC, "gas_wallet_mnemonic"));
    } catch {
      /* invalid mnemonic — skip */
    }
  }

  const bridge = resolveBridgeKey();
  if (bridge && !candidates.some((c) => c.address.toLowerCase() === bridge.address.toLowerCase())) {
    candidates.push(bridge);
  }

  if (candidates.length === 0) return null;
  if (!client || candidates.length === 1) return candidates[0];

  let best = candidates[0];
  let bestWei = 0n;
  for (const c of candidates) {
    const wei = await client.getBalance({ address: c.address });
    if (wei > bestWei) {
      bestWei = wei;
      best = c;
    }
  }
  return { ...best, balanceWei: bestWei.toString() };
}
