#!/usr/bin/env npx tsx
/**
 * Deep dust discovery — surfaces beyond PR #91 findAllDust.
 *
 *   npm run find:dust:deep
 *   AETHERION_MNEMONIC="..." npm run find:dust:deep
 *   POOL_WALLET=bc1q... npm run find:dust:deep
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEEP_DUST_SCAN_PATH, runDeepDustScan } from "../src/lib/findAllDustDeep.ts";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/deep-dust-scan.json");

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  DEEP DUST SCAN — airdrops, testnets, HD, pools, refunds      ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");

  let signer: ReturnType<typeof resolveBridgeKey> = null;
  try {
    signer = resolveBridgeKey();
  } catch {
    signer = null;
  }

  const report = await runDeepDustScan({
    treasureDir: join(ROOT, "public/treasure"),
    keyedAddress: signer?.address ?? null,
    signerPresent: !!signer,
    signerSource: signer?.source ?? null,
    mnemonic: process.env.AETHERION_MNEMONIC ?? null,
    poolWallets: process.env.POOL_WALLET ? [process.env.POOL_WALLET] : [],
  });

  writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);

  console.log(`Surfaces probed: ${report.surfacesProbed.join(", ")}`);
  console.log(`Base new finds:  ${report.newFinds.length - report.deepNewFinds.length}`);
  console.log(`Deep new finds:  ${report.deepNewFinds.length}`);
  console.log(`HD sweep:        ${report.hdSweep.enabled ? `${report.hdSweep.pathsChecked} paths` : "disabled (no mnemonic)"}`);
  console.log(`Pool probe:      ${report.poolProbe.note}`);
  console.log("");
  console.log("Airdrop surfaces:");
  for (const a of report.airdropSurfaces) {
    console.log(`  [${a.claimable ? "claimable" : "blocked"}] ${a.label} — gas ~${a.gasNeededEth} ETH`);
  }
  console.log("");
  if (report.deepNewFinds.length > 0) {
    console.log("Deep findings:");
    for (const h of report.deepNewFinds.slice(0, 10)) {
      console.log(`  [${h.deepSurface}] ${h.chain} ${h.amountDisplay} ${h.symbol} (~$${h.usd})`);
    }
  }
  console.log("");
  console.log(report.honestDeepSummary);
  console.log("");
  console.log(`Wrote ${DEEP_DUST_SCAN_PATH}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
