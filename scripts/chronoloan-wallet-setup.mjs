#!/usr/bin/env node
/**
 * Generate fresh chronoloan payout wallet → gitignored .env.chronoloan
 *
 *   npm run chronoloan:wallet-setup
 *
 * Writes CHRONOLOAN_MNEMONIC, CHRONOLOAN_ETH_ADDRESS, CHRONOLOAN_PRIVATE_KEY.
 * Never commits secrets. Mnemonic shown once — save offline.
 */
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Wallet } from "ethers";
import { generateWallet } from "../src/lib/aetherionWallet.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ENV_FILE = join(ROOT, ".env.chronoloan");

function escapeEnv(val) {
  return `"${String(val).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function main() {
  if (existsSync(ENV_FILE) && process.env.CHRONOLOAN_WALLET_FORCE !== "1") {
    console.error("`.env.chronoloan` already exists. Set CHRONOLOAN_WALLET_FORCE=1 to rotate.");
    const existing = readFileSync(ENV_FILE, "utf8");
    const addr = existing.match(/^CHRONOLOAN_ETH_ADDRESS=(.+)$/m)?.[1]?.replace(/^"|"$/g, "");
    if (addr) console.error(`Existing payout address: ${addr}`);
    process.exitCode = 1;
    return;
  }

  const generated = generateWallet();
  const eth = Wallet.fromPhrase(generated.mnemonic);

  const lines = [
    "# Chronoloan payout wallet — GITIGNORED. Never commit.",
    `# generated ${new Date().toISOString()}`,
    `CHRONOLOAN_MNEMONIC=${escapeEnv(generated.mnemonic)}`,
    `CHRONOLOAN_ETH_ADDRESS=${escapeEnv(eth.address)}`,
    `CHRONOLOAN_PAYOUT_ADDRESS=${escapeEnv(eth.address)}`,
    `CHRONOLOAN_PRIVATE_KEY=${escapeEnv(eth.privateKey)}`,
    `CHRONOLOAN_BTC_ADDRESS=${escapeEnv(generated.btcAddress)}`,
    "",
  ];

  writeFileSync(ENV_FILE, lines.join("\n"), { mode: 0o600 });

  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  CHRONOLOAN PAYOUT WALLET CREATED                              ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`ETH address · ${eth.address}`);
  console.log(`BTC taproot · ${generated.btcAddress}`);
  console.log(`secrets file · ${ENV_FILE} (mode 600, gitignored)`);
  console.log("");
  console.log("── SAVE MNEMONIC OFFLINE NOW (shown once) ──");
  console.log(generated.mnemonic);
  console.log("");
  console.log("Next: npm run chronoloan:send -- --apply");
}

main();
