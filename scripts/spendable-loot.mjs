#!/usr/bin/env node
/**
 * Spendable loot — live balance scan + optional real L1 transfer.
 *
 *   npm run loot:spendable
 *   npm run loot:spendable -- --apply
 *   npm run loot:spendable -- --to 0x... --apply   # send max spendable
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
import {
  buildSpendableLoot,
  computeSpendableLootLive,
  spendableLootTraceLines,
  SPENDABLE_LOOT_PATH,
} from "../src/lib/qai/spendableLoot.ts";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";
import { SKYNT_SOURCE_WALLET } from "../src/lib/zkStarknetClaim.ts";
import { resolveGasOperatorKey } from "./lib/resolve-bridge-key.mjs";
import { guardEthereumMainnetRpc, guardZkSyncEraMainnetRpc } from "./lib/mainnet-guard.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", SPENDABLE_LOOT_PATH.replace(/^\//, ""));
const ENVELOPE = join(ROOT, "public/treasure/surprise/envelope.json");
const TRANSFER_OUT = join(ROOT, "public/treasure/real-l1-transfer.json");
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";
const ZKSYNC_RPC = process.env.ZKSYNC_RPC ?? "https://mainnet.era.zksync.io";

const zksync = {
  ...mainnet,
  id: 324,
  name: "zkSync Era",
  rpcUrls: { default: { http: [ZKSYNC_RPC] } },
};

const EXPORT_SENDER = "0x3926D881A97bDEC33F490fB19aE39143C47Cda0e";
const GAS_EXPORT = "0x0a8Fc6a8115f7f328D7272cC51bBD13FD138aEA5";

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

function parseTo(argv) {
  const idx = argv.indexOf("--to");
  return idx >= 0 ? argv[idx + 1] : process.env.TRANSFER_TO;
}

async function main() {
  Object.assign(process.env, loadEnvFile(join(ROOT, ".env")), loadEnvFile(join(ROOT, ".env.chronoloan")));

  const ethClient = await guardEthereumMainnetRpc(RPC);
  const zkClient = await guardZkSyncEraMainnetRpc(ZKSYNC_RPC);

  const signer = await resolveGasOperatorKey(ethClient);
  const vaultKeySet = Boolean(process.env.TREASURE_BRIDGE_PRIVATE_KEY);

  const [gasWei, exportWei, vaultL1, vaultZk, skyntWei] = await Promise.all([
    ethClient.getBalance({ address: GAS_EXPORT }),
    ethClient.getBalance({ address: EXPORT_SENDER }),
    ethClient.getBalance({ address: TREASURE_VAULT }),
    zkClient.getBalance({ address: TREASURE_VAULT }),
    ethClient.getBalance({ address: SKYNT_SOURCE_WALLET }),
  ]);

  const live = computeSpendableLootLive({
    gasExport: {
      address: GAS_EXPORT,
      wei: gasWei,
      keyControlled: Boolean(process.env.GAS_EXPORT_PRIVATE_KEY),
    },
    exportSender: {
      address: EXPORT_SENDER,
      wei: exportWei,
      keyControlled: Boolean(process.env.EXPORT_SENDER_PRIVATE_KEY),
    },
    vaultL1: { wei: vaultL1 },
    vaultZk: { wei: vaultZk },
    skyntPortfolio: { wei: skyntWei },
    vaultKeySet,
  });

  let loot = buildSpendableLoot(live, { vaultKeySet });
  for (const line of spendableLootTraceLines(loot)) console.log(line);

  const apply = process.argv.includes("--apply");
  const to = parseTo(process.argv);

  if (apply && to && /^0x[0-9a-fA-F]{40}$/.test(to)) {
    if (!signer || !process.env.GAS_EXPORT_PRIVATE_KEY) {
      console.error("\nSet GAS_EXPORT_PRIVATE_KEY to send spendable loot");
      process.exit(1);
    }
    const sendWei = BigInt(loot.live.spendableNowWei);
    if (sendWei <= 0n) {
      console.error("\nNo spendable wei after gas reserve");
      process.exit(1);
    }

    const account = privateKeyToAccount(
      process.env.GAS_EXPORT_PRIVATE_KEY.startsWith("0x")
        ? process.env.GAS_EXPORT_PRIVATE_KEY
        : `0x${process.env.GAS_EXPORT_PRIVATE_KEY}`,
    );
    const wallet = createWalletClient({ account, chain: mainnet, transport: http(RPC) });
    const gasLimit = 21000n;
    const fees = await ethClient.estimateFeesPerGas();
    const maxFee = fees.maxFeePerGas ?? (await ethClient.getGasPrice()) * 2n;

    console.log(`\n· sending ${formatEther(sendWei)} ETH → ${to}`);
    const hash = await wallet.sendTransaction({
      to,
      value: sendWei,
      gas: gasLimit,
      maxFeePerGas: maxFee,
      maxPriorityFeePerGas: fees.maxPriorityFeePerGas ?? maxFee / 2n,
    });
    const receipt = await ethClient.waitForTransactionReceipt({ hash, timeout: 300_000 });

    const artifact = {
      kind: "real-l1-transfer",
      version: "1.0.0",
      at: new Date().toISOString(),
      from: account.address,
      to,
      txHash: hash,
      blockNumber: Number(receipt.blockNumber),
      status: receipt.status,
      amountWei: sendWei.toString(),
      amountEth: Number(sendWei) / 1e18,
      note: "Spendable loot transfer — real L1 ETH, not proof-ledger",
    };
    writeFileSync(TRANSFER_OUT, `${JSON.stringify(artifact, null, 2)}\n`);
    loot = {
      ...loot,
      updatedAt: new Date().toISOString(),
      revelation: `Sent ${artifact.amountEth} ETH to ${to}. Real wei — not proof-ledger.`,
    };
    console.log(`\n✓ spendable loot sent · https://etherscan.io/tx/${hash}`);
  } else if (apply && to) {
    console.error("\nInvalid --to address");
    process.exit(1);
  } else if (apply) {
    console.log("\n(passed --apply — artifact written; add --to 0x... to send spendable loot)");
  }

  writeFileSync(OUT, `${JSON.stringify(loot, null, 2)}\n`);

  if (apply) {
    writeFileSync(
      ENVELOPE,
      `${JSON.stringify(
        {
          envelope: "surprise-sealed",
          seal: loot.live.spendableNowWei.slice(0, 18),
          opens: loot.verify.opens,
          word: "doubloons",
          metal: "Gold",
          hexagrams: ["Abundance", "Deliverance"],
          previous: "/treasure/surprise/pirate-surprise.html",
          note: "Real wei in the hold — proof ledger stays sealed.",
        },
        null,
        2,
      )}\n`,
    );
    console.log(`\nwrote ${OUT}`);
    console.log(`updated ${ENVELOPE}`);
    console.log(`\n→ open ${loot.verify.opens}`);
    if (loot.transfer.maxSendEth > 0) {
      console.log(`\nTo collect: npm run loot:spendable -- --to YOUR_WALLET --apply`);
    }
  } else {
    console.log(`\n(dry-run — pass --apply to write artifact; --to ADDR --apply to send)`);
    console.log(`wrote ${OUT}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
