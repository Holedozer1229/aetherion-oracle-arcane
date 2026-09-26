#!/usr/bin/env node
/**
 * Instant BTC block mine — real dual-SHA256 find at easy difficulty (~ms on CPU).
 *
 *   npm run mine:btc:instant
 *   BTC_BITS_OVERRIDE=0x207fffff npm run mine:btc:instant
 *   BTC_MINE_LIVE=1 BITCOIN_RPC=http://user:pass@127.0.0.1:18443 npm run mine:btc:instant  # regtest only
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  runInstantBtcMine,
  instantBtcMineLines,
  INSTANT_BTC_HONESTY,
} from "../src/lib/instantBtcMine.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/instant-btc-mine.json");

const BITS = process.env.BTC_BITS_OVERRIDE
  ? Number(process.env.BTC_BITS_OVERRIDE)
  : undefined;
const LIVE = process.env.BTC_MINE_LIVE === "1";
const RPC = process.env.BITCOIN_RPC ?? "";

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  INSTANT BTC MINE — Merkaba dual-SHA256 at easy difficulty     ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(INSTANT_BTC_HONESTY);
  console.log("");

  const result = await runInstantBtcMine({
    bitsOverride: BITS,
    liveSubmit: LIVE && !!RPC,
    rpcUrl: RPC || undefined,
  });

  for (const line of instantBtcMineLines(result)) console.log(line);

  writeFileSync(
    OUT,
    `${JSON.stringify(
      result,
      (_, v) => (typeof v === "bigint" ? v.toString() : v),
      2,
    )}\n`,
  );
  console.log(`\nWrote ${OUT}`);

  process.exit(result.found ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
