#!/usr/bin/env node
/**
 * Move L1 ETH from export wallet → gas operator for CREATE2 / bridge txs.
 *
 *   GAS_EXPORT_PRIVATE_KEY=0x... npm run gas:consolidate -- --apply
 *   npm run gas:use -- --apply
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
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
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

async function main() {
  const apply = process.argv.includes("--apply");
  const env = {
    ...loadEnvFile(join(ROOT, ".env")),
    ...loadEnvFile(join(ROOT, ".env.chronoloan")),
    ...process.env,
  };

  const exportPk = env.GAS_EXPORT_PRIVATE_KEY;
  const operator = resolveBridgeKey();

  if (!exportPk) {
    console.error("Set GAS_EXPORT_PRIVATE_KEY (private key for export/gas wallet 0x0a8Fc6…)");
    process.exitCode = 1;
    return;
  }
  if (!operator) {
    console.error("Set EXPORT_SENDER_PRIVATE_KEY for operator 0x3926…");
    process.exitCode = 1;
    return;
  }

  const exportKey = exportPk.startsWith("0x") ? exportPk : `0x${exportPk}`;
  const exportAccount = privateKeyToAccount(exportKey);
  const client = createPublicClient({ chain: mainnet, transport: http(RPC) });
  const balance = await client.getBalance({ address: exportAccount.address });
  const gasPrice = await client.getGasPrice();
  const gasLimit = 21000n;
  const fee = gasPrice * gasLimit;
  const keep = parseEther("0.00002");
  const sendWei = balance > fee + keep ? balance - fee - keep : 0n;

  console.log("GAS CONSOLIDATE · export → operator");
  console.log(`from · ${exportAccount.address}`);
  console.log(`to · ${operator.address}`);
  console.log(`export balance · ${formatEther(balance)} ETH`);
  console.log(`send · ${formatEther(sendWei)} ETH`);

  if (sendWei <= 0n) {
    console.error("Export wallet underfunded for consolidate");
    process.exitCode = 1;
    return;
  }

  if (!apply) {
    console.log("Dry-run — pass --apply to send");
    return;
  }

  const wallet = createWalletClient({
    account: exportAccount,
    chain: mainnet,
    transport: http(RPC),
  });
  const hash = await wallet.sendTransaction({
    to: operator.address,
    value: sendWei,
    gas: gasLimit,
  });
  console.log(`tx · ${hash}`);
  writeFileSync(
    join(ROOT, "public/treasure/gas-consolidate.json"),
    `${JSON.stringify({ at: new Date().toISOString(), hash, from: exportAccount.address, to: operator.address, amountEth: Number(sendWei) / 1e18 }, null, 2)}\n`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
