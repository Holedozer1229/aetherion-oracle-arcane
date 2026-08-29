/**
 * Resolve EVM signing key for booty bridge scripts.
 * Priority: TREASURE_BRIDGE_PRIVATE_KEY → Solana id.json seed (first 32 bytes).
 *
 * The Solana keypair seed is NOT the same curve as MetaMask secp256k1, but many
 * operators load one keypair file for both — we map seed bytes → EVM signer.
 */
import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { privateKeyToAccount } from "viem/accounts";

export const DEFAULT_SOLANA_KEYPAIR = join(homedir(), ".config/solana/id.json");
export const SKYNT_PORTFOLIO_EVM = "0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A";
export const TREASURE_VAULT_EVM = "0xc5a47c9adab637d1caa791cce193079d22c8cb20";

export type ResolvedBridgeKey = {
  privateKey: `0x${string}`;
  address: `0x${string}`;
  source: "env" | "solana_keypair";
  solanaKeypairPath?: string;
  matchesSkyntPortfolio: boolean;
};

export function evmPrivateKeyFromSolanaSecret(secret: Uint8Array): `0x${string}` {
  if (secret.length < 32) throw new Error("Solana secret key must be at least 32 bytes");
  const hex = [...secret.slice(0, 32)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `0x${hex}` as `0x${string}`;
}

export function loadSolanaKeypairBytes(path = process.env.SOLANA_KEYPAIR_PATH ?? DEFAULT_SOLANA_KEYPAIR): Uint8Array {
  if (!existsSync(path)) {
    throw new Error(`Solana keypair not found: ${path}`);
  }
  const raw = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(raw) || raw.length < 32) {
    throw new Error(`Invalid Solana keypair JSON at ${path}`);
  }
  return Uint8Array.from(raw);
}

export function resolveBridgeKey(): ResolvedBridgeKey | null {
  const envPk = process.env.TREASURE_BRIDGE_PRIVATE_KEY ?? process.env.PRIVATE_KEY;
  if (envPk) {
    const privateKey = (envPk.startsWith("0x") ? envPk : `0x${envPk}`) as `0x${string}`;
    const account = privateKeyToAccount(privateKey);
    return {
      privateKey,
      address: account.address,
      source: "env",
      matchesSkyntPortfolio: account.address.toLowerCase() === SKYNT_PORTFOLIO_EVM.toLowerCase(),
      matchesTreasureVault: account.address.toLowerCase() === TREASURE_VAULT_EVM.toLowerCase(),
    };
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
