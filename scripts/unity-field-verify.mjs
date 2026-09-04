#!/usr/bin/env node
/**
 * Verify Unity Field L1 receipt — recompute seal from Etherscan tx inputs.
 *
 *   npm run unity:field:verify -- --tx 0x…
 *   npm run unity:field:verify -- --apply   # refresh artifact from chain
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";
import {
  buildUnityFieldReceipt,
  verifyUnityFieldReceiptFromCalldata,
  UNITY_FIELD_RECEIPT_PATH,
  unityFieldReceiptTraceLines,
} from "../src/lib/qai/unityFieldReceipt.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", UNITY_FIELD_RECEIPT_PATH.replace(/^\//, ""));
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";

function arg(flag, fallback) {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

async function main() {
  let txHash = arg("--tx", null);
  if (!txHash && existsSync(OUT)) {
    const saved = JSON.parse(readFileSync(OUT, "utf8"));
    txHash = saved.l1?.txHash ?? null;
  }
  if (!txHash) {
    console.error("Usage: npm run unity:field:verify -- --tx <hash>");
    console.error("  or inscribe first so public/treasure/unity-field-receipt.json has txHash");
    process.exit(1);
  }

  const client = createPublicClient({ chain: mainnet, transport: http(RPC) });
  const tx = await client.getTransaction({ hash: txHash });
  if (!tx) {
    console.error(`tx not found: ${txHash}`);
    process.exit(1);
  }

  const result = verifyUnityFieldReceiptFromCalldata(tx.input);
  const receipt = buildUnityFieldReceipt({
    x: result.parsed.x,
    v: result.parsed.v,
    u: result.parsed.u,
  });
  receipt.l1 = {
    attempted: true,
    txHash,
    blockNumber: tx.blockNumber?.toString() ?? null,
    explorer: `https://etherscan.io/tx/${txHash}`,
    from: tx.from,
    to: tx.to,
    note: result.detail,
  };
  receipt.updatedAt = new Date().toISOString();

  console.log("UNITY FIELD RECEIPT VERIFY");
  console.log("═".repeat(60));
  console.log(`tx       · ${txHash}`);
  console.log(`explorer · https://etherscan.io/tx/${txHash}`);
  console.log(`from     · ${tx.from}`);
  console.log(`value    · ${tx.value?.toString() ?? "0"} wei`);
  console.log("");
  console.log(`inputs   · x=${result.parsed.x} v=${result.parsed.v} u=${result.parsed.u}`);
  console.log(`inscribed seal · ${result.parsed.seal}`);
  console.log(`recomputed seal · ${result.expectedSeal}`);
  console.log(`seal match · ${result.sealMatches ? "yes" : "no"}`);
  console.log(`unity holds · ${result.unityHolds ? "yes" : "no"}`);
  console.log(`verdict  · ${result.ok ? "VALID — future you finds the same seal" : "INVALID"}`);
  console.log("");
  console.log(result.detail);

  if (process.argv.includes("--apply")) {
    writeFileSync(OUT, `${JSON.stringify(receipt, null, 2)}\n`);
    console.log(`\nwrote ${OUT}`);
  }

  if (!result.ok) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
