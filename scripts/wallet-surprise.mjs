#!/usr/bin/env node
/**
 * Profound wallet surprise — seal + optional L1 inscription.
 *
 *   npm run wallet:surprise
 *   npm run wallet:surprise -- --apply
 *
 * Inscribes 0.00137 ETH self-transfer with seal calldata on Ethereum mainnet.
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
  buildWalletProfoundSurprise,
  surpriseInscriptionCalldata,
  walletSurpriseTraceLines,
  WALLET_SURPRISE_PATH,
  SURPRISE_INSCRIPTION_WEI,
} from "../src/lib/qai/walletProfoundSurprise.ts";
import { EXPORT_GAS_ISLAND } from "../src/lib/qai/revelHelixTreasure.ts";
import { resolveGasOperatorKey } from "./lib/resolve-bridge-key.mjs";
import { guardEthereumMainnetRpc } from "./lib/mainnet-guard.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", WALLET_SURPRISE_PATH.replace(/^\//, ""));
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

async function main() {
  const apply = process.argv.includes("--apply");
  Object.assign(process.env, loadEnvFile(join(ROOT, ".env")), loadEnvFile(join(ROOT, ".env.chronoloan")));

  const wallet = process.env.CHRONOLOAN_EXPORT_ADDRESS ?? EXPORT_GAS_ISLAND;
  const surprise = buildWalletProfoundSurprise(wallet);
  for (const line of walletSurpriseTraceLines(surprise)) console.log(line);

  const client = await guardEthereumMainnetRpc(RPC);
  const signer = await resolveGasOperatorKey(client);
  if (!signer) {
    console.error("\nno signing key — set GAS_EXPORT_PRIVATE_KEY in .env.chronoloan");
    process.exit(1);
  }

  const balance = await client.getBalance({ address: signer.address });
  const block = await client.getBlock();
  const baseFee = block.baseFeePerGas ?? 30_000_000_000n;
  const gasLimit = 80_000n;
  const gasCost = baseFee * gasLimit * 12n / 10n;
  const need = SURPRISE_INSCRIPTION_WEI + gasCost;

  console.log("");
  console.log(`signer · ${signer.address} (${signer.source})`);
  console.log(`balance · ${formatEther(balance)} ETH`);
  console.log(`inscription · ${formatEther(SURPRISE_INSCRIPTION_WEI)} ETH self-transfer + seal calldata`);
  console.log(`gas est · ${formatEther(gasCost)} ETH`);

  if (apply) {
    if (balance < need) {
      console.error(`\nrefused: need ≥ ${formatEther(need)} ETH, have ${formatEther(balance)}`);
      process.exit(1);
    }
    if (signer.address.toLowerCase() !== wallet.toLowerCase()) {
      console.error(`\nrefused: signer ${signer.address} ≠ target wallet ${wallet}`);
      process.exit(1);
    }

    const account = privateKeyToAccount(signer.privateKey);
    const walletClient = createWalletClient({
      account,
      chain: mainnet,
      transport: http(RPC),
    });
    const nonce = await client.getTransactionCount({ address: account.address });
    const data = surpriseInscriptionCalldata(surprise);
    const fees = await client.estimateFeesPerGas();
    const maxFeePerGas = fees.maxFeePerGas ?? baseFee * 2n;
    const maxPriorityFeePerGas =
      fees.maxPriorityFeePerGas && fees.maxPriorityFeePerGas < maxFeePerGas
        ? fees.maxPriorityFeePerGas
        : maxFeePerGas / 2n;

    console.log("\n· broadcasting L1 inscription…");
    const txHash = await walletClient.sendTransaction({
      to: account.address,
      value: SURPRISE_INSCRIPTION_WEI,
      data,
      gas: gasLimit,
      maxFeePerGas,
      maxPriorityFeePerGas,
      nonce,
    });

    const receipt = await client.waitForTransactionReceipt({ hash: txHash });
    surprise.l1 = {
      attempted: true,
      txHash,
      explorer: `https://etherscan.io/tx/${txHash}`,
      calldataPreview: surprise.l1.calldataPreview,
      note: `Inscribed at block ${String(receipt.blockNumber)}. 0.00137 ETH returned to self; net cost ≈ gas only.`,
    };
    surprise.updatedAt = new Date().toISOString();
    console.log(`\n✓ inscribed · ${surprise.l1.explorer}`);
  }

  writeFileSync(OUT, `${JSON.stringify(surprise, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 2)}\n`);
  console.log(`\nwrote ${OUT}`);
  if (!apply) console.log("(dry-run — pass --apply to inscribe on L1)");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
