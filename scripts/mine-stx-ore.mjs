#!/usr/bin/env node
/**
 * STX Ore Shares — CPU ore deposit + PoX sim + optional Stacks PoX probe.
 *
 * Writes public/treasure/stx-ore-shares.json.
 *
 *   npm run mine:stx-ore
 *   STX_ORE_LIVE=1 npm run mine:stx-ore
 *   STX_ORE_BITS=10 STACKS_RPC=https://api.hiro.so npm run mine:stx-ore
 */
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  STX_ORE_SHARES_PATH,
  runStxOreMine,
  stxOreSharesTraceLines,
} from "../src/lib/stxOreShares.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/stx-ore-shares.json");
const TETRA = join(ROOT, "public/treasure/tetra-pow.json");
const LIVE = process.env.STX_ORE_LIVE === "1" || process.env.STX_ORE_LIVE === "true";
const BITS = Number(process.env.STX_ORE_BITS || 14);
const MAX_HASHES = Number(process.env.STX_ORE_MAX_HASHES || 400_000);
const POX_CYCLES = Number(process.env.STX_ORE_POX_CYCLES || 1);

function loadTetraTip() {
  if (!existsSync(TETRA)) return null;
  try {
    const tetra = JSON.parse(readFileSync(TETRA, "utf8"));
    return tetra.tip?.hash ?? tetra.genesis?.hash ?? null;
  } catch {
    return null;
  }
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  STX ORE SHARES — CPU ore deposit · PoX sim · ledger only      ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log("Real Stacks uses PoX stacking (BTC-anchored), NOT CPU PoW.");
  console.log(`Mode: ${LIVE ? "live probe" : "dry-run"} · bits=${BITS}`);
  console.log("");

  const tetraTipHash = loadTetraTip();
  if (tetraTipHash) {
    console.log(`Tetra tip bind: ${tetraTipHash.slice(0, 20)}…`);
  } else {
    console.log("Tetra tip: none — run npm run tetra:mine for attestation bind");
  }
  console.log("");

  const report = await runStxOreMine({
    bits: BITS,
    maxHashes: MAX_HASHES,
    poxCycles: POX_CYCLES,
    stacksRpc: process.env.STACKS_RPC ?? process.env.HIRO_API,
    stacksNetwork: process.env.STACKS_NETWORK === "testnet" ? "testnet" : "mainnet",
    tetraTipHash,
    live: LIVE,
  });

  writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);

  for (const line of stxOreSharesTraceLines(report)) {
    console.log(line);
  }
  console.log("");
  console.log(`Wrote ${OUT}`);
  console.log(`Artifact path: ${STX_ORE_SHARES_PATH}`);
}

main().catch((err) => {
  console.error("mine-stx-ore crashed:", err?.message ?? err);
  process.exit(1);
});
