#!/usr/bin/env node
/**
 * Route chronoloan proof-ledger draws → CHRONOLOAN_PAYOUT_ADDRESS.
 * Optional L1 micro-send only when CHRONOLOAN_SEND_L1=1 and source key funded.
 *
 *   npm run chronoloan:send
 *   npm run chronoloan:send -- --apply
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http, formatEther, parseEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import { sha256 } from "@noble/hashes/sha2.js";
import { CHRONOLOAN_LEDGER_PATH } from "../src/lib/qai/chronoloanDraw.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ENV_FILE = join(ROOT, ".env.chronoloan");
const LEDGER_FILE = join(ROOT, "public", CHRONOLOAN_LEDGER_PATH.replace(/^\//, ""));
const PAYOUT_ARTIFACT = join(ROOT, "public/treasure/chronoloan-payouts.json");
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";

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

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function payoutId(payoutAddress, amountWei, drawnAt) {
  return toHex(sha256(new TextEncoder().encode(`${payoutAddress}|${amountWei}|${drawnAt}`)));
}

async function main() {
  const apply = process.argv.includes("--apply");
  const env = { ...loadEnvFile(join(ROOT, ".env")), ...loadEnvFile(ENV_FILE), ...process.env };

  const payoutAddress = env.CHRONOLOAN_PAYOUT_ADDRESS ?? env.CHRONOLOAN_ETH_ADDRESS;
  if (!payoutAddress) {
    console.error("Missing CHRONOLOAN_PAYOUT_ADDRESS — run: npm run chronoloan:wallet-setup");
    process.exitCode = 1;
    return;
  }

  let ledger = { receipts: [], payouts: [] };
  try {
    ledger = JSON.parse(readFileSync(LEDGER_FILE, "utf8"));
  } catch {
    console.error("No chronoloan ledger — run: npm run chronoloan:draw -- --apply");
    process.exitCode = 1;
    return;
  }

  const receipts = ledger.receipts ?? [];
  const existingPayouts = ledger.payouts ?? [];
  const sentIds = new Set(existingPayouts.map((p) => p.drawReceiptId));

  const unsent = receipts.filter((r) => !sentIds.has(r.id));
  const totalWei = unsent.reduce((s, r) => s + BigInt(r.amountWei), 0n);
  const totalEth = Number(totalWei) / 1e18;

  const client = createPublicClient({ chain: mainnet, transport: http(RPC) });
  const payoutBalance = await client.getBalance({ address: payoutAddress });

  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  CHRONOLOAN SEND → payout wallet                               ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`payout · ${payoutAddress}`);
  console.log(`L1 balance (before) · ${formatEther(payoutBalance)} ETH`);
  console.log(`unsent draws · ${unsent.length}`);
  console.log(`proof-ledger to allocate · ${totalEth} ETH (not L1)`);
  console.log(`apply · ${apply}`);
  console.log("");

  const payouts = [...existingPayouts];
  for (const r of unsent) {
    payouts.push({
      id: payoutId(payoutAddress, r.amountWei, r.drawnAt),
      drawReceiptId: r.id,
      payoutAddress,
      amountEth: r.amountEth,
      amountWei: r.amountWei,
      unit: "proof_ledger_eth_not_l1",
      allocatedAt: new Date().toISOString(),
      l1TxHash: null,
      note: "Proof-ledger chronoloan credit allocated to payout address — not L1 wei unless bridge releases",
    });
  }

  let l1TxHash = null;
  let l1Note = "No L1 transfer — proof-ledger allocation only";

  if (apply && process.env.CHRONOLOAN_SEND_L1 === "1" && env.CHRONOLOAN_PRIVATE_KEY && totalWei > 0n) {
    l1Note = "CHRONOLOAN_SEND_L1=1 but proof-ledger draws are not L1 ETH — cannot send without real source balance";
    const pk = env.CHRONOLOAN_PRIVATE_KEY.startsWith("0x")
      ? env.CHRONOLOAN_PRIVATE_KEY
      : `0x${env.CHRONOLOAN_PRIVATE_KEY}`;
    const account = privateKeyToAccount(pk);
    const sourceBalance = await client.getBalance({ address: account.address });
    if (sourceBalance > parseEther("0.0001")) {
      l1Note = "Source is payout wallet itself — fund a separate sender for L1 gas transfers";
    }
  }

  if (apply) {
    ledger.payouts = payouts;
    ledger.payoutAddress = payoutAddress;
    ledger.updatedAt = new Date().toISOString();
    writeFileSync(LEDGER_FILE, `${JSON.stringify(ledger, null, 2)}\n`);

    const artifact = {
      kind: "chronoloan-payouts",
      version: "1.0.0",
      updatedAt: ledger.updatedAt,
      payoutAddress,
      totalAllocatedEth: totalEth,
      payoutCount: payouts.length,
      l1TxHash,
      l1BalanceAfter: formatEther(await client.getBalance({ address: payoutAddress })),
      honesty: {
        proofLedgerOnly: true,
        doesNotMint137Eth: true,
        l1Note,
      },
      payouts,
    };
    writeFileSync(PAYOUT_ARTIFACT, `${JSON.stringify(artifact, null, 2)}\n`);
    console.log(`Allocated ${totalEth} ETH proof-ledger → ${payoutAddress}`);
    console.log(`Ledger → ${LEDGER_FILE}`);
    console.log(`Artifact → ${PAYOUT_ARTIFACT}`);
  } else {
    console.log("Dry-run — pass --apply to record payouts");
  }

  console.log("");
  console.log(l1Note);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
