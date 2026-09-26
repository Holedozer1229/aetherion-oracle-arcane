#!/usr/bin/env node
/**
 * Verify RPC endpoints resolve to mainnet chainIds only.
 *
 *   npm run mainnet:verify
 *   npm run mainnet:verify -- --apply   # write mainnet-only.json artifact
 */
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { guardEthereumMainnetRpc, guardZkSyncEraMainnetRpc } from "./lib/mainnet-guard.mjs";
import { buildMainnetOnlyPolicy } from "../src/lib/mainnetOnly.ts";
import { ethereumRpc, zksyncRpc } from "../src/lib/mainnetRpc.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/mainnet-only.json");

async function main() {
  const ethRpc = ethereumRpc();
  const zkRpc = zksyncRpc();

  console.log("MAINNET ONLY");
  console.log("═".repeat(60));
  console.log(`ETHEREUM_RPC · ${ethRpc}`);
  const ethClient = await guardEthereumMainnetRpc(ethRpc);
  const ethId = await ethClient.getChainId();
  console.log(`  chainId · ${ethId} ✓`);

  console.log(`ZKSYNC_RPC · ${zkRpc}`);
  const zkClient = await guardZkSyncEraMainnetRpc(zkRpc);
  const zkId = await zkClient.getChainId();
  console.log(`  chainId · ${zkId} ✓ (zkSync Era mainnet)`);

  console.log("");
  console.log("Refused for treasure ops: Sepolia (11155111), Hardhat (31337), Cardona (2442), zkSync Sepolia (280)");
  console.log("EIP-7949 genesis: chainId 1 — select Ethereum Mainnet in wallet, not Localhost");
  console.log("137 ETH: proof-ledger on mainnet attestation only — not spendable L1 wei");

  const policy = buildMainnetOnlyPolicy();
  policy.ethereum.rpcDefault = ethRpc;
  policy.zksyncEra.rpcDefault = zkRpc;

  if (process.argv.includes("--apply")) {
    writeFileSync(OUT, `${JSON.stringify(policy, null, 2)}\n`);
    console.log(`\nwrote ${OUT}`);
  } else {
    console.log("\n(dry-run — pass --apply to write mainnet-only.json)");
  }
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
