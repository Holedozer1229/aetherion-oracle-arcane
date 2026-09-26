#!/usr/bin/env node
/**
 * Chipset-optimized RandomX — orchestration only, hash unchanged.
 *
 * Binds Aetherion/QAI chipset (Merkaba seal, Grover lanes, extradimensional fold)
 * into xmrig config + worker pass. RandomX rx/0 remains native in xmrig.
 *
 * Usage:
 *   node scripts/scalarwaze_chipset_randomx.mjs --json
 *   node scripts/scalarwaze_chipset_randomx.mjs --write-config
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildMerkabaMoneroJob,
  buildMerkabaXmrigConfig,
  MERKABA_ORCHESTRATION_VS_CONSENSUS,
  fetchMoneroNetwork,
} from "../src/lib/mining/merkabaMoneroMine.ts";
import { buildSpookyActionMathStatus } from "../src/lib/mining/spookyActionMath.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const CONFIG_OUT = join(ROOT, "public/treasure/scalarwaze-chipset-randomx-config.json");
const ARTIFACT = join(ROOT, "public/treasure/scalarwaze-chipset-randomx.json");

function parseArgs() {
  const args = process.argv.slice(2);
  return {
    json: args.includes("--json"),
    writeConfig: args.includes("--write-config"),
    wallet: process.env.MONERO_WALLET || process.env.SCALARWAZE_WALLET || "",
  };
}

async function main() {
  const { json, writeConfig, wallet } = parseArgs();
  const network = await fetchMoneroNetwork();
  const job = await buildMerkabaMoneroJob({ network, wallet });
  const xmrigConfig = buildMerkabaXmrigConfig(job, wallet);
  const spooky = buildSpookyActionMathStatus("00".repeat(80), network.height, 0.3);

  const report = {
    kind: "scalarwaze-chipset-randomx",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    architecture: MERKABA_ORCHESTRATION_VS_CONSENSUS,
    honesty:
      "Chipset optimizes RandomX deployment — thread affinity, lane priority, pool pass, " +
      "spooky nonce order. The PoW hash is always canonical RandomX(rx/0); Merkaba never substitutes it.",
    layers: {
      chipset: {
        merkabaSeal: job.merkabaSeal,
        merkabaDigestHex: job.merkabaDigestHex.slice(0, 16) + "…",
        groverRounds: job.quantum.groverRounds,
        laneCount: job.lanes.length,
        cpuThreads: job.cpuThreads,
        poolId: job.poolId,
      },
      consensus: {
        algorithm: job.algorithm,
        note: job.randomXNote,
        maskVerdict: job.maskVerdict,
      },
      spookyAction: {
        phaseAtan2Deg: spooky.phaseAtan2Deg,
        chshWithinClassical: spooky.chshSample.withinClassical,
      },
    },
    optimizations: [
      "Grover-weighted CPU thread allocation per Merkaba lane",
      "Per-core RX affinity (buildScaledRxProfiles)",
      "Huge pages + MSR in xmrig cpu block",
      "Pool worker pass carries chipset seals (not hash)",
      "Spooky arctan(2) nonce pair ordering for stratum miners",
    ],
    xmrigConfigPath: CONFIG_OUT,
    network: {
      height: network.height,
      hashRate: network.hashRate,
      source: network.source,
    },
  };

  mkdirSync(dirname(CONFIG_OUT), { recursive: true });
  if (writeConfig || json) {
    writeFileSync(CONFIG_OUT, JSON.stringify(xmrigConfig, null, 2) + "\n");
  }
  writeFileSync(ARTIFACT, JSON.stringify(report, null, 2) + "\n");

  if (json) {
    console.log(JSON.stringify({ ...report, xmrigConfig }, null, 2));
  } else {
    console.log("Chipset → RandomX optimization plan");
    console.log(`  Algorithm: ${job.algorithm} (unchanged)`);
    console.log(`  Threads: ${job.cpuThreads} | Lanes: ${job.lanes.length} | Pool: ${job.poolId}`);
    console.log(`  Merkaba seal: ${job.merkabaSeal.slice(0, 16)}…`);
    console.log(`  Wrote ${ARTIFACT}`);
    if (writeConfig) console.log(`  Wrote ${CONFIG_OUT}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
