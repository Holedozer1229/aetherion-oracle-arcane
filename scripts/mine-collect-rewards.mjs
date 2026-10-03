#!/usr/bin/env node
/**
 * Unified mine-and-collect orchestrator.
 *
 * Sequence: mine all networks → consolidate recoverable → collect to operator wallet.
 * Writes public/treasure/mine-collect-rewards.json.
 *
 *   npm run mine:collect
 *   MINE_COLLECT_LIVE=1 npm run mine:collect
 *
 * Uses loadProjectEnv for TREASURE_BRIDGE_PRIVATE_KEY and RPC overrides.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadProjectEnv } from "../src/lib/loadProjectEnv.ts";
import {
  isMineCollectLive,
  mineCollectTraceLines,
  runMineCollectOrchestrator,
} from "../src/lib/mineCollectRewards.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
loadProjectEnv(ROOT);

const LIVE = isMineCollectLive(process.env);

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  MINE & COLLECT — mine all networks → collect real rewards     ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode: ${LIVE ? "LIVE (fail-closed)" : "dry-run"}`);
  console.log("137 ETH: proof-ledger only — excluded from collected totals");
  console.log("");

  const report = await runMineCollectOrchestrator({
    root: ROOT,
    live: LIVE,
    writeArtifacts: true,
    sepoliaRpc: process.env.SEPOLIA_RPC ?? process.env.ETHEREUM_SEPOLIA_RPC,
    holeskyRpc: process.env.HOLESKY_RPC,
    solanaDevnetRpc: process.env.SOLANA_DEVNET_RPC ?? process.env.SOLANA_RPC,
  });

  for (const line of mineCollectTraceLines(report)) {
    console.log(line);
  }

  console.log("");
  console.log(`Wrote public/treasure/mine-collect-rewards.json`);
  console.log(`Verdict: ${report.verdict}`);

  if (LIVE && report.totals.txHashes.length === 0) {
    process.exit(2);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("mine-collect-rewards crashed:", err?.message ?? err);
  process.exit(1);
});
