#!/usr/bin/env node
/**
 * Merkaba-compatible coin scan — ranks PoW chains by honest CPU viability.
 *
 *   npm run scan:merkaba-coins
 *
 * Writes: public/treasure/merkaba-compatible-coins.json
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  merkabaCompatibleCoinsTraceLines,
  MERKABA_COMPATIBLE_COINS_HONESTY,
  scanMerkabaCompatibleCoins,
} from "../src/lib/mining/merkabaCompatibleCoins.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/merkaba-compatible-coins.json");

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  MERKABA COMPATIBLE COINS — honest PoW algorithm scan         ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(MERKABA_COMPATIBLE_COINS_HONESTY);
  console.log("");

  const scan = scanMerkabaCompatibleCoins();

  for (const line of merkabaCompatibleCoinsTraceLines(scan)) console.log(line);

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(scan, null, 2)}\n`);
  console.log(`\nWrote ${OUT}`);
  console.log(
    `best CPU: ${scan.summary.bestCpuCandidateId} · compatible: ${scan.summary.merkabaCompatibleCount}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
