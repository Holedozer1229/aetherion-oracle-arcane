#!/usr/bin/env node
/**
 * Max CPU profit — honest XMR/BTC/ETH/STX assessment + max Monero stack.
 *
 *   npm run mine:max-profit
 *   npm run mine:max-profit -- --apply
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import {
  buildCpuProfitMaxReport,
  cpuProfitMaxTraceLines,
  CPU_PROFIT_MAX_HONESTY,
} from "../src/lib/mining/cpuProfitMaximizer.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/cpu-profit-max.json");
const ENV_MINING = join(ROOT, ".env.mining");
const apply = process.argv.includes("--apply");

function loadEnvMining() {
  if (!existsSync(ENV_MINING)) return;
  for (const line of readFileSync(ENV_MINING, "utf8").split("\n")) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

async function main() {
  loadEnvMining();
  process.env.MINING_MIN_DAILY_USD = "0.01";
  process.env.MINING_FORCE = "1";

  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  CPU PROFIT MAX — XMR · BTC · ETH · STX                        ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(CPU_PROFIT_MAX_HONESTY);
  console.log("");

  const report = await buildCpuProfitMaxReport({
    walletConfigured: !!process.env.MONERO_WALLET,
    extremeTargetUsd: Number(process.env.EXTREME_PROFIT_TARGET_USD ?? "10"),
  });

  for (const line of cpuProfitMaxTraceLines(report)) console.log(line);

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`\nWrote ${OUT}`);

  if (!apply) {
    console.log("\nStart max Monero stack: npm run mine:max-profit -- --apply");
    return;
  }

  if (report.actions.startMoneroMaxStack && process.env.MONERO_WALLET) {
    console.log("\n==> Applying max profit stack (Monero 24/7 + optimizations)…");
    execSync("npm run mine:steady-income -- --apply", {
      cwd: ROOT,
      stdio: "inherit",
      env: {
        ...process.env,
        MINING_FORCE: "1",
        MINING_MIN_DAILY_USD: "0.01",
        STEADY_INCOME_MIN_DAILY_USD: "0.01",
        XMRIG_BENCH: "0",
      },
    });
  } else {
    console.log("\nSKIP apply — set MONERO_WALLET in .env.mining");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
