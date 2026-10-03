/**
 * Resolve EVM signing key — env or Solana keypair seed (first 32 bytes).
 *
 * Browser-safe: node built-ins are resolved lazily at call time via
 * process.getBuiltinModule, so this module bundles for the browser.
 * Outside Node, filesystem resolution is skipped and env-only
 * (process.env under Node, import.meta.env under Vite) resolution applies.
 */

import { privateKeyToAccount } from "viem/accounts";

export const SKYNT_PORTFOLIO_EVM = "0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A";
export const TREASURE_VAULT_EVM = "0xc5a47c9adab637d1caa791cce193079d22c8cb20";

export type ResolvedBridgeKey = {
  privateKey: `0x${string}`;
  address: `0x${string}`;
  source: "env" | "solana_keypair";
  solanaKeypairPath?: string;
  matchesSkyntPortfolio: boolean;
  matchesTreasureVault: boolean;
};

type NodeFs = {
  existsSync(p: string): boolean;
  readFileSync(p: string, enc: string): string;
};
type NodeOs = { homedir(): string };
type NodePath = { join(...parts: string[]): string };

function isNode(): boolean {
  try {
    const proc = (globalThis as { process?: unknown }).process as
      | { versions?: { node?: string }; getBuiltinModule?: (id: string) => unknown }
      | undefined;
    return !!proc?.versions?.node && typeof proc.getBuiltinModule === "function";
  } catch {
    return false;
  }
}

/** Resolve a node builtin only under Node; null in the browser bundle. */
function nodeBuiltin<T>(name: "node:fs" | "node:os" | "node:path"): T | null {
  if (!isNode()) return null;
  try {
    const proc = (globalThis as { process?: { getBuiltinModule: (id: string) => T } }).process;
    return proc.getBuiltinModule(name);
  } catch {
    return null;
  }
}

function readEnv(name: string): string | undefined {
  try {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (proc?.env?.[name]) return proc.env[name];
  } catch {
    /* not node */
  }
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    if (metaEnv?.[name]) return metaEnv[name];
  } catch {
    /* no import.meta.env */
  }
  return undefined;
}

export function defaultSolanaKeypairPath(): string | null {
  const os = nodeBuiltin<NodeOs>("node:os");
  const path = nodeBuiltin<NodePath>("node:path");
  if (!os || !path) return null;
  return path.join(os.homedir(), ".config/solana/id.json");
}

/** Legacy export: resolved default path under Node, placeholder elsewhere. */
export const DEFAULT_SOLANA_KEYPAIR = defaultSolanaKeypairPath() ?? "~/.config/solana/id.json";

export function evmPrivateKeyFromSolanaSecret(secret: Uint8Array): `0x${string}` {
  if (secret.length < 32) throw new Error("Solana secret key must be at least 32 bytes");
  const hex = [...secret.slice(0, 32)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `0x${hex}` as `0x${string}`;
}

export function loadSolanaKeypairBytes(path?: string): Uint8Array {
  const fs = nodeBuiltin<NodeFs>("node:fs");
  if (!fs) throw new Error("Solana keypair loading requires Node.js");
  const resolved = path ?? readEnv("SOLANA_KEYPAIR_PATH") ?? defaultSolanaKeypairPath() ?? "";
  if (!resolved || !fs.existsSync(resolved)) throw new Error(`Solana keypair not found: ${resolved}`);
  const raw = JSON.parse(fs.readFileSync(resolved, "utf8"));
  if (!Array.isArray(raw) || raw.length < 32) throw new Error(`Invalid Solana keypair JSON at ${resolved}`);
  return Uint8Array.from(raw);
}

export function resolveBridgeKey(): ResolvedBridgeKey | null {
  const envPk =
    readEnv("GAS_OPERATOR_PRIVATE_KEY") ??
    readEnv("EXPORT_SENDER_PRIVATE_KEY") ??
    readEnv("TREASURE_BRIDGE_PRIVATE_KEY") ??
    readEnv("PRIVATE_KEY");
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

  const fs = nodeBuiltin<NodeFs>("node:fs");
  if (!fs) return null;
  const kpPath = readEnv("SOLANA_KEYPAIR_PATH") ?? defaultSolanaKeypairPath();
  if (!kpPath || !fs.existsSync(kpPath)) return null;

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
