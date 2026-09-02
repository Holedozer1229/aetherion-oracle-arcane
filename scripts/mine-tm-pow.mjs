#!/usr/bin/env node
/**
 * Mine with TetraMerkaba-PoW (TM-PoW) — RandomX replacement for EXCAL lab.
 * Uses Monero network height as context but TM-PoW hash (NOT rx/0).
 *
 *   npm run mine:tm-pow
 *   TM_BITS=12 npm run mine:tm-pow
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { composeMerkabaMoneroJob } from "../src/lib/mining/merkabaMoneroMine.ts";
import {
  mineTetraMerkabaPow,
  buildMoneroLabPreimage,
  tmPowTraceLines,
  TM_POW_HONESTY,
  TM_POW_ALGO,
} from "../src/lib/mining/tetraMerkabaPow.ts";
import { fetchMineTemplateMeta } from "../src/lib/bitcoinBlockMine.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/tm-pow-mine.json");
const BITS = Number(process.env.TM_BITS || 14);
const MAX_HASHES = Number(process.env.TM_MAX_HASHES || 800_000);

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  TM-PoW — TetraMerkaba replaces RandomX (EXCAL lab only)       ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(TM_POW_HONESTY);
  console.log("");

  for (const line of tmPowTraceLines("tm-pow-lab")) console.log(line);

  const job = await composeMerkabaMoneroJob({ algorithm: "tm-pow" });
  const meta = await fetchMineTemplateMeta().catch(() => null);

  // Lab blob: bind merkaba seal + monero height (not a live RandomX blob)
  const base = new TextEncoder().encode(
    `tm-pow|h${job.network.height}|${job.merkabaSeal}|${job.tetraTipHash.slice(0, 32)}`,
  );
  const blob76 = new Uint8Array(76);
  blob76.set(base.subarray(0, Math.min(76, base.length)));

  console.log(`\n==> TM-PoW mine bits=${BITS} maxHashes=${MAX_HASHES}`);
  console.log(`    monero context h${job.network.height} (context only — not rx/0)`);

  const result = mineTetraMerkabaPow({
    buildPreimage: (nonce) => buildMoneroLabPreimage({ blob76, nonce }),
    bits: BITS,
    maxHashes: MAX_HASHES,
    powOptions: { scratchpadKiB: 128, rounds: 512 },
  });

  const report = {
    kind: "tm-pow-mine",
    algorithm: TM_POW_ALGO,
    updatedAt: new Date().toISOString(),
    replacesRandomX: "EXCAL-lab-only",
    honesty: TM_POW_HONESTY,
    moneroContext: job.network,
    merkabaJob: {
      seal: job.merkabaSeal,
      tetraTip: job.tetraTipHash,
    },
    bits: BITS,
    mine: result,
    randomXNote: "Monero pools and nodes require rx/0 — this hash is TM-PoW only",
    powNote: job.powNote,
    btcTipContext: meta?.tip ?? null,
  };

  writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`\nfound: ${result.found}`);
  console.log(`hashes: ${result.hashesTried}`);
  if (result.digestHex) console.log(`digest: ${result.digestHex}`);
  console.log(`Wrote ${OUT}`);

  if (!result.found) {
    console.log("\nIncrease TM_MAX_HASHES or lower TM_BITS for demo find.");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
