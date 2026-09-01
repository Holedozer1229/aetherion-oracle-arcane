#!/usr/bin/env node
/**
 * Generate a fresh EVM treasure vault keypair and store in .env (local only).
 *
 *   npm run vault:create
 *
 * Writes:
 *   .env — TREASURE_BRIDGE_PRIVATE_KEY, VAULT_EOA (never committed)
 *   public/treasure/vault-registry.json — legacy + active addresses (no full key)
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadProjectEnv } from "../src/lib/loadProjectEnv.ts";
import { createVault } from "../src/lib/createVault.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
loadProjectEnv(ROOT);

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  CREATE VAULT — fresh EVM keypair (viem)                       ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");

  const existingPk = process.env.TREASURE_BRIDGE_PRIVATE_KEY;
  if (existingPk && !process.env.VAULT_FORCE_ROTATE) {
    const { addressFromPrivateKey, maskPrivateKey } = await import("../src/lib/vaultRegistry.ts");
    const addr = addressFromPrivateKey(existingPk);
    console.log("⊘ TREASURE_BRIDGE_PRIVATE_KEY already set in .env");
    console.log(`  Vault: ${addr}`);
    console.log(`  Key:   ${maskPrivateKey(existingPk)}`);
    console.log("  Set VAULT_FORCE_ROTATE=1 to generate a new vault.");
    process.exit(0);
  }

  const result = createVault({ root: ROOT, writeEnv: true, writeRegistry: true });

  console.log("New active vault created:");
  console.log(`  Address:     ${result.address}`);
  console.log(`  Private key: ${result.maskedKey} (full key in .env only)`);
  console.log(`  .env:        updated (TREASURE_BRIDGE_PRIVATE_KEY, VAULT_EOA)`);
  console.log(`  Registry:    ${result.registryPath}`);
  console.log("");
  console.log("Legacy vault 0xc5a47…cb20 dust remains unreachable without original key.");
  console.log("Fund the new vault with L1 ETH for gas before live collection.");
}

main().catch((err) => {
  console.error("create-vault failed:", err?.message ?? err);
  process.exit(1);
});
