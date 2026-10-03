#!/usr/bin/env node
/**
 * Harden Unity Field receipt — bind seal + block + EIP-191 bundle.
 *
 *   npm run unity:field:harden
 *   npm run unity:field:harden -- --apply
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { privateKeyToAccount } from "viem/accounts";
import {
  buildUnityFieldHardenedReceipt,
  signUnityFieldHardenedReceipt,
  verifyUnityFieldHardenedReceipt,
  hardenedReceiptTraceLines,
  UNITY_HARDENED_PATH,
} from "../src/lib/qai/unityFieldHardenedReceipt.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", UNITY_HARDENED_PATH.replace(/^\//, ""));
const UNITY_RECEIPT = join(ROOT, "public/treasure/unity-field-receipt.json");

function loadEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq < 0) continue;
    let val = t.slice(eq + 1);
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[t.slice(0, eq)] = val;
  }
  return out;
}

async function main() {
  Object.assign(process.env, loadEnvFile(join(ROOT, ".env")), loadEnvFile(join(ROOT, ".env.chronoloan")));

  if (!existsSync(UNITY_RECEIPT)) {
    console.error("Missing unity-field-receipt.json — run unity:field:inscribe -- --apply first");
    process.exit(1);
  }

  const unityReceipt = JSON.parse(readFileSync(UNITY_RECEIPT, "utf8"));
  const pk = process.env.GAS_EXPORT_PRIVATE_KEY ?? process.env.EXPORT_SENDER_PRIVATE_KEY;
  const account = pk ? privateKeyToAccount(pk.startsWith("0x") ? pk : `0x${pk}`) : null;
  const wallet =
    account?.address ??
    unityReceipt.l1?.from ??
    "0x0a8Fc6a8115f7f328D7272cC51bBD13FD138aEA5";

  let artifact = buildUnityFieldHardenedReceipt({ unityReceipt, wallet });

  if (process.argv.includes("--apply") && pk) {
    artifact = await signUnityFieldHardenedReceipt(artifact, pk.startsWith("0x") ? pk : `0x${pk}`);
    console.log("· signed EIP-191 personal + validator-bound");
  } else if (process.argv.includes("--apply")) {
    console.log("· unsigned bundle (set GAS_EXPORT_PRIVATE_KEY to sign)");
  }

  const verification = await verifyUnityFieldHardenedReceipt(artifact, wallet);

  for (const line of hardenedReceiptTraceLines(artifact)) console.log(line);
  console.log("");
  console.log("── verification ──");
  for (const c of verification.checks) {
    console.log(`  ${c.pass ? "✓" : "✗"} ${c.id}`);
  }
  console.log(`bundle ok · ${verification.ok && artifact.unity.sealMatchesRecomputed}`);

  if (process.argv.includes("--apply")) {
    writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
    console.log(`\nwrote ${OUT}`);
  } else {
    console.log("\n(dry-run — pass --apply to sign + write artifact)");
  }

  if (!artifact.unity.sealMatchesRecomputed) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
