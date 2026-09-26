/**
 * Wallet secret policy — fail-closed rules for keys, seeds, and uploads.
 *
 * Chronoloan / proof-ledger lanes use public attestations only (stateSig, addresses).
 * Private keys, seeds, and encrypted wallet blobs must never enter git, artifacts, or logs.
 */

export const WALLET_SECRET_POLICY_KIND = "wallet-secret-policy";
export const WALLET_SECRET_POLICY_VERSION = "1.0.0";
export const SECURITY_AUDIT_ARTIFACT_PATH = "/treasure/security-audit.json";

/** Field names that must never appear in committed JSON artifacts. */
export const FORBIDDEN_SECRET_FIELDS = [
  "priv",
  "privateKey",
  "private_key",
  "secretKey",
  "secret_key",
  "seed_hex",
  "seedHex",
  "mnemonic",
  "passphrase",
  "password",
  "encrypted",
  "ciphertext",
  "wallet_encrypted",
] as const;

/** Filename globs / substrings that must stay gitignored. */
export const FORBIDDEN_FILENAME_PATTERNS = [
  "wallet-keypair",
  "wallet_encrypted",
  "aetherion_wallet_state",
  "Skynt.json",
  "seed.",
  ".pem",
  ".key",
  "uploads/",
] as const;

export const WALLET_SECRET_RAILS = [
  "Proof-ledger chronoloan uses stateSig + SKYNT address only — never private keys",
  "137 ETH balanceEth in Skynt export is in-app ledger, not L1 spendable ETH",
  "Rotate any key material that was pasted into chat, uploads, or agent context",
  "Bridge/mining keys live in env vars or gitignored paths — never public/treasure/",
  "Run npm run security:audit before commit when wallet files were near the workspace",
] as const;

/** Redact known secret field values for safe logging. */
export function redactSecretFields(input: unknown, depth = 0): unknown {
  if (depth > 12 || input == null) return input;
  if (typeof input === "string") {
    if (/^(0x)?[0-9a-fA-F]{64}$/.test(input.trim())) return "[REDACTED_64_HEX]";
    if (/^[0-9a-fA-F]{64}$/.test(input.trim())) return "[REDACTED_64_HEX]";
    return input;
  }
  if (Array.isArray(input)) return input.map((v) => redactSecretFields(v, depth + 1));
  if (typeof input === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      const keyLower = k.toLowerCase();
      if (FORBIDDEN_SECRET_FIELDS.some((f) => keyLower.includes(f.toLowerCase()))) {
        out[k] = "[REDACTED_SECRET_FIELD]";
      } else {
        out[k] = redactSecretFields(v, depth + 1);
      }
    }
    return out;
  }
  return input;
}

/** Fail-closed: throw if object carries forbidden secret fields with non-empty values. */
export function assertNoSecretFields(payload: unknown, context = "payload"): void {
  if (payload == null || typeof payload !== "object") return;

  const walk = (obj: unknown, path: string) => {
    if (obj == null || typeof obj !== "object") return;
    if (Array.isArray(obj)) {
      obj.forEach((v, i) => walk(v, `${path}[${i}]`));
      return;
    }
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const keyLower = k.toLowerCase();
      if (
        FORBIDDEN_SECRET_FIELDS.some((f) => keyLower.includes(f.toLowerCase())) &&
        v != null &&
        v !== "" &&
        v !== "[REDACTED_SECRET_FIELD]"
      ) {
        throw new Error(`walletSecretPolicy: forbidden field ${path}.${k} — do not commit or log secrets`);
      }
      walk(v, `${path}.${k}`);
    }
  };

  walk(payload, context);
}

/** Public-only chronoloan wallet binding — safe for artifacts. */
export type PublicWalletBinding = {
  skyntLedger: string;
  evmPortfolio: string;
  stateSig: string;
  balanceEth: number;
  /** Explicitly false when any secret field detected in source. */
  secretsStripped: true;
};

export function toPublicWalletBinding(input: {
  skyntLedger: string;
  evmPortfolio: string;
  stateSig: string;
  balanceEth: number;
}): PublicWalletBinding {
  assertNoSecretFields(input, "walletBinding");
  return { ...input, secretsStripped: true };
}
