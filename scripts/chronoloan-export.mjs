#!/usr/bin/env node
/**
 * Export chronoloan proof-ledger + optional L1 ETH to a destination address.
 *
 *   npm run chronoloan:export -- --to 0x0a8Fc6... --apply
 *   CHRONOLOAN_SEND_L1=1 EXPORT_SENDER_PRIVATE_KEY=0x... npm run chronoloan:export -- --to 0x... --apply --l1
 */
import { readFileSync, writeFileSync, existsSync, appendFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  http,
  formatEther,
  parseEther,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import { sha256 } from "@noble/hashes/sha2.js";
import { CHRONOLOAN_LEDGER_PATH } from "../src/lib/qai/chronoloanDraw.ts";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ENV_FILE = join(ROOT, ".env.chronoloan");
const LEDGER_FILE = join(ROOT, "public", CHRONOLOAN_LEDGER_PATH.replace(/^\//, ""));
const EXPORT_ARTIFACT = join(ROOT, "public/treasure/chronoloan-export.json");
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

function parseArgs(argv) {
  const toIdx = argv.indexOf("--to");
  return {
    apply: argv.includes("--apply"),
    l1: argv.includes("--l1") || process.env.CHRONOLOAN_SEND_L1 === "1",
    to:
      (toIdx >= 0 ? argv[toIdx + 1] : null) ??
      process.env.CHRONOLOAN_EXPORT_ADDRESS ??
      process.env.CHRONOLOAN_PAYOUT_ADDRESS,
  };
}

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function exportId(to, amountWei, at) {
  return toHex(sha256(new TextEncoder().encode(`export|${to}|${amountWei}|${at}`)));
}

function upsertEnvExportAddress(address) {
  if (!existsSync(ENV_FILE)) return;
  let content = readFileSync(ENV_FILE, "utf8");
  const line = `CHRONOLOAN_EXPORT_ADDRESS="${address}"`;
  if (/^CHRONOLOAN_EXPORT_ADDRESS=/m.test(content)) {
    content = content.replace(/^CHRONOLOAN_EXPORT_ADDRESS=.*$/m, line);
  } else {
    content = `${content.trimEnd()}\n${line}\n`;
  }
  if (/^CHRONOLOAN_PAYOUT_ADDRESS=/m.test(content)) {
    content = content.replace(/^CHRONOLOAN_PAYOUT_ADDRESS=.*$/m, `CHRONOLOAN_PAYOUT_ADDRESS="${address}"`);
  }
  writeFileSync(ENV_FILE, content, { mode: 0o600 });
}

function resolveSender(env) {
  const pk =
    env.EXPORT_SENDER_PRIVATE_KEY ??
    env.TREASURE_BRIDGE_PRIVATE_KEY ??
    env.PRIVATE_KEY ??
    env.CHRONOLOAN_PRIVATE_KEY;
  if (pk) {
    const privateKey = pk.startsWith("0x") ? pk : `0x${pk}`;
    const account = privateKeyToAccount(privateKey);
    return { privateKey, address: account.address, source: "env_private_key" };
  }
  const bridge = resolveBridgeKey();
  if (bridge?.privateKey) {
    return {
      privateKey: bridge.privateKey,
      address: bridge.address,
      source: bridge.source,
    };
  }
  return null;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const env = { ...loadEnvFile(join(ROOT, ".env")), ...loadEnvFile(ENV_FILE), ...process.env };

  if (!args.to || !/^0x[0-9a-fA-F]{40}$/.test(args.to)) {
    console.error("Usage: npm run chronoloan:export -- --to 0x... [--apply] [--l1]");
    process.exitCode = 1;
    return;
  }

  const exportAddress = args.to;

  let ledger = { receipts: [], payouts: [], exports: [] };
  try {
    ledger = JSON.parse(readFileSync(LEDGER_FILE, "utf8"));
  } catch {
    console.error("No chronoloan ledger");
    process.exitCode = 1;
    return;
  }

  const receipts = ledger.receipts ?? [];
  const totalWei = receipts.reduce((s, r) => s + BigInt(r.amountWei), 0n);
  const totalEth = Number(totalWei) / 1e18;

  const client = createPublicClient({ chain: mainnet, transport: http(RPC) });
  const destBefore = await client.getBalance({ address: exportAddress });

  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  CHRONOLOAN EXPORT → ETH address                               ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`export to · ${exportAddress}`);
  console.log(`dest L1 (before) · ${formatEther(destBefore)} ETH`);
  console.log(`proof-ledger export · ${totalEth} ETH (attestation only)`);
  console.log(`apply · ${args.apply} · l1 · ${args.l1}`);
  console.log("");

  const exportRecord = {
    id: exportId(exportAddress, totalWei.toString(), new Date().toISOString()),
    exportAddress,
    proofLedgerEth: totalEth,
    proofLedgerWei: totalWei.toString(),
    unit: "proof_ledger_eth_not_l1",
    exportedAt: new Date().toISOString(),
    l1: {
      attempted: false,
      txHash: null,
      amountWei: "0",
      amountEth: 0,
      sender: null,
      destBalanceBefore: destBefore.toString(),
      destBalanceAfter: null,
      note: "",
    },
    honesty: {
      doesNotMint137Eth: true,
      proofLedgerIsNotL1: true,
    },
  };

  let l1Result = { sent: false, note: "L1 send skipped — pass --l1 with funded EXPORT_SENDER_PRIVATE_KEY" };

  if (args.l1) {
    const sender = resolveSender(env);
    if (!sender) {
      l1Result = { sent: false, note: "No sender private key — set EXPORT_SENDER_PRIVATE_KEY or TREASURE_BRIDGE_PRIVATE_KEY" };
    } else {
      exportRecord.l1.attempted = true;
      exportRecord.l1.sender = sender.address;
      const balance = await client.getBalance({ address: sender.address });
      const gasPrice = await client.getGasPrice();
      const gasLimit = 21000n;
      const fee = gasPrice * gasLimit;
      const sendWei = balance > fee + parseEther("0.000001") ? balance - fee : 0n;

      console.log(`sender · ${sender.address} (${sender.source})`);
      console.log(`sender balance · ${formatEther(balance)} ETH`);

      if (sendWei <= 0n) {
        l1Result = {
          sent: false,
          note: `Sender unfunded for L1 export (balance ${formatEther(balance)} ETH, need gas)`,
        };
      } else if (!args.apply) {
        l1Result = { sent: false, note: `Dry-run: would send ${formatEther(sendWei)} ETH L1` };
      } else {
        const account = privateKeyToAccount(sender.privateKey);
        const wallet = createWalletClient({
          account,
          chain: mainnet,
          transport: http(RPC),
        });
        const hash = await wallet.sendTransaction({
          to: exportAddress,
          value: sendWei,
          gas: gasLimit,
        });
        exportRecord.l1.txHash = hash;
        exportRecord.l1.amountWei = sendWei.toString();
        exportRecord.l1.amountEth = Number(sendWei) / 1e18;
        l1Result = { sent: true, note: `L1 sent ${formatEther(sendWei)} ETH · tx ${hash}` };
      }
    }
    exportRecord.l1.note = l1Result.note;
  }

  const destAfter = await client.getBalance({ address: exportAddress });
  exportRecord.l1.destBalanceAfter = destAfter.toString();

  if (args.apply) {
    upsertEnvExportAddress(exportAddress);
    ledger.exportAddress = exportAddress;
    ledger.exports = [...(ledger.exports ?? []), exportRecord];
    ledger.updatedAt = new Date().toISOString();
    writeFileSync(LEDGER_FILE, `${JSON.stringify(ledger, null, 2)}\n`);

    const artifact = {
      kind: "chronoloan-export",
      version: "1.0.0",
      updatedAt: ledger.updatedAt,
      exportAddress,
      proofLedgerEth: totalEth,
      l1: exportRecord.l1,
      honesty: exportRecord.honesty,
      exports: ledger.exports,
    };
    writeFileSync(EXPORT_ARTIFACT, `${JSON.stringify(artifact, null, 2)}\n`);
    console.log(`Proof-ledger export recorded → ${exportAddress}`);
    console.log(`Artifact → ${EXPORT_ARTIFACT}`);
  } else {
    console.log("Dry-run — pass --apply to record export");
  }

  console.log("");
  console.log(`dest L1 (after) · ${formatEther(destAfter)} ETH`);
  console.log(l1Result.note);
  console.log("");
  console.log("137 ETH remains proof-ledger — L1 send requires a funded sender key, not chronoloan attestation.");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
