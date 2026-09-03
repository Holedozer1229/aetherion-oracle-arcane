#!/usr/bin/env node
/**
 * 24/7 Merkaba Monero (RandomX) pool mining daemon — auto-restart xmrig on crash.
 *
 *   MONERO_WALLET=4YourAddress… npm run mine:merkaba-monero:daemon
 *
 * Env:
 *   MONERO_WALLET          required — primary Monero address (never committed)
 *   MONERO_POOL            default pool.supportxmr.com:443
 *   XMRIG_BENCH=0          required for pool mining (npm script sets this)
 *   STATUS_INTERVAL_MS     status file refresh (default 30000)
 *   RESTART_PAUSE_MS       delay before restart after crash (default 5000)
 *
 * Status:  public/treasure/merkaba-monero-daemon.json
 * Config:   public/treasure/merkaba-xmrig-config.json (gitignored)
 *
 * Run in tmux for 24/7:
 *   tmux new-session -d -s merkaba-monero-mine \
 *     'MONERO_WALLET=4… npm run mine:merkaba-monero:daemon'
 */
import { mkdirSync, writeFileSync, existsSync, chmodSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync, spawn } from "node:child_process";
import {
  composeMerkabaMoneroJob,
  buildMerkabaXmrigConfig,
  merkabaMoneroTraceLines,
  MERKABA_MONERO_HONESTY,
} from "../src/lib/mining/merkabaMoneroMine.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STATUS_PATH = join(ROOT, "public/treasure/merkaba-monero-daemon.json");
const CFG_PATH = join(ROOT, "public/treasure/merkaba-xmrig-config.json");
const XMRIG_DIR = join(ROOT, "vendor/xmrig-6.26.0");
const XMRIG_BIN = join(XMRIG_DIR, "xmrig");
const XMRIG_TGZ =
  "https://github.com/xmrig/xmrig/releases/download/v6.26.0/xmrig-6.26.0-linux-static-x64.tar.gz";

const WALLET = process.env.MONERO_WALLET ?? "";
const STATUS_INTERVAL_MS = Number(process.env.STATUS_INTERVAL_MS || 30_000);
const RESTART_PAUSE_MS = Number(process.env.RESTART_PAUSE_MS || 5_000);
const BENCH = process.env.XMRIG_BENCH !== "0";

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
  const speedLine = text.match(/speed\s+([\d./\s]+)\s+([\d.]+)/i);
  if (speedLine) return parseFloat(speedLine[2]);
  const hpsMatch = text.match(/([\d.]+)\s*(\w+)\s*\/s/i);
  if (hpsMatch) return parseFloat(hpsMatch[1]);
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
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    honesty: MERKABA_MONERO_HONESTY,
    ...base,
  };
}

function writeStatus(status) {
  mkdirSync(dirname(STATUS_PATH), { recursive: true });
  writeFileSync(STATUS_PATH, `${JSON.stringify(status, null, 2)}\n`);
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  MERKABA × MONERO DAEMON — 24/7 RandomX pool mining          ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(MERKABA_MONERO_HONESTY);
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
    const fail = buildStatus({
      running: false,
      error: "FAIL_CLOSED_NO_XMRIG",
      walletPrefix: `${WALLET.slice(0, 10)}…`,
    });
    writeStatus(fail);
    process.exit(1);
  }

  const job = await composeMerkabaMoneroJob();
  for (const line of merkabaMoneroTraceLines(job)) console.log(line);

  const cfg = buildMerkabaXmrigConfig(job, WALLET);
  mkdirSync(dirname(CFG_PATH), { recursive: true });
  writeFileSync(CFG_PATH, `${JSON.stringify(cfg, null, 2)}\n`);

  const runtime = {
    running: true,
    startedAt: new Date().toISOString(),
    restarts: 0,
    walletPrefix: `${WALLET.slice(0, 10)}…`,
    configPath: CFG_PATH,
    job: {
      merkabaSeal: job.merkabaSeal,
      poolUrl: job.poolUrl,
      workerId: job.workerId,
      algorithm: job.algorithm,
      networkHeight: job.network.height,
    },
    xmrig: {
      pid: null,
      hashrateHps: null,
      hashrateHuman: null,
      poolConnected: false,
      poolUrl: job.poolUrl,
      sharesAccepted: 0,
      lastShareAcceptedAt: null,
      lastLogLines: [],
      lastExit: null,
    },
  };

  let child = null;
  let shuttingDown = false;
  let restartTimer = null;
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
      if (/use pool|connected|login success|new job/i.test(line)) {
        runtime.xmrig.poolConnected = true;
      }
      const hps = parseHashrate(line);
      if (hps != null) {
        runtime.xmrig.hashrateHps = hps;
        runtime.xmrig.hashrateHuman = formatHashrate(hps);
      }
    }
    runtime.xmrig.lastLogLines = logBuffer.slice(-8);
  }

  function startXmrig() {
    if (shuttingDown) return;
    console.log(`\n==> Starting xmrig → ${job.poolUrl} (wallet ${WALLET.slice(0, 12)}…)`);
    child = spawn(XMRIG_BIN, ["--config", CFG_PATH, "--donate-level", "0"], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    runtime.xmrig.pid = child.pid ?? null;
    runtime.running = true;
    child.stdout.on("data", appendLog);
    child.stderr.on("data", appendLog);
    child.on("exit", (code, signal) => {
      runtime.xmrig.lastExit = {
        code,
        signal,
        at: new Date().toISOString(),
      };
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

  function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log("\n==> Shutting down merkaba-monero daemon…");
    if (restartTimer) clearTimeout(restartTimer);
    runtime.running = false;
    writeStatus(buildStatus(runtime));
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

  const statusTimer = setInterval(() => {
    runtime.updatedAt = new Date().toISOString();
    writeStatus(buildStatus(runtime));
  }, STATUS_INTERVAL_MS);
  statusTimer.unref();

  writeStatus(buildStatus(runtime));
  startXmrig();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
