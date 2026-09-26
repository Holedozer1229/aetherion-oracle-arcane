#!/usr/bin/env node
/**
 * Mining profit orchestrator — assess all coins, write gate status, optionally stop/start miners.
 *
 *   node scripts/mining-profit-orchestrator.mjs
 *   node scripts/mining-profit-orchestrator.mjs --apply
 *   node scripts/mining-profit-orchestrator.mjs --apply --start-best
 *
 * Env: MINING_MIN_DAILY_USD, MINING_AUTO_STOP, MINING_FORCE, MINING_MEASURED_HASHRATE_HPS
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import {
  assessMiningProfitGate,
  miningProfitGateTraceLines,
  loadMiningProfitGateConfig,
} from "../src/lib/mining/miningProfitGate.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const GATE_PATH = join(ROOT, "public/treasure/mining-profit-gate.json");
const MONERO_STATUS = join(ROOT, "public/treasure/merkaba-monero-daemon.json");
const BTC_STATUS = join(ROOT, "public/treasure/merkaba-btc-daemon.json");
const ENV_MINING = join(ROOT, ".env.mining");

const args = new Set(process.argv.slice(2));
const apply = args.has("--apply");
const startBest = args.has("--start-best");

function loadEnvMining() {
  if (!existsSync(ENV_MINING)) return;
  for (const line of readFileSync(ENV_MINING, "utf8").split("\n")) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

function readMeasuredHashrates() {
  let moneroHps = process.env.MINING_MEASURED_HASHRATE_HPS
    ? Number(process.env.MINING_MEASURED_HASHRATE_HPS)
    : null;
  let btcHps = process.env.MINING_MEASURED_BTC_HASHRATE_HPS
    ? Number(process.env.MINING_MEASURED_BTC_HASHRATE_HPS)
    : null;

  if (existsSync(MONERO_STATUS)) {
    try {
      const s = JSON.parse(readFileSync(MONERO_STATUS, "utf8"));
      if (s.xmrig?.hashrateHps > 0) moneroHps = s.xmrig.hashrateHps;
    } catch {
      /* ignore */
    }
  }
  if (existsSync(BTC_STATUS)) {
    try {
      const s = JSON.parse(readFileSync(BTC_STATUS, "utf8"));
      if (s.mining?.hashrateHps > 0) btcHps = s.mining.hashrateHps;
    } catch {
      /* ignore */
    }
  }
  return { moneroHps, btcHps };
}

function tmuxConf() {
  return existsSync("/exec-daemon/tmux.portal.conf") ? "-f /exec-daemon/tmux.portal.conf" : "";
}

function stopTmuxSession(name) {
  const conf = tmuxConf();
  const has = spawnSync("tmux", [...conf.split(" ").filter(Boolean), "has-session", "-t", name], {
    stdio: "ignore",
  }).status === 0;
  if (!has) {
    console.log(`  tmux '${name}' — not running`);
    return false;
  }
  spawnSync("tmux", [...conf.split(" ").filter(Boolean), "send-keys", "-t", `${name}:0.0`, "C-c"], {
    stdio: "inherit",
  });
  console.log(`  STOPPED tmux '${name}' (profit gate)`);
  return true;
}

async function main() {
  loadEnvMining();
  const config = loadMiningProfitGateConfig();
  const { moneroHps, btcHps } = readMeasuredHashrates();

  const status = await assessMiningProfitGate({
    config,
    moneroHashrateHps: moneroHps ?? undefined,
    btcHashrateHps: btcHps ?? undefined,
    btcNetwork: (process.env.BTC_NETWORK || "mainnet").toLowerCase(),
  });

  mkdirSync(dirname(GATE_PATH), { recursive: true });
  writeFileSync(GATE_PATH, `${JSON.stringify(status, null, 2)}\n`);

  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  MINING PROFIT GATE — worthwhile threshold assessment          ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  for (const line of miningProfitGateTraceLines(status)) console.log(line);
  console.log("");
  console.log(`Wrote ${GATE_PATH}`);

  if (!apply) {
    console.log("");
    console.log("Dry-run only. Use --apply to stop unprofitable tmux miners.");
    return;
  }

  const moneroSession = process.env.MINING_TMUX_SESSION || "merkaba-monero-mine";
  const btcSession = process.env.BTC_MINING_TMUX_SESSION || "merkaba-btc-mine";

  if (config.force) {
    console.log("\nMINING_FORCE=1 — not stopping miners.");
    return;
  }

  const stopped = { monero: false, btc: false };

  if (status.actions.moneroDaemon === "SKIP_UNPROFITABLE" && config.autoStop !== false) {
    stopped.monero = stopTmuxSession(moneroSession);
  }
  if (status.actions.btcDaemon === "SKIP_UNPROFITABLE" && config.autoStop !== false) {
    stopped.btc = stopTmuxSession(btcSession);
  }

  if (!config.autoStop && (status.verdict === "IDLE" || status.actions.moneroDaemon === "SKIP_UNPROFITABLE")) {
    console.log("\nMINING_AUTO_STOP not set — miners left running. Set MINING_AUTO_STOP=1 to auto-stop.");
  }

  if (startBest && status.bestWorthwhile) {
    console.log(`\nWould start best: ${status.bestWorthwhile.label} — use deploy-mining-stack for full setup.`);
  }

  console.log("\n── apply summary ──");
  console.log(`  verdict: ${status.verdict}`);
  console.log(`  activeMiner: ${status.activeMiner}`);
  console.log(`  monero stopped: ${stopped.monero}`);
  console.log(`  btc stopped: ${stopped.btc}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
