#!/usr/bin/env node
/**
 * Negative-result lab — Unity Field does NOT break secp256k1.
 *
 *   npm run unity:crypto-negative
 *   npm run unity:crypto-negative -- --apply
 */
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  runUnityFieldCryptoNegativeLab,
  unityCryptoNegativeTraceLines,
  UNITY_CRYPTO_NEGATIVE_PATH,
} from "../src/lib/qai/unityFieldCryptoNegative.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", UNITY_CRYPTO_NEGATIVE_PATH.replace(/^\//, ""));

async function main() {
  const result = await runUnityFieldCryptoNegativeLab();
  for (const line of unityCryptoNegativeTraceLines(result)) console.log(line);

  if (process.argv.includes("--apply")) {
    writeFileSync(OUT, `${JSON.stringify(result, null, 2)}\n`);
    console.log(`\nwrote ${OUT}`);
  } else {
    console.log("\n(dry-run — pass --apply to write artifact)");
  }

  if (!result.allPass) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
