#!/usr/bin/env node
/**
 * Wormhole block hash mainnet — dry-run by default.
 *
 * Routes live ETH/BTC block headers through wormhole pipeline and honestly
 * reports why block reward submission cannot succeed without real PoW/PoS.
 *
 * Live: WORMHOLE_BLOCK_LIVE=1 (still FAIL_CLOSED unless miraculously valid).
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  serializeWormholeBlockHashReport,
  wormholeBlockHashTraceLines,
  wormholeHashMainnetBlock,
  WORMHOLE_BLOCK_HASH_PATH,
} from "../src/lib/qai/wormholeBlockHash.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, `public${WORMHOLE_BLOCK_HASH_PATH}`);
const LIVE =
  process.env.WORMHOLE_BLOCK_LIVE === "1" || process.env.WORMHOLE_BLOCK_LIVE === "true";

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  WORMHOLE BLOCK HASH — mainnet header · honest reward report  ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode:         ${LIVE ? "LIVE (still fail-closed unless valid)" : "dry-run"}`);
  console.log("ETH reality:  PoS since Merge — no hash-for-reward path");
  console.log("BTC reality:  ~600 EH/s network — wormhole lab cannot instant-win PoW");
  console.log("137 ETH:      proof-ledger only — NOT spendable L1");
  console.log("");

  const report = await wormholeHashMainnetBlock({ live: LIVE });

  if (report.eth.fetched) {
    const e = report.eth;
    console.log("── Ethereum ──");
    console.log(`  Block:       h${e.fetched!.height} ${e.fetched!.blockHash.slice(0, 22)}…`);
    console.log(`  Wormhole:    ${e.comparison?.wormholeAttestationRoot.slice(0, 22)}…`);
    console.log(`  Merkaba:     ${e.comparison?.merkabaDigestHex.slice(0, 22)}…`);
    console.log(`  Hash match:  ${e.comparison?.hashesMatch ? "yes" : "no (expected — keccak256 vs dual-SHA256)"}`);
    console.log(`  Reward:      ${e.reward?.verdict} — ${e.reward?.detail}`);
    console.log("");
  } else {
    console.log("── Ethereum ── fetch failed");
    console.log("");
  }

  if (report.btc.fetched) {
    const b = report.btc;
    console.log("── Bitcoin ──");
    console.log(`  Block:       h${b.fetched!.height} ${b.fetched!.blockHash.slice(0, 22)}…`);
    console.log(`  Merkaba:     ${b.comparison?.merkabaDigestHex.slice(0, 22)}…`);
    console.log(`  Target:      ${b.fetched!.targetHex?.slice(0, 22)}…`);
    console.log(`  Hash match:  ${b.comparison?.hashesMatch ? "yes ✓" : "no"}`);
    console.log(`  Meets diff:  ${b.reward?.meetsDifficulty ? "yes (valid mined block)" : "no"}`);
    console.log(`  Reward:      ${b.reward?.verdict} — ${b.reward?.detail}`);
    console.log("");
  } else {
    console.log("── Bitcoin ── fetch failed");
    console.log("");
  }

  writeFileSync(OUT, `${JSON.stringify(serializeWormholeBlockHashReport(report), null, 2)}\n`);

  console.log(`Summary: ${report.summary}`);
  console.log(`Wrote ${OUT}`);
  console.log("");
  console.log("── Trace ──");
  for (const line of wormholeBlockHashTraceLines(report)) {
    console.log(line);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error("wormhole-block-reward crashed:", err?.message ?? err);
  process.exit(1);
});
