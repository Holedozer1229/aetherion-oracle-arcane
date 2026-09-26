#!/usr/bin/env node
/**
 * Cross-chain CPU mining orchestrator — parallel honest hunts.
 *
 * Default dry-run. Writes public/treasure/cross-chain-mine.json.
 *
 *   npm run mine:crosschain
 *   CROSSCHAIN_MINE_LIVE=1 npm run mine:crosschain
 *   CROSSCHAIN_MAX_WORKERS=6 npm run mine:crosschain
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CROSS_CHAIN_MINE_PATH,
  crossChainMineTraceLines,
  detectAvailableNetworks,
  runCrossChainMine,
} from "../src/lib/crossChainCpuMine.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/cross-chain-mine.json");
const LIVE = process.env.CROSSCHAIN_MINE_LIVE === "1" || process.env.CROSSCHAIN_MINE_LIVE === "true";
const MAX_WORKERS = Number(process.env.CROSSCHAIN_MAX_WORKERS || 4);
const BTC_MAX = Number(process.env.BTC_MAX_HASHES || 5_000);

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  CROSS-CHAIN CPU MINE — honest parallel network hunts          ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode: ${LIVE ? "live probes" : "dry-run"}`);
  console.log(`Max workers: ${MAX_WORKERS}`);
  console.log("137 ETH: PROOF_LEDGER_CLAIM tier — separate from CPU mine yields");
  console.log("");

  const env = {
    sepoliaRpc: process.env.SEPOLIA_RPC ?? process.env.ETHEREUM_SEPOLIA_RPC,
    holeskyRpc: process.env.HOLESKY_RPC,
    zksyncRpc: process.env.ZKSYNC_RPC,
    baseRpc: process.env.BASE_RPC,
    arbitrumRpc: process.env.ARBITRUM_RPC,
    solanaDevnetRpc: process.env.SOLANA_DEVNET_RPC ?? process.env.SOLANA_RPC,
    btcMaxHashes: BTC_MAX,
  };

  const available = detectAvailableNetworks(env);
  console.log(`Networks detected: ${available.join(", ")}`);
  console.log("");

  const report = await runCrossChainMine({
    networkIds: available,
    maxWorkers: MAX_WORKERS,
    env,
    live: LIVE,
  });

  writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);

  for (const line of crossChainMineTraceLines(report)) {
    console.log(line);
  }
  console.log("");
  console.log(`Wrote ${OUT}`);
}

main().catch((err) => {
  console.error("cross-chain-mine crashed:", err?.message ?? err);
  process.exit(1);
});
