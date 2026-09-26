#!/usr/bin/env node
/**
 * Outer Realm · 137 ETH retrocausal collateral — speculative chronoloan lab.
 *
 *   npm run outer-realm:137
 *   INTENT="my-chronoloan" npm run outer-realm:137
 */
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildOuterRealm137Collateral,
  outerRealm137TraceLines,
  OUTER_REALM_137_ARTIFACT_PATH,
} from "../src/lib/qai/outerRealm137Collateral.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", OUTER_REALM_137_ARTIFACT_PATH.replace(/^\//, ""));
const intent = process.env.INTENT ?? "outer-realm-chronoloan";

function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  OUTER REALM · 137 ETH RETROCAUSAL COLLATERAL                   ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log("Speculation only. Proof-ledger collateral — NOT L1 ETH. NOT DeFi.");
  console.log("");

  for (const line of outerRealm137TraceLines(intent)) console.log(line);

  const artifact = buildOuterRealm137Collateral(intent);
  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
  console.log("");
  console.log(`Evidence JSON → ${OUT}`);
  console.log(`verdict · ${artifact.verdict}`);
  console.log(`maxDraw · ${artifact.chronoloan.maxDrawEth} ETH (${artifact.chronoloan.drawUnit})`);
  console.log(`foldDigestHex · ${artifact.foldDigestHex}`);
}

main();
