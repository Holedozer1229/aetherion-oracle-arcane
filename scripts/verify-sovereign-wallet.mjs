#!/usr/bin/env node
/**
 * Verify SOVEREIGN_MNEMONIC derives to documented BTC_CLAIM_VAULT.
 * Never writes the mnemonic to artifacts.
 *
 *   SOVEREIGN_MNEMONIC="..." npm run sovereign:verify
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { mnemonicToSeedSync } from "@scure/bip39";
import { HDKey } from "@scure/bip32";
import { bech32 } from "@scure/base";
import { BTC_CLAIM_VAULT } from "../src/lib/dustVacuum.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/sovereign-wallet-verification.json");
const BTC_PATH = "m/84'/0'/0'/0/0";

function loadEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq < 0) continue;
    const key = t.slice(0, eq);
    let val = t.slice(eq + 1);
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1).replace(/\\"/g, '"');
    }
    out[key] = val;
  }
  return out;
}

function p2wpkhAddress(pubkey) {
  const sha = createHash("sha256").update(pubkey).digest();
  const h160 = createHash("ripemd160").update(sha).digest();
  return bech32.encode("bc", [0, ...bech32.toWords(h160)]);
}

async function btcStats(address) {
  const res = await fetch(`https://blockstream.info/api/address/${address}`);
  if (!res.ok) return null;
  const j = await res.json();
  const sats = j.chain_stats.funded_txo_sum - j.chain_stats.spent_txo_sum;
  return { sats, txCount: j.chain_stats.tx_count };
}

async function main() {
  const env = {
    ...loadEnvFile(join(ROOT, ".env")),
    ...loadEnvFile(join(ROOT, ".env.chronoloan")),
    ...process.env,
  };

  const mnemonic = env.SOVEREIGN_MNEMONIC;
  if (!mnemonic) {
    console.error("Set SOVEREIGN_MNEMONIC in .env.chronoloan");
    process.exitCode = 1;
    return;
  }

  const derived = [];
  for (const pass of ["", "InG0DweTrust"]) {
    const seed = mnemonicToSeedSync(mnemonic, pass);
    const node = HDKey.fromMasterSeed(seed).derive(BTC_PATH);
    derived.push({
      passphrase: pass || "(none)",
      path: BTC_PATH,
      address: p2wpkhAddress(node.publicKey),
    });
  }

  const primary = derived.find((d) => d.passphrase === "(none)");
  const matchesVault = primary?.address === BTC_CLAIM_VAULT;
  const stats = primary ? await btcStats(primary.address) : null;

  const artifact = {
    kind: "sovereign-wallet-verification",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    expectedBtcVault: BTC_CLAIM_VAULT,
    primaryPath: BTC_PATH,
    matchesBtcClaimVault: matchesVault,
    derived: await Promise.all(
      derived.map(async (d) => ({
        ...d,
        stats: d.address === primary?.address ? stats : await btcStats(d.address),
      })),
    ),
    honesty: {
      mnemonicNotStoredInArtifact: true,
      currentBalanceIsL1Only: true,
      ethPathsAllZeroUnlessFunded: true,
    },
  };

  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
  console.log("SOVEREIGN WALLET VERIFICATION");
  console.log(`matches BTC_CLAIM_VAULT · ${matchesVault}`);
  console.log(`primary · ${primary?.address}`);
  console.log(`balance · ${stats ? stats.sats / 1e8 : 0} BTC (${stats?.txCount ?? 0} txs)`);
  console.log(`artifact · ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
