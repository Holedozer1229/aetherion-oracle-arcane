#!/usr/bin/env node
/**
 * Inscribe Unity Field receipt on L1 — self-transfer + recomputable seal calldata.
 *
 *   npm run unity:field:inscribe
 *   npm run unity:field:inscribe -- --apply
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  http,
  formatEther,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import {
  buildUnityFieldReceipt,
  unityFieldInscriptionCalldata,
  unityFieldReceiptTraceLines,
  UNITY_FIELD_INSCRIPTION_WEI,
  UNITY_FIELD_RECEIPT_PATH,
} from "../src/lib/qai/unityFieldReceipt.ts";
import { resolveGasOperatorKey } from "./lib/resolve-bridge-key.mjs";
import { guardEthereumMainnetRpc } from "./lib/mainnet-guard.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", UNITY_FIELD_RECEIPT_PATH.replace(/^\//, ""));
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";

function loadEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq < 0) continue;
    let val = t.slice(eq + 1);
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[t.slice(0, eq)] = val;
  }
  return out;
}

function arg(flag, fallback) {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

async function main() {
  const apply = process.argv.includes("--apply");
  Object.assign(process.env, loadEnvFile(join(ROOT, ".env")), loadEnvFile(join(ROOT, ".env.chronoloan")));

  const x = Number.parseFloat(arg("--x", "1"));
  const v = Number.parseFloat(arg("--v", "0"));
  const u = Number.parseFloat(arg("--u", "0"));

  const receipt = buildUnityFieldReceipt({ x, v, u });
  for (const line of unityFieldReceiptTraceLines(receipt)) console.log(line);

  const client = await guardEthereumMainnetRpc(RPC);
  const signer = await resolveGasOperatorKey(client);
  if (!signer) {
    console.error("\nno signing key — set GAS_EXPORT_PRIVATE_KEY in .env.chronoloan");
    process.exit(1);
  }

  const balance = await client.getBalance({ address: signer.address });
  const block = await client.getBlock();
  const baseFee = block.baseFeePerGas ?? 30_000_000_000n;
  const gasLimit = 120_000n;
  const gasCost = (baseFee * gasLimit * 12n) / 10n;
  const need = UNITY_FIELD_INSCRIPTION_WEI + gasCost;

  console.log("");
  console.log(`signer · ${signer.address} (${signer.source})`);
  console.log(`balance · ${formatEther(balance)} ETH`);
  console.log(`inscription · ${UNITY_FIELD_INSCRIPTION_WEI.toString()} wei self-transfer + seal calldata`);
  console.log(`gas est · ${formatEther(gasCost)} ETH`);

  if (apply) {
    if (balance < need) {
      console.error(`\nrefused: need ≥ ${formatEther(need)} ETH, have ${formatEther(balance)}`);
      process.exit(1);
    }

    const account = privateKeyToAccount(signer.privateKey);
    const walletClient = createWalletClient({
      account,
      chain: mainnet,
      transport: http(RPC),
    });
    const nonce = await client.getTransactionCount({ address: account.address });
    const data = unityFieldInscriptionCalldata(receipt.calldataPreview);
    const fees = await client.estimateFeesPerGas();
    const maxFeePerGas = fees.maxFeePerGas ?? baseFee * 2n;
    const maxPriorityFeePerGas =
      fees.maxPriorityFeePerGas && fees.maxPriorityFeePerGas < maxFeePerGas
        ? fees.maxPriorityFeePerGas
        : maxFeePerGas / 2n;

    console.log("\n· broadcasting Unity Field receipt…");
    const txHash = await walletClient.sendTransaction({
      to: account.address,
      value: UNITY_FIELD_INSCRIPTION_WEI,
      data,
      gas: gasLimit,
      maxFeePerGas,
      maxPriorityFeePerGas,
      nonce,
    });

    const txReceipt = await client.waitForTransactionReceipt({ hash: txHash });
    receipt.l1 = {
      attempted: true,
      txHash,
      blockNumber: txReceipt.blockNumber.toString(),
      explorer: `https://etherscan.io/tx/${txHash}`,
      from: account.address,
      to: account.address,
      note: `Inscribed at block ${txReceipt.blockNumber.toString()}. Verifier: npm run unity:field:verify -- --tx ${txHash}`,
    };
    receipt.updatedAt = new Date().toISOString();
    console.log(`\n✓ waiting on Etherscan · ${receipt.l1.explorer}`);
  }

  writeFileSync(
    OUT,
    `${JSON.stringify(receipt, (_k, val) => (typeof val === "bigint" ? val.toString() : val), 2)}\n`,
  );
  console.log(`\nwrote ${OUT}`);
  if (!apply) console.log("(dry-run — pass --apply to inscribe on L1)");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
