#!/usr/bin/env node
/**
 * 24/7 Extra-Dimensional Merkaba Monero (RandomX) pool mining daemon.
 * Grover + fold-ledger 6D+8D lane projection boost.
 *
 *   MONERO_WALLET=4YourAddress… npm run mine:merkaba-monero:daemon
 *
 * Env:
 *   MONERO_WALLET          required — primary Monero address (never committed)
 *   MONERO_POOL            optional pool override (default: profitable auto-select)
 *   XMRIG_THREADS          CPU thread budget (default: os.cpus().length)
 *   XMRIG_BENCH=0          required for pool mining (npm script sets this)
 *   STATUS_INTERVAL_MS     status file refresh (default 30000)
 *   JOB_REFRESH_MS         re-fetch network + rebuild config (default 300000)
 *   RESTART_PAUSE_MS       delay before restart after crash (default 5000)
 *
 * Status:  public/treasure/merkaba-monero-daemon.json
 * Mask:    public/treasure/merkaba-randomx-mask.json
 * Quantum: public/treasure/quantum-monero-boost.json
 * Extradim: public/treasure/extradimensional-mining.json
 * Config:   public/treasure/merkaba-xmrig-config.json (gitignored)
 */
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync, spawn } from "node:child_process";
import {
  composeMerkabaMoneroJob,
  buildMerkabaMoneroJob,
  buildMerkabaXmrigConfig,
  fetchMoneroNetwork,
  merkabaMoneroTraceLines,
  MERKABA_MONERO_HONESTY,
  MERKABA_ORCHESTRATION_VS_CONSENSUS,
  QUANTUM_MONERO_BOOST_HONESTY,
  EXTRADIMENSIONAL_HONESTY,
  MERKABA_RANDOMX_MASK_HONESTY,
  buildMerkabaRandomXMaskStatus,
} from "../src/lib/mining/merkabaMoneroMine.ts";
import { estimateDailyXmr } from "../src/lib/mining/quantumMoneroBoost.ts";
import {
  buildMiningProfitabilityDashboard,
  shouldFailoverPool,
  rotatePoolFailover,
  buildPoolFailoverList,
} from "../src/lib/mining/miningProfitability.ts";
import { buildHorizontalScalePlan } from "../src/lib/mining/miningScale.ts";
import {
  checkCoinProfitGate,
  loadMiningProfitGateConfig,
  miningProfitGateTraceLines,
} from "../src/lib/mining/miningProfitGate.ts";
import { cpus } from "node:os";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STATUS_PATH = join(ROOT, "public/treasure/merkaba-monero-daemon.json");
const MASK_STATUS_PATH = join(ROOT, "public/treasure/merkaba-randomx-mask.json");
const QUANTUM_STATUS_PATH = join(ROOT, "public/treasure/quantum-monero-boost.json");
const EXTRADIM_STATUS_PATH = join(ROOT, "public/treasure/extradimensional-mining.json");
const CFG_PATH = join(ROOT, "public/treasure/merkaba-xmrig-config.json");
const PROFIT_PATH = join(ROOT, "public/treasure/mining-profitability.json");
const GATE_PATH = join(ROOT, "public/treasure/mining-profit-gate.json");
const XMRIG_DIR = join(ROOT, "vendor/xmrig-6.26.0");
const XMRIG_BIN = join(XMRIG_DIR, "xmrig");
const XMRIG_TGZ =
  "https://github.com/xmrig/xmrig/releases/download/v6.26.0/xmrig-6.26.0-linux-static-x64.tar.gz";

const WALLET = process.env.MONERO_WALLET ?? "";
const STATUS_INTERVAL_MS = Number(process.env.STATUS_INTERVAL_MS || 30_000);
const JOB_REFRESH_MS = Number(process.env.JOB_REFRESH_MS || 300_000);
const RESTART_PAUSE_MS = Number(process.env.RESTART_PAUSE_MS || 5_000);
const POOL_FAILOVER_MS = Number(process.env.POOL_FAILOVER_MS || 180_000);
const BENCH = process.env.XMRIG_BENCH !== "0";
const GATE_CONFIG = loadMiningProfitGateConfig();
const PROFIT_RECHECK_MS = Number(process.env.MINING_PROFIT_RECHECK_MS || 300_000);

function ensureXmrig() {
  if (existsSync(XMRIG_BIN)) return true;
  try {
    mkdirSync(join(ROOT, "vendor"), { recursive: true });
    mkdirSync(XMRIG_DIR, { recursive: true });
    console.log("==> Downloading xmrig 6.26.0 (RandomX CPU miner)…");
    execSync(
      `curl -fsSL "${XMRIG_TGZ}" -o /tmp/xmrig.tgz && tar -xzf /tmp/xmrig.tgz -C /tmp && cp /tmp/xmrig-6.26.0/xmrig "${XMRIG_BIN}" && chmod +x "${XMRIG_BIN}"`,
      { stdio: "inherit" },
    );
    return existsSync(XMRIG_BIN);
  } catch (e) {
    console.warn("xmrig download failed:", e?.message ?? e);
    return false;
  }
}

function parseHashrate(text) {
  const speedLine = text.match(/speed\s+10s\/60s\/15m\s+([\d.]+)\s+([\d.]+)\s+([\d./\s]+)\s+([\d.]+)/i);
  if (speedLine) return parseFloat(speedLine[1]);
  const speedSimple = text.match(/speed\s+([\d./\s]+)\s+([\d.]+)/i);
  if (speedSimple) return parseFloat(speedSimple[2]);
  const maxMatch = text.match(/max\s+([\d.]+)\s+H\/s/i);
  if (maxMatch) return parseFloat(maxMatch[1]);
  const hpsMatch = text.match(/([\d.]+)\s*(\w+)\s*\/s/i);
  if (hpsMatch) {
    const val = parseFloat(hpsMatch[1]);
    const unit = hpsMatch[2].toLowerCase();
    if (unit.startsWith("m")) return val * 1_000_000;
    if (unit.startsWith("k")) return val * 1_000;
    return val;
  }
  return null;
}

function formatHashrate(hps) {
  if (hps == null || Number.isNaN(hps)) return null;
  if (hps >= 1_000_000) return `${(hps / 1_000_000).toFixed(2)} MH/s`;
  if (hps >= 1_000) return `${(hps / 1_000).toFixed(2)} kH/s`;
  return `${hps.toFixed(2)} H/s`;
}

function buildStatus(base) {
  return {
    kind: "merkaba-monero-daemon",
    version: "1.4.0",
    updatedAt: new Date().toISOString(),
    honesty: MERKABA_MONERO_HONESTY,
    orchestrationVsConsensus: MERKABA_ORCHESTRATION_VS_CONSENSUS,
    maskHonesty: MERKABA_RANDOMX_MASK_HONESTY,
    maskVerdict: "CANNOT_MINE_MAINNET_WITH_MERKABA_HASH",
    quantumHonesty: QUANTUM_MONERO_BOOST_HONESTY,
    extradimensionalHonesty: EXTRADIMENSIONAL_HONESTY,
    ...base,
  };
}

function buildQuantumStatus(runtime, job) {
  const hps = runtime.xmrig.hashrateHps ?? 0;
  const estDaily = estimateDailyXmr({
    hashrateHps: hps,
    networkHashRate: job.network.hashRate,
  });
  return {
    kind: "quantum-monero-boost",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    honesty: QUANTUM_MONERO_BOOST_HONESTY,
    claims: {
      randomXUnchanged: true,
      groverBreaksRx0: false,
      labGroverSpeedup: "√N query model on 3-qubit lane register — orchestration only",
      realProfitFormula: "RandomX hashrate × uptime × pool luck × (1 - pool fee)",
    },
    quantum: {
      tetraTipHash: job.tetraTipHash,
      quantumRoot: job.quantumRoot,
      groverTipHash: job.quantum.groverTipHash,
      merkabaSeal: job.merkabaSeal,
      groverRounds: job.quantum.groverRounds,
      lanePriorities: job.lanePriorities.map((p) => ({
        lane: p.lane,
        label: p.label,
        weight: Number(p.weight.toFixed(4)),
        amplitude: Number(p.amplitude.toFixed(4)),
        threadHint: p.threadHint,
        marked: p.marked,
      })),
    },
    mining: {
      poolId: job.poolId,
      poolUrl: job.poolUrl,
      cpuThreads: job.cpuThreads,
      hashrateHps: hps,
      hashrateHuman: runtime.xmrig.hashrateHuman,
      sharesAccepted: runtime.xmrig.sharesAccepted,
      estimatedDailyXmr: Number(estDaily.toFixed(8)),
      networkHeight: job.network.height,
      networkHashRate: job.network.hashRate,
    },
    groverHonestyRails: job.quantum.groverHonestyRails,
  };
}

function writeStatus(status) {
  mkdirSync(dirname(STATUS_PATH), { recursive: true });
  writeFileSync(STATUS_PATH, `${JSON.stringify(status, null, 2)}\n`);
}

function writeQuantumStatus(status) {
  mkdirSync(dirname(QUANTUM_STATUS_PATH), { recursive: true });
  writeFileSync(QUANTUM_STATUS_PATH, `${JSON.stringify(status, null, 2)}\n`);
}

function buildExtradimStatus(runtime, job) {
  const ex = job.extradimensional;
  return {
    kind: "extradimensional-mining",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    honesty: EXTRADIMENSIONAL_HONESTY,
    insight: ex.insight,
    foldDigestHex: ex.foldDigestHex,
    extradimensionalSeal: ex.extradimensionalSeal,
    eprPairHash: ex.eprPairHash,
    unityAnchorHolds: ex.unityAnchorHolds,
    dimensions: ex.coordinates.dimensions,
    displacement: {
      deltaTRad: ex.displacement.deltaTRad,
      loopTick: ex.displacement.loopTick,
    },
    laneProjections: ex.laneProjections.map((p) => ({
      lane: p.lane,
      label: p.label,
      weight: Number(p.projectedWeight.toFixed(4)),
      sixFoldBandHex: p.sixFoldBandHex,
      cubeOctantHex: p.cubeOctantHex,
    })),
    mergedLanePriorities: job.lanePriorities.map((p) => ({
      lane: p.lane,
      label: p.label,
      weight: Number(p.weight.toFixed(4)),
      threadHint: p.threadHint,
    })),
    mining: {
      hashrateHps: runtime.xmrig.hashrateHps,
      sharesAccepted: runtime.xmrig.sharesAccepted,
      networkHeight: job.network.height,
      poolId: job.poolId,
    },
    rails: ex.rails,
  };
}

function writeExtradimStatus(status) {
  mkdirSync(dirname(EXTRADIM_STATUS_PATH), { recursive: true });
  writeFileSync(EXTRADIM_STATUS_PATH, `${JSON.stringify(status, null, 2)}\n`);
}

function writeProfitabilityStatus(runtime, job) {
  const started = runtime.startedAt ? new Date(runtime.startedAt).getTime() : null;
  const uptimeSeconds = started ? Math.floor((Date.now() - started) / 1000) : null;
  const scale = buildHorizontalScalePlan({ cpuCores: cpus().length });
  const dash = buildMiningProfitabilityDashboard({
    hashrateHps: runtime.xmrig.hashrateHps,
    networkHashRate: job.network.hashRate,
    cpuThreads: job.cpuThreads,
    cpuCores: cpus().length,
    horizontalWorkers: scale.workers,
    sharesAccepted: runtime.xmrig.sharesAccepted,
    sharesRejected: runtime.xmrig.sharesRejected,
    uptimeSeconds,
    restarts: runtime.restarts,
    poolConnected: runtime.xmrig.poolConnected,
    activePoolId: runtime.job.poolId,
  });
  mkdirSync(dirname(PROFIT_PATH), { recursive: true });
  writeFileSync(PROFIT_PATH, `${JSON.stringify(dash, null, 2)}\n`);
}

function writeMaskStatus() {
  const mask = buildMerkabaRandomXMaskStatus();
  mkdirSync(dirname(MASK_STATUS_PATH), { recursive: true });
  writeFileSync(MASK_STATUS_PATH, `${JSON.stringify(mask, null, 2)}\n`);
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  EXTRA-DIMENSIONAL MERKABA × MONERO — fold-ledger RandomX    ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(MERKABA_MONERO_HONESTY);
  console.log(MERKABA_ORCHESTRATION_VS_CONSENSUS);
  console.log(MERKABA_RANDOMX_MASK_HONESTY);
  console.log(QUANTUM_MONERO_BOOST_HONESTY);
  console.log(EXTRADIMENSIONAL_HONESTY);
  console.log("");

  if (!WALLET) {
    console.error("FAIL_CLOSED: MONERO_WALLET is required for pool mining daemon.");
    console.error("  export MONERO_WALLET=4YourMoneroAddress… && npm run mine:merkaba-monero:daemon");
    process.exit(1);
  }
  if (BENCH) {
    console.error("FAIL_CLOSED: XMRIG_BENCH must be 0 for pool daemon (npm script sets this).");
    process.exit(1);
  }
  if (!WALLET.startsWith("4") && !WALLET.startsWith("8")) {
    console.warn("WARN: MONERO_WALLET should be a primary Monero address (starts with 4 or 8).");
  }

  if (!ensureXmrig()) {
    writeStatus(
      buildStatus({
        running: false,
        error: "FAIL_CLOSED_NO_XMRIG",
        walletPrefix: `${WALLET.slice(0, 10)}…`,
      }),
    );
    process.exit(1);
  }

  const initialGate = await checkCoinProfitGate("monero-randomx", { config: GATE_CONFIG });
  mkdirSync(dirname(GATE_PATH), { recursive: true });
  writeFileSync(GATE_PATH, `${JSON.stringify(initialGate.gateStatus, null, 2)}\n`);
  for (const line of miningProfitGateTraceLines(initialGate.gateStatus)) console.log(line);
  if (!initialGate.worthwhile && !GATE_CONFIG.force) {
    console.error("\nPROFIT_GATE_IDLE:", initialGate.reason);
    console.error(initialGate.recommendation);
    writeStatus(
      buildStatus({
        running: false,
        error: "PROFIT_GATE_IDLE",
        profitGate: {
          worthwhile: false,
          estimatedDailyUsd: initialGate.estimatedDailyUsd,
          reason: initialGate.reason,
          recommendation: initialGate.recommendation,
          minDailyUsd: GATE_CONFIG.minDailyUsd,
        },
        walletPrefix: `${WALLET.slice(0, 10)}…`,
      }),
    );
    process.exit(0);
  }
  if (GATE_CONFIG.force && !initialGate.worthwhile) {
    console.warn("MINING_FORCE=1 — starting Monero daemon despite unprofitable estimate.");
  }

  let job = await composeMerkabaMoneroJob();
  let activePoolId = job.poolId;
  for (const line of merkabaMoneroTraceLines(job)) console.log(line);

  function writeConfig(poolOverride) {
    const cfg = buildMerkabaXmrigConfig(job, WALLET, { poolOverride });
    mkdirSync(dirname(CFG_PATH), { recursive: true });
    writeFileSync(CFG_PATH, `${JSON.stringify(cfg, null, 2)}\n`);
  }
  writeConfig();

  const runtime = {
    running: true,
    startedAt: new Date().toISOString(),
    restarts: 0,
    jobRefreshes: 0,
    walletPrefix: `${WALLET.slice(0, 10)}…`,
    configPath: CFG_PATH,
    job: {
      merkabaSeal: job.merkabaSeal,
      quantumRoot: job.quantumRoot,
      groverTipHash: job.quantum.groverTipHash,
      poolUrl: job.poolUrl,
      poolId: job.poolId,
      workerId: job.workerId,
      algorithm: job.algorithm,
      networkHeight: job.network.height,
      cpuThreads: job.cpuThreads,
    },
    profitability: {
      estimatedDailyXmr: null,
      networkHashRate: job.network.hashRate,
      failoverPools: buildPoolFailoverList({ networkHashRate: job.network.hashRate }).map((p) => p.id),
    },
    xmrig: {
      pid: null,
      hashrateHps: null,
      hashrateHuman: null,
      hashrateMaxHps: null,
      poolConnected: false,
      poolUrl: job.poolUrl,
      sharesAccepted: 0,
      sharesRejected: 0,
      lastShareAcceptedAt: null,
      lastLogLines: [],
      lastExit: null,
    },
  };

  let child = null;
  let shuttingDown = false;
  let restartTimer = null;
  let lastPoolConnectedAt = Date.now();
  const logBuffer = [];

  function appendLog(chunk) {
    const text = chunk.toString();
    process.stdout.write(text);
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      logBuffer.push(line);
      if (logBuffer.length > 40) logBuffer.shift();

      if (/accepted/i.test(line) && /share/i.test(line)) {
        runtime.xmrig.sharesAccepted += 1;
        runtime.xmrig.lastShareAcceptedAt = new Date().toISOString();
      }
      if (/rejected/i.test(line) && /share/i.test(line)) {
        runtime.xmrig.sharesRejected += 1;
      }
      if (/use pool|connected|login success|new job/i.test(line)) {
        runtime.xmrig.poolConnected = true;
        lastPoolConnectedAt = Date.now();
      }
      if (/switching pool|failover|pool failed/i.test(line)) {
        const m = line.match(/pool[^a-z]*([a-z0-9.-]+:\d+)/i);
        if (m) runtime.xmrig.poolUrl = m[1];
      }
      const hps = parseHashrate(line);
      if (hps != null) {
        runtime.xmrig.hashrateHps = hps;
        runtime.xmrig.hashrateHuman = formatHashrate(hps);
        if (runtime.xmrig.hashrateMaxHps == null || hps > runtime.xmrig.hashrateMaxHps) {
          runtime.xmrig.hashrateMaxHps = hps;
        }
        runtime.profitability.estimatedDailyXmr = estimateDailyXmr({
          hashrateHps: hps,
          networkHashRate: job.network.hashRate,
        });
      }
    }
    runtime.xmrig.lastLogLines = logBuffer.slice(-8);

    if (
      !shuttingDown &&
      runtime.xmrig.poolConnected &&
      Date.now() - lastPoolConnectedAt > POOL_FAILOVER_MS &&
      shouldFailoverPool(logBuffer)
    ) {
      const ranked = buildPoolFailoverList({ networkHashRate: job.network.hashRate });
      const rotated = rotatePoolFailover(activePoolId, ranked);
      activePoolId = rotated[0].id;
      runtime.job.poolId = activePoolId;
      runtime.job.poolUrl = rotated[0].url;
      runtime.xmrig.poolUrl = rotated[0].url;
      runtime.profitability.failoverPools = rotated.map((p) => p.id);
      console.warn(`\n==> Pool failover → ${activePoolId} (${rotated[0].url})`);
      writeConfig(rotated[0].url);
      lastPoolConnectedAt = Date.now();
      if (child && !child.killed) child.kill("SIGTERM");
    }
  }

  function startXmrig() {
    if (shuttingDown) return;
    console.log(`\n==> Starting xmrig → ${job.poolUrl} (${job.poolId}, ${job.cpuThreads} threads)`);
    child = spawn(XMRIG_BIN, ["--config", CFG_PATH, "--donate-level", "0"], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    runtime.xmrig.pid = child.pid ?? null;
    runtime.running = true;
    child.stdout.on("data", appendLog);
    child.stderr.on("data", appendLog);
    child.on("exit", (code, signal) => {
      runtime.xmrig.lastExit = { code, signal, at: new Date().toISOString() };
      runtime.xmrig.pid = null;
      runtime.running = false;
      if (shuttingDown) return;
      runtime.restarts += 1;
      console.warn(
        `\n==> xmrig exited (code=${code ?? "null"} signal=${signal ?? "null"}) — restart in ${RESTART_PAUSE_MS}ms`,
      );
      restartTimer = setTimeout(startXmrig, RESTART_PAUSE_MS);
    });
  }

  async function refreshJobIfNeeded() {
    if (shuttingDown) return;
    try {
      const network = await fetchMoneroNetwork();
      if (network.height !== job.network.height) {
        console.log(`\n==> Network height ${job.network.height} → ${network.height} — refreshing quantum job`);
        job = buildMerkabaMoneroJob({
          network,
          wallet: WALLET,
        });
        runtime.jobRefreshes += 1;
        runtime.job = {
          merkabaSeal: job.merkabaSeal,
          quantumRoot: job.quantumRoot,
          groverTipHash: job.quantum.groverTipHash,
          poolUrl: job.poolUrl,
          poolId: job.poolId,
          workerId: job.workerId,
          algorithm: job.algorithm,
          networkHeight: job.network.height,
          cpuThreads: job.cpuThreads,
        };
        runtime.profitability.networkHashRate = job.network.hashRate;
        runtime.xmrig.poolUrl = job.poolUrl;
        writeConfig();
        if (child && !child.killed) {
          console.log("==> Restarting xmrig with refreshed quantum config…");
          child.kill("SIGTERM");
        }
      }
    } catch (e) {
      console.warn("Job refresh failed:", e?.message ?? e);
    }
  }

  function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log("\n==> Shutting down quantum merkaba-monero daemon…");
    if (restartTimer) clearTimeout(restartTimer);
    if (profitTimer) clearInterval(profitTimer);
    runtime.running = false;
    writeStatus(buildStatus(runtime));
    writeQuantumStatus(buildQuantumStatus(runtime, job));
    writeExtradimStatus(buildExtradimStatus(runtime, job));
    writeProfitabilityStatus(runtime, job);
    writeMaskStatus();
    if (child && !child.killed) {
      child.kill("SIGTERM");
      setTimeout(() => {
        if (child && !child.killed) child.kill("SIGKILL");
        process.exit(0);
      }, 3_000).unref();
    } else {
      process.exit(0);
    }
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  async function recheckProfitGate() {
    if (shuttingDown || GATE_CONFIG.force) return;
    const hps = runtime.xmrig.hashrateHps ?? GATE_CONFIG.measuredHashrateHps;
    const gate = await checkCoinProfitGate("monero-randomx", {
      config: GATE_CONFIG,
      hashrateHps: hps ?? undefined,
    });
    writeFileSync(GATE_PATH, `${JSON.stringify(gate.gateStatus, null, 2)}\n`);
    if (!gate.worthwhile && GATE_CONFIG.autoStop) {
      console.warn("\nPROFIT_GATE_AUTO_STOP:", gate.reason);
      console.warn(gate.recommendation);
      shutdown();
    }
  }

  const statusTimer = setInterval(() => {
    runtime.updatedAt = new Date().toISOString();
    writeStatus(buildStatus(runtime));
    writeQuantumStatus(buildQuantumStatus(runtime, job));
    writeExtradimStatus(buildExtradimStatus(runtime, job));
    writeProfitabilityStatus(runtime, job);
    writeMaskStatus();
  }, STATUS_INTERVAL_MS);
  statusTimer.unref();

  const profitTimer = setInterval(() => {
    recheckProfitGate().catch((e) => console.warn("Profit gate recheck failed:", e?.message ?? e));
  }, PROFIT_RECHECK_MS);
  profitTimer.unref();

  const jobTimer = setInterval(refreshJobIfNeeded, JOB_REFRESH_MS);
  jobTimer.unref();

  writeStatus(buildStatus(runtime));
  writeQuantumStatus(buildQuantumStatus(runtime, job));
  writeExtradimStatus(buildExtradimStatus(runtime, job));
  startXmrig();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
