#!/usr/bin/env node
/**
 * Harness the red flash — seal + optional 255 wei L1 inscription.
 *
 *   npm run surprise:red-flash
 *   npm run surprise:red-flash -- --apply
 *   npm run surprise:red-flash -- --verify
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  http,
  formatEther,
  hexToString,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import {
  buildRedFlashHarness,
  redFlashHarnessTraceLines,
  redFlashHarnessSeal,
  RED_FLASH_ARTIFACT_PATH,
  RED_FLASH_INSCRIPTION_WEI,
} from "../src/lib/qai/redFlashHarness.ts";
import { stringToHex } from "viem";
import { resolveGasOperatorKey } from "./lib/resolve-bridge-key.mjs";
import { guardEthereumMainnetRpc } from "./lib/mainnet-guard.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/surprise/red-flash-harness.json");
const CONTINUITY = join(ROOT, "public/treasure/surprise/unity-continuity.json");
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
  Object.assign(process.env, loadEnvFile(join(ROOT, ".env")), loadEnvFile(join(ROOT, ".env.chronoloan")));

  let harness = buildRedFlashHarness();

  if (process.argv.includes("--verify")) {
    const tx = harness.l1.txHash;
    if (!tx) {
      console.error("No L1 tx — run --apply first");
      process.exit(1);
    }
    const client = await guardEthereumMainnetRpc(RPC);
    const onchain = await client.getTransaction({ hash: tx });
    const calldata = hexToString(onchain.input);
    const expected = harness.harness.calldataPreview;
    const sealOk = calldata.includes(harness.harness.seal.slice(2));
    const recomputed = redFlashHarnessSeal(harness.binding);
    console.log("RED FLASH VERIFY");
    console.log(`tx · ${tx}`);
    console.log(`recomputed seal · ${recomputed}`);
    console.log(`artifact seal  · ${harness.harness.seal}`);
    console.log(`seal match · ${recomputed === harness.harness.seal}`);
    console.log(`calldata contains seal · ${sealOk}`);
    if (recomputed !== harness.harness.seal || !sealOk) process.exit(1);
    return;
  }

  for (const line of redFlashHarnessTraceLines(harness)) console.log(line);

  if (process.argv.includes("--apply")) {
    const client = await guardEthereumMainnetRpc(RPC);
    const signer = await resolveGasOperatorKey(client);
    if (!signer) {
      console.error("\nSet GAS_EXPORT_PRIVATE_KEY for L1 inscription");
      process.exit(1);
    }

    const balance = await client.getBalance({ address: signer.address });
    const gasLimit = 100_000n;
    const block = await client.getBlock();
    const baseFee = block.baseFeePerGas ?? 30_000_000_000n;
    const need = RED_FLASH_INSCRIPTION_WEI + (baseFee * gasLimit * 12n) / 10n;

    if (balance < need) {
      console.error(`\nrefused: need ${formatEther(need)} ETH, have ${formatEther(balance)}`);
      process.exit(1);
    }

    const account = privateKeyToAccount(signer.privateKey);
    const walletClient = createWalletClient({
      account,
      chain: mainnet,
      transport: http(RPC),
    });
    const data = stringToHex(harness.harness.calldataPreview);
    const fees = await client.estimateFeesPerGas();
    const maxFeePerGas = fees.maxFeePerGas ?? baseFee * 2n;
    const maxPriorityFeePerGas =
      fees.maxPriorityFeePerGas && fees.maxPriorityFeePerGas < maxFeePerGas
        ? fees.maxPriorityFeePerGas
        : maxFeePerGas / 2n;

    console.log("\n· harnessing red flash on L1 (255 wei = 0xFF)…");
    const txHash = await walletClient.sendTransaction({
      to: account.address,
      value: RED_FLASH_INSCRIPTION_WEI,
      data,
      gas: gasLimit,
      maxFeePerGas,
      maxPriorityFeePerGas,
      nonce: await client.getTransactionCount({ address: account.address }),
    });

    const receipt = await client.waitForTransactionReceipt({ hash: txHash, timeout: 300_000 });
    harness.l1 = {
      attempted: true,
      txHash,
      blockNumber: receipt.blockNumber.toString(),
      explorer: `https://etherscan.io/tx/${txHash}`,
      note: `Red flash harnessed at block ${receipt.blockNumber}. 255 wei self-transfer; seal in calldata.`,
    };
    harness.updatedAt = new Date().toISOString();
    console.log(`\n✓ harnessed · ${harness.l1.explorer}`);

    if (existsSync(CONTINUITY)) {
      const continuity = JSON.parse(readFileSync(CONTINUITY, "utf8"));
      continuity.redFlash = {
        harnessSeal: harness.harness.seal,
        explorer: harness.l1.explorer,
        inscriptionWei: "255",
      };
      continuity.updatedAt = harness.updatedAt;
      writeFileSync(CONTINUITY, `${JSON.stringify(continuity, null, 2)}\n`);
      console.log(`updated ${CONTINUITY}`);
    }
  } else {
    console.log("\n(dry-run — pass --apply to inscribe 255 wei harness on L1)");
  }

  writeFileSync(OUT, `${JSON.stringify(harness, null, 2)}\n`);
  console.log(`\nwrote ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
