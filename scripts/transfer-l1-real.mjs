#!/usr/bin/env node
/**
 * Real L1 ETH transfer only — no proof-ledger accounting.
 *
 *   EXPORT_SENDER_PRIVATE_KEY=0x... npm run transfer:l1 -- --to 0x... --apply
 *   Reads EXPORT_SENDER_* from .env.chronoloan when set.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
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
import { guardEthereumMainnetRpc } from "./lib/mainnet-guard.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/real-l1-transfer.json");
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
  const amtIdx = argv.indexOf("--amount");
  return {
    apply: argv.includes("--apply"),
    to: toIdx >= 0 ? argv[toIdx + 1] : process.env.TRANSFER_TO,
    amountEth: amtIdx >= 0 ? argv[amtIdx + 1] : process.env.TRANSFER_AMOUNT_ETH,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const env = {
    ...loadEnvFile(join(ROOT, ".env")),
    ...loadEnvFile(join(ROOT, ".env.chronoloan")),
    ...process.env,
  };

  const pk =
    env.GAS_EXPORT_PRIVATE_KEY ??
    env.EXPORT_SENDER_PRIVATE_KEY ??
    env.PRIVATE_KEY;
  if (!pk) {
    console.error("Set GAS_EXPORT_PRIVATE_KEY or EXPORT_SENDER_PRIVATE_KEY in .env.chronoloan");
    process.exitCode = 1;
    return;
  }
  if (!args.to || !/^0x[0-9a-fA-F]{40}$/.test(args.to)) {
    console.error("Usage: npm run transfer:l1 -- --to 0x... [--amount 0.001] --apply");
    process.exitCode = 1;
    return;
  }

  const privateKey = pk.startsWith("0x") ? pk : `0x${pk}`;
  const account = privateKeyToAccount(privateKey);
  const publicClient = await guardEthereumMainnetRpc(RPC);
  const walletClient = createWalletClient({
    account,
    chain: mainnet,
    transport: http(RPC),
  });

  const balance = await publicClient.getBalance({ address: account.address });
  const gasPrice = await publicClient.getGasPrice();
  const gasLimit = 21000n;
  const fee = gasPrice * gasLimit;
  const reserve = parseEther(process.env.TRANSFER_GAS_RESERVE_ETH ?? "0.00015");

  let sendWei;
  if (args.amountEth) {
    sendWei = parseEther(args.amountEth);
  } else {
    sendWei = balance > fee + reserve ? balance - fee - reserve : 0n;
  }

  const destBefore = await publicClient.getBalance({ address: args.to });

  console.log("REAL L1 TRANSFER ONLY");
  console.log(`from · ${account.address}`);
  console.log(`to · ${args.to}`);
  console.log(`balance · ${formatEther(balance)} ETH`);
  console.log(`send · ${formatEther(sendWei)} ETH`);
  console.log(`apply · ${args.apply}`);

  if (sendWei <= 0n || sendWei + fee > balance) {
    console.error("Insufficient balance for send + gas");
    process.exitCode = 1;
    return;
  }

  if (!args.apply) {
    console.log("Dry-run — pass --apply to broadcast");
    return;
  }

  const hash = await walletClient.sendTransaction({
    to: args.to,
    value: sendWei,
    gas: gasLimit,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  const destAfter = await publicClient.getBalance({ address: args.to });

  const artifact = {
    kind: "real-l1-transfer",
    version: "1.0.0",
    at: new Date().toISOString(),
    from: account.address,
    to: args.to,
    txHash: hash,
    blockNumber: Number(receipt.blockNumber),
    status: receipt.status,
    amountWei: sendWei.toString(),
    amountEth: Number(sendWei) / 1e18,
    destBalanceBefore: destBefore.toString(),
    destBalanceAfter: destAfter.toString(),
    note: "Real mainnet L1 ETH transfer — not proof-ledger",
  };

  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
  console.log(`tx · ${hash}`);
  console.log(`status · ${receipt.status}`);
  console.log(`dest after · ${formatEther(destAfter)} ETH`);
  console.log(`artifact · ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
