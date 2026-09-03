#!/usr/bin/env node
/**
 * One-command deploy/setup for the Merkaba Monero mining stack.
 *
 *   MONERO_WALLET=4… node scripts/deploy-mining-stack.mjs
 *   MONERO_WALLET=4… node scripts/deploy-mining-stack.mjs --docker
 *   MONERO_WALLET=4… node scripts/deploy-mining-stack.mjs --tmux
 *   node scripts/deploy-mining-stack.mjs --status
 *
 * Vercel (https://www.excaliburcrypto.com) serves the SPA + treasure JSON.
 * xmrig MUST run on a self-hosted VM — this script sets that up.
 */
import { existsSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync, spawnSync } from "node:child_process";
import { cpus } from "node:os";
import {
  buildHorizontalScalePlan,
  detectOptimalThreadBudget,
} from "../src/lib/mining/miningScale.ts";
import { buildMiningProfitabilityDashboard } from "../src/lib/mining/miningProfitability.ts";
import { composeMerkabaMoneroJob, merkabaMoneroTraceLines } from "../src/lib/mining/merkabaMoneroMine.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TMUX_SESSION = process.env.MINING_TMUX_SESSION || "merkaba-monero-mine";
const STATUS_PATH = join(ROOT, "public/treasure/merkaba-monero-daemon.json");
const PROFIT_PATH = join(ROOT, "public/treasure/mining-profitability.json");
const COIN_SCAN_PATH = join(ROOT, "public/treasure/merkaba-compatible-coins.json");
const ENV_EXAMPLE = join(ROOT, ".env.mining.example");
const ENV_MINING = join(ROOT, ".env.mining");

const args = new Set(process.argv.slice(2));
const useDocker = args.has("--docker");
const useTmux = args.has("--tmux") || (!useDocker && !args.has("--status") && !args.has("--systemd"));
const statusOnly = args.has("--status");
const installSystemd = args.has("--systemd");

function log(msg) {
  console.log(msg);
}

function run(cmd, opts = {}) {
  return execSync(cmd, { stdio: "inherit", cwd: ROOT, ...opts });
}

function ensureEnvMining() {
  if (!existsSync(ENV_MINING) && existsSync(ENV_EXAMPLE)) {
    run(`cp "${ENV_EXAMPLE}" "${ENV_MINING}"`);
    log(`Created ${ENV_MINING} — edit MONERO_WALLET before production mining.`);
  }
}

function loadEnvMining() {
  if (!existsSync(ENV_MINING)) return;
  const lines = readFileSync(ENV_MINING, "utf8").split("\n");
  for (const line of lines) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

function printScalePlan() {
  const plan = buildHorizontalScalePlan({ cpuCores: cpus().length });
  const threads = detectOptimalThreadBudget();
  log("");
  log("── Scaling plan ──");
  log(`  CPU cores     · ${plan.cpuCores}`);
  log(`  Threads/worker · ${threads}`);
  log(`  Workers       · ${plan.workers}`);
  log(`  Total threads · ${plan.totalThreads}`);
  log(`  Deployment    · ${plan.deployment}`);
  log(`  ${plan.note}`);
  log("");
  log("Honest profit: RandomX hashrate × uptime × pool luck × (1 - fee).");
  log("Real scale = more hardware VMs, not magic orchestration multipliers.");
}

async function writeStaticProfitability() {
  const job = await composeMerkabaMoneroJob();
  const dash = buildMiningProfitabilityDashboard({
    hashrateHps: null,
    networkHashRate: job.network.hashRate,
    cpuThreads: job.cpuThreads,
    cpuCores: cpus().length,
    activePoolId: job.poolId,
  });
  mkdirSync(dirname(PROFIT_PATH), { recursive: true });
  writeFileSync(PROFIT_PATH, `${JSON.stringify(dash, null, 2)}\n`);
  log(`Wrote ${PROFIT_PATH}`);
}

function printStatus() {
  if (existsSync(STATUS_PATH)) {
    const s = JSON.parse(readFileSync(STATUS_PATH, "utf8"));
    log(`Daemon running: ${s.running}`);
    log(`Hashrate: ${s.xmrig?.hashrateHuman ?? "pending"}`);
    log(`Pool: ${s.job?.poolId ?? "?"} (${s.xmrig?.poolUrl ?? "?"})`);
    log(`Shares: ${s.xmrig?.sharesAccepted ?? 0} accepted / ${s.xmrig?.sharesRejected ?? 0} rejected`);
    log(`Est. daily XMR: ${s.profitability?.estimatedDailyXmr ?? "?"}`);
  } else {
    log("No daemon status yet — start mining first.");
  }
  if (existsSync(PROFIT_PATH)) {
    const p = JSON.parse(readFileSync(PROFIT_PATH, "utf8"));
    log(`Primary pool: ${p.primaryPool?.id} (${p.primaryPool?.feePct}% fee)`);
    log(`Failover: ${p.failoverPools?.map((f) => f.id).join(", ") ?? "none"}`);
  }
  if (existsSync(COIN_SCAN_PATH)) {
    const c = JSON.parse(readFileSync(COIN_SCAN_PATH, "utf8"));
    log(`Merkaba SHA256d scan: best CPU=${c.summary?.bestCpuCandidateId ?? "?"} (${c.summary?.merkabaCompatibleCount ?? 0} compatible)`);
  } else {
    log("Merkaba coin scan: run npm run scan:merkaba-coins");
  }
}

function deployDocker() {
  ensureEnvMining();
  loadEnvMining();
  if (!process.env.MONERO_WALLET) {
    console.error("FAIL_CLOSED: set MONERO_WALLET in .env.mining or environment.");
    process.exit(1);
  }
  log("==> Building mining sidecar (Docker)…");
  run("docker compose -f docker-compose.mining.yml build");
  run("docker compose -f docker-compose.mining.yml up -d");
  log("==> Mining stack running in Docker.");
  log("    docker compose -f docker-compose.mining.yml logs -f miner");
}

function deployTmux() {
  ensureEnvMining();
  loadEnvMining();
  if (!process.env.MONERO_WALLET) {
    console.error("FAIL_CLOSED: set MONERO_WALLET in .env.mining or environment.");
    process.exit(1);
  }

  const threads = detectOptimalThreadBudget();
  process.env.XMRIG_THREADS = String(threads);
  process.env.XMRIG_BENCH = "0";

  const tmuxConf = existsSync("/exec-daemon/tmux.portal.conf")
    ? "-f /exec-daemon/tmux.portal.conf"
    : "";

  const hasSession = spawnSync("tmux", [...tmuxConf.split(" "), "has-session", "-t", TMUX_SESSION], {
    stdio: "ignore",
  }).status === 0;

  if (hasSession) {
    log(`==> Restarting tmux session '${TMUX_SESSION}' with scaled config (${threads} threads)…`);
    run(`tmux ${tmuxConf} send-keys -t ${TMUX_SESSION}:0.0 C-c`);
    run(`sleep 2`);
    run(
      `tmux ${tmuxConf} send-keys -t ${TMUX_SESSION}:0.0 'cd ${ROOT} && export MONERO_WALLET="${process.env.MONERO_WALLET}" XMRIG_THREADS=${threads} XMRIG_BENCH=0 && npm run mine:merkaba-monero:daemon' C-m`,
    );
  } else {
    log(`==> Starting tmux session '${TMUX_SESSION}' (${threads} threads)…`);
    run(
      `tmux ${tmuxConf} new-session -d -s ${TMUX_SESSION} -c ${ROOT} -- bash -lc 'export MONERO_WALLET="${process.env.MONERO_WALLET}" XMRIG_THREADS=${threads} XMRIG_BENCH=0 && npm run mine:merkaba-monero:daemon'`,
    );
  }
  log(`==> Attach: tmux ${tmuxConf} attach -t ${TMUX_SESSION}`);
}

function deploySystemd() {
  ensureEnvMining();
  loadEnvMining();
  const unitPath = join(ROOT, "deploy/systemd/merkaba-monero-miner.service");
  if (!existsSync(unitPath)) {
    console.error("Systemd unit not found:", unitPath);
    process.exit(1);
  }
  log("==> Install systemd unit (requires sudo):");
  log(`  sudo cp ${unitPath} /etc/systemd/system/`);
  log("  sudo systemctl daemon-reload");
  log("  sudo systemctl enable --now merkaba-monero-miner");
}

async function main() {
  log("╔══════════════════════════════════════════════════════════════╗");
  log("║  MERKABA MONERO — scale + deploy                             ║");
  log("╚══════════════════════════════════════════════════════════════╝");
  log("");
  log("Site (Vercel SPA): https://www.excaliburcrypto.com");
  log("Mining (self-hosted VM): xmrig RandomX — NOT on Vercel.");
  log("");

  if (statusOnly) {
    printStatus();
    return;
  }

  printScalePlan();

  const job = await composeMerkabaMoneroJob();
  for (const line of merkabaMoneroTraceLines(job).slice(0, 12)) log(line);
  await writeStaticProfitability();

  if (useDocker) {
    deployDocker();
  } else if (installSystemd) {
    deploySystemd();
  } else if (useTmux) {
    deployTmux();
  }

  log("");
  log("── Post-deploy ──");
  log("  node scripts/deploy-mining-stack.mjs --status");
  log("  cat public/treasure/mining-profitability.json");
  log("  cat public/treasure/merkaba-monero-daemon.json");
  log("  npm run scan:merkaba-coins");
  log("  cat public/treasure/merkaba-compatible-coins.json");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
