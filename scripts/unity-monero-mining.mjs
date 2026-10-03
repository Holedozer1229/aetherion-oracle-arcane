#!/usr/bin/env node
/**
 * Unity Field Monero mining — optimize xmrig orchestration from unity formula.
 *
 *   npm run mining:unity-xmr
 *   npm run mining:unity-xmr -- --apply
 *   npm run mining:unity-xmr -- --benchmark --apply
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import { cpus } from "node:os";
import {
  buildUnityMoneroBoost,
  buildUnityXmrigConfig,
  buildUnityThreadPlan,
  computeUnityMiningLanes,
  unityMiningSeal,
  unityMoneroTraceLines,
  xmrigConfigForDisk,
  UNITY_MONERO_ARTIFACT_PATH,
  UNITY_XMRIG_CONFIG_PATH,
} from "../src/lib/qai/unityMoneroMining.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", UNITY_MONERO_ARTIFACT_PATH.replace(/^\//, ""));
const CFG = join(ROOT, "public", UNITY_XMRIG_CONFIG_PATH.replace(/^\//, ""));
const LEGACY_CFG = join(ROOT, "public/treasure/merkaba-xmrig-config.json");
const XMRIG = join(ROOT, "vendor/xmrig-6.26.0/xmrig");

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

function arg(flag, fallback) {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

async function fetchMoneroStats() {
  try {
    const res = await fetch("https://api.moneroocean.stream/network/stats");
    if (!res.ok) return { height: null, hashRate: null };
    const j = await res.json();
    return {
      height: j?.height ?? null,
      hashRate: j?.hash ?? j?.hashrate ?? null,
    };
  } catch {
    return { height: null, hashRate: null };
  }
}

function runBenchmark(iterations = "100K") {
  if (!existsSync(XMRIG)) return null;
  try {
    const out = execSync(
      `"${XMRIG}" --bench=${iterations} -a rx/0 --threads=3 --cpu-priority=0 --no-color`,
      { encoding: "utf8", timeout: 180_000 },
    );
    const lines = out.split("\n");
    for (const line of lines) {
      const total = line.match(/totals\s+[\d.]+\s+[\d.]+\s+([\d.]+)\s+H\/s/i);
      if (total) return Number.parseFloat(total[1]);
      const avg = line.match(/avg\s+([\d.]+)\s+H\/s/i);
      if (avg) return Number.parseFloat(avg[1]);
    }
    return null;
  } catch {
    return null;
  }
}

async function main() {
  Object.assign(process.env, loadEnvFile(join(ROOT, ".env")), loadEnvFile(join(ROOT, ".env.mining")));

  const wallet =
    process.env.MONERO_WALLET ??
    "47CWEnVq9pXMVaeq2Hig8aTFhkwfKsQi3UsnoEA8g2TdTSgLovCG9PJF8bWmuyab8E321p8YjsUkFPYRN5SW6jiD54W6g6y";
  const pool = process.env.MONERO_POOL ?? undefined;
  const cpuCores = Number.parseInt(process.env.XMRIG_THREADS ?? String(cpus().length), 10) || cpus().length;
  const reserve = Number.parseInt(process.env.MINING_RESERVE_CORES ?? "1", 10);
  const x = Number.parseFloat(arg("--x", "1"));
  const v = Number.parseFloat(arg("--v", "0"));
  const u = Number.parseFloat(arg("--u", "0"));

  let hashrate = null;
  if (process.argv.includes("--benchmark")) {
    console.log("· running xmrig RandomX benchmark (15s)…");
    hashrate = runBenchmark(15);
    if (hashrate) console.log(`  benchmark · ${hashrate.toFixed(2)} H/s`);
  }

  const net = await fetchMoneroStats();
  const lanes = computeUnityMiningLanes(x, v, u);
  const threadPlan = buildUnityThreadPlan({ lanes, cpuCores, reserveCores: reserve });
  const seal = unityMiningSeal(lanes, x);

  const artifact = buildUnityMoneroBoost({
    wallet,
    poolUrl: pool,
    cpuCores,
    reserveCores: reserve,
    hashrateHps: hashrate,
    networkHeight: net.height,
    networkHashRate: net.hashRate,
    x,
    v,
    u,
  });

  for (const line of unityMoneroTraceLines(artifact)) console.log(line);

  const config = xmrigConfigForDisk(
    buildUnityXmrigConfig({
      wallet,
      poolUrl: pool,
      lanes,
      threadPlan,
      seal,
      cpuPriority: artifact.unityMining.cpuPriority,
    }),
  );

  if (process.argv.includes("--apply")) {
    writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
    writeFileSync(CFG, `${JSON.stringify(config, null, 2)}\n`);
    writeFileSync(LEGACY_CFG, `${JSON.stringify(config, null, 2)}\n`);
    console.log("");
    console.log(`wrote ${OUT}`);
    console.log(`wrote ${CFG}`);
    console.log(`wrote ${LEGACY_CFG} (legacy path)`);
    if (existsSync(XMRIG)) {
      console.log(`\nstart miner:\n  ${XMRIG} -c ${CFG}`);
    }
  } else {
    console.log("\n(dry-run — pass --apply to write config + artifact)");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
