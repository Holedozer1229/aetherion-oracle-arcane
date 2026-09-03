#!/usr/bin/env node
/**
 * Steady small daily income — auto-start best real-money miner on this VM.
 *
 *   cp .env.mining.example .env.mining   # set MONERO_WALLET
 *   npm run mine:steady-income
 *   npm run mine:steady-income -- --apply   # start tmux miners
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync, spawnSync } from "node:child_process";
import { cpus } from "node:os";
import {
  buildSteadyIncomePlan,
  steadyIncomeTraceLines,
  STEADY_INCOME_HONESTY,
} from "../src/lib/mining/steadyIncomeMining.ts";
import { detectOptimalThreadBudget } from "../src/lib/mining/miningScale.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/steady-income-mining.json");
const ENV_MINING = join(ROOT, ".env.mining");
const TMUX_MONERO = "merkaba-monero-mine";
const TMUX_TETRA = "excal-tetra-mine";

const apply = process.argv.includes("--apply");

function loadEnvMining() {
  if (!existsSync(ENV_MINING)) return;
  for (const line of readFileSync(ENV_MINING, "utf8").split("\n")) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

function tmuxConf() {
  return existsSync("/exec-daemon/tmux.portal.conf") ? "-f /exec-daemon/tmux.portal.conf" : "";
}

function startTmux(session, cmd) {
  const conf = tmuxConf();
  const confArgs = conf ? conf.split(" ") : [];
  const has = spawnSync("tmux", [...confArgs, "has-session", "-t", session], { stdio: "ignore" }).status === 0;
  const full = `cd ${ROOT} && ${cmd}`;
  if (has) {
    execSync(`tmux ${conf} send-keys -t ${session}:0.0 C-c`, { stdio: "inherit" });
    execSync("sleep 2");
    execSync(`tmux ${conf} send-keys -t ${session}:0.0 '${full.replace(/'/g, "'\\''")}' C-m`, {
      stdio: "inherit",
    });
  } else {
    execSync(
      `tmux ${conf} new-session -d -s ${session} -c ${ROOT} -- bash -lc '${full.replace(/'/g, "'\\''")}'`,
      { stdio: "inherit" },
    );
  }
}

async function main() {
  loadEnvMining();
  process.env.MINING_MIN_DAILY_USD = process.env.STEADY_INCOME_MIN_DAILY_USD ?? process.env.MINING_MIN_DAILY_USD ?? "0.03";

  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  STEADY INCOME MINING — best token for this VM                 ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(STEADY_INCOME_HONESTY);
  console.log("");

  const plan = await buildSteadyIncomePlan({
    walletConfigured: !!process.env.MONERO_WALLET,
    minDailyUsd: Number(process.env.MINING_MIN_DAILY_USD),
  });

  for (const line of steadyIncomeTraceLines(plan)) console.log(line);

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(plan, null, 2)}\n`);
  console.log(`\nWrote ${OUT}`);

  if (!apply) {
    console.log("\nTo start miners: npm run mine:steady-income -- --apply");
    return;
  }

  const threads = detectOptimalThreadBudget();

  if (plan.actions.startMonero && process.env.MONERO_WALLET) {
    console.log(`\n==> Starting Monero 24/7 (${threads} threads)…`);
    startTmux(
      TMUX_MONERO,
      `export MONERO_WALLET="${process.env.MONERO_WALLET}" XMRIG_THREADS=${threads} XMRIG_BENCH=0 MINING_MIN_DAILY_USD=${process.env.MINING_MIN_DAILY_USD} && npm run mine:merkaba-monero:daemon`,
    );
    console.log(`    tmux attach -t ${TMUX_MONERO}`);
  } else if (!process.env.MONERO_WALLET) {
    console.log("\nSKIP Monero — set MONERO_WALLET in .env.mining");
  }

  if (plan.actions.startTetraPow) {
    console.log("\n==> Starting EXCAL Tetra-PoW lab miner…");
    startTmux(TMUX_TETRA, "npm run tetra:mine");
    console.log(`    tmux attach -t ${TMUX_TETRA}`);
  }

  console.log("\n── Status ──");
  console.log("  cat public/treasure/steady-income-mining.json");
  console.log("  cat public/treasure/merkaba-monero-daemon.json");
  console.log("  cat public/treasure/tetra-pow.json");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
