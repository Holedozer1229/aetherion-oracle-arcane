#!/usr/bin/env node
/**
 * Use real L1 ETH as gas — CREATE2 EXCAL deploy when operator is funded.
 *
 *   npm run gas:use              # dry-run gas budget
 *   npm run gas:use -- --apply   # broadcast CREATE2 if balance ≥ deploy cost
 *
 * Keys (gitignored .env.chronoloan): GAS_EXPORT_PRIVATE_KEY, GAS_OPERATOR_PRIVATE_KEY, or EXPORT_SENDER_PRIVATE_KEY
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import { createPublicClient, createWalletClient, http, formatEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import { resolveGasOperatorKey } from "./lib/resolve-bridge-key.mjs";
import { guardEthereumMainnetRpc } from "./lib/mainnet-guard.mjs";
import {
  CREATE2_FACTORY,
  CREATE2_SALT32,
  EXCAL_BYTECODE_PATH,
  encodeExcalInitCode,
  factoryCalldata,
  predictExcalCreate2,
} from "../src/lib/eip7949Excal.ts";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/gas-operator-status.json");
const BIN = join(ROOT, EXCAL_BYTECODE_PATH);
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

function loadBytecode() {
  if (!existsSync(BIN)) return null;
  const hex = readFileSync(BIN, "utf8").trim();
  return hex ? (hex.startsWith("0x") ? hex : `0x${hex}`) : null;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const env = {
    ...loadEnvFile(join(ROOT, ".env")),
    ...loadEnvFile(join(ROOT, ".env.chronoloan")),
    ...process.env,
  };
  Object.assign(process.env, env);

  if (!existsSync(BIN)) {
    mkdirSync(join(ROOT, "build/contracts"), { recursive: true });
    execSync(
      "npx --yes solc@0.8.19 --bin --abi contracts/CamelotScavenger.sol -o build/contracts",
      { cwd: ROOT, stdio: "inherit" },
    );
  }

  const client = await guardEthereumMainnetRpc(RPC);
  const signer = await resolveGasOperatorKey(client);
  const block = await client.getBlock();
  const deployGas = 2_500_000n;
  const deployCost = (block.baseFeePerGas ?? 50_000_000n) * deployGas;
  const transferGas = 21_000n;
  const transferCost = (block.baseFeePerGas ?? 50_000_000n) * transferGas;

  const watchAddresses = [
    env.GAS_OPERATOR_ADDRESS,
    env.EXPORT_SENDER_ADDRESS,
    env.CHRONOLOAN_EXPORT_ADDRESS,
    "0x0a8Fc6a8115f7f328D7272cC51bBD13FD138aEA5",
  ].filter(Boolean);

  const balances = [];
  for (const a of [...new Set(watchAddresses)]) {
    balances.push({ address: a, wei: (await client.getBalance({ address: a })).toString() });
  }

  console.log("USE REAL L1 ETH AS GAS");
  console.log(`deploy est · ${formatEther(deployCost)} ETH (${deployGas} gas)`);
  console.log(`transfer est · ${formatEther(transferCost)} ETH`);
  console.log("");

  for (const b of balances) {
    console.log(`  ${b.address} · ${formatEther(BigInt(b.wei))} ETH`);
  }

  let txHash = null;
  let note = "Dry-run — pass --apply to broadcast CREATE2";
  let broadcast = false;

  if (!signer) {
    note = "No funded gas key — set GAS_EXPORT_PRIVATE_KEY (0x0a8Fc6…) or EXPORT_SENDER_PRIVATE_KEY";
  } else {
    const opWei = await client.getBalance({ address: signer.address });
    console.log("");
    console.log(`operator · ${signer.address} (${signer.source})`);
    console.log(`operator balance · ${formatEther(opWei)} ETH`);

    const creation = loadBytecode();
    const initCode = creation ? encodeExcalInitCode(creation, TREASURE_VAULT) : null;
    const predicted = initCode ? predictExcalCreate2(initCode) : null;
    const predCode = predicted ? await client.getCode({ address: predicted }) : "0x";
    const hasCode = predCode && predCode !== "0x";

    if (!initCode || !predicted) {
      note = "CamelotScavenger bytecode missing — solc compile failed";
    } else if (hasCode) {
      note = `CREATE2 already live at ${predicted}`;
    } else if (opWei < deployCost) {
      note = `Operator underfunded: need ~${formatEther(deployCost)} ETH, have ${formatEther(opWei)}`;
    } else if (apply) {
      const account = privateKeyToAccount(signer.privateKey);
      const wallet = createWalletClient({ account, chain: mainnet, transport: http(RPC) });
      txHash = await wallet.sendTransaction({
        to: CREATE2_FACTORY,
        data: factoryCalldata(initCode, CREATE2_SALT32),
        gas: deployGas,
      });
      broadcast = true;
      note = `CREATE2 deploy broadcast · ${txHash}`;
    } else {
      note = `Ready — operator can fund CREATE2 (~${formatEther(deployCost)} ETH)`;
    }
  }

  const artifact = {
    kind: "gas-operator-status",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    apply,
    operator: signer ? { address: signer.address, source: signer.source } : null,
    deployCostWei: deployCost.toString(),
    deployCostEth: Number(deployCost) / 1e18,
    balances,
    broadcast,
    txHash,
    note,
    honesty: {
      realL1GasOnly: true,
      doesNotMint137Eth: true,
    },
  };

  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
  console.log("");
  console.log(note);
  console.log(`artifact · ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
