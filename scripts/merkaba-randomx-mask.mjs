#!/usr/bin/env node
/**
 * Merkaba × RandomX mask investigation — status artifact + honesty trace.
 *
 *   npm run mine:merkaba-randomx-mask
 *
 * Writes: public/treasure/merkaba-randomx-mask.json
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildMerkabaRandomXMaskStatus } from "../src/lib/mining/merkabaMoneroMine.ts";
import {
  merkabaRandomXMaskTraceLines,
  MERKABA_RANDOMX_MASK_HONESTY,
} from "../src/lib/mining/merkabaRandomXMask.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/merkaba-randomx-mask.json");

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  MERKABA × RANDOMX MASK — cryptographic honesty (fail-closed) ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(MERKABA_RANDOMX_MASK_HONESTY);
  console.log("");

  const status = buildMerkabaRandomXMaskStatus();

  for (const line of merkabaRandomXMaskTraceLines(status)) console.log(line);

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(status, null, 2)}\n`);
  console.log(`\nWrote ${OUT}`);
  console.log(`verdict: ${status.verdict}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
