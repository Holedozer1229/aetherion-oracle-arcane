#!/usr/bin/env node
/**
 * Merkaba-orchestrated Monero (RandomX) mining / benchmark.
 *
 *   npm run mine:merkaba-monero              # job + xmrig bench if available
 *   MONERO_WALLET=4… npm run mine:merkaba-monero   # pool mine (needs xmrig)
 *   XMRIG_BENCH=1 npm run mine:merkaba-monero      # RandomX benchmark only
 */
import { mkdirSync, writeFileSync, existsSync, chmodSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync, spawnSync } from "node:child_process";
import {
  composeMerkabaMoneroJob,
  buildMerkabaXmrigConfig,
  merkabaMoneroTraceLines,
  MERKABA_MONERO_HONESTY,
} from "../src/lib/mining/merkabaMoneroMine.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/merkaba-monero-mine.json");
const XMRIG_DIR = join(ROOT, "vendor/xmrig-6.26.0");
const XMRIG_BIN = join(XMRIG_DIR, "xmrig");
const XMRIG_TGZ =
  "https://github.com/xmrig/xmrig/releases/download/v6.26.0/xmrig-6.26.0-linux-static-x64.tar.gz";
const BENCH = process.env.XMRIG_BENCH !== "0";
const MINE_SEC = Number(process.env.XMRIG_MINE_SEC || 45);
const WALLET = process.env.MONERO_WALLET ?? "";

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

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  MERKABA × MONERO — RandomX six-fold lane orchestration        ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(MERKABA_MONERO_HONESTY);
  console.log("");

  const job = await composeMerkabaMoneroJob();
  for (const line of merkabaMoneroTraceLines(job)) console.log(line);

  const result = {
    ...job,
    xmrig: {
      available: false,
      mode: "none",
      hashrateHps: null,
      output: "",
      configPath: null,
    },
  };

  const hasXmrig = ensureXmrig();
  result.xmrig.available = hasXmrig;

  if (!hasXmrig) {
    result.xmrig.mode = "FAIL_CLOSED_NO_XMRIG";
    writeFileSync(OUT, `${JSON.stringify(result, null, 2)}\n`);
    console.log(`\nNo xmrig — job written only. Wrote ${OUT}`);
    process.exit(0);
  }

  const cfgDir = join(ROOT, "public/treasure");
  const cfgPath = join(cfgDir, "merkaba-xmrig-config.json");
  if (WALLET && !WALLET.startsWith("4") && !WALLET.startsWith("8")) {
    console.warn("\nWARN: MONERO_WALLET should be a primary Monero address (starts with 4 or 8).");
  }

  if (WALLET && BENCH === false) {
    const cfg = buildMerkabaXmrigConfig(job, WALLET);
    writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`);
    result.xmrig.configPath = cfgPath;
    result.xmrig.mode = `pool-mine-${MINE_SEC}s`;
    console.log(`\n==> Pool mining ${MINE_SEC}s → ${job.poolUrl}`);
    console.log(`    wallet: ${WALLET.slice(0, 12)}…`);
    // xmrig 6.26 has no --time-limit; spawnSync timeout stops the session.
    const run = spawnSync(
      XMRIG_BIN,
      ["--config", cfgPath, "--donate-level", "0"],
      { encoding: "utf8", timeout: (MINE_SEC + 30) * 1000 },
    );
    result.xmrig.output = (run.stdout ?? "") + (run.stderr ?? "");
  } else {
    result.xmrig.mode = "randomx-benchmark-1M";
    console.log("\n==> RandomX benchmark (1M hashes) — no wallet required");
    const run = spawnSync(XMRIG_BIN, ["--bench=1M", "-a", "rx/0", "--donate-level", "0"], {
      encoding: "utf8",
      timeout: 120_000,
    });
    result.xmrig.output = (run.stdout ?? "") + (run.stderr ?? "");
  }

  const hpsMatch = result.xmrig.output.match(/([\d.]+)\s*(\w+)\s*\/s/i);
  if (hpsMatch) {
    result.xmrig.hashrateHps = parseFloat(hpsMatch[1]);
  }
  const speedLine = result.xmrig.output.match(/speed\s+([\d./]+)\s+([\d.]+)/i);
  if (speedLine) {
    result.xmrig.hashrateHps = parseFloat(speedLine[2]);
  }

  writeFileSync(OUT, `${JSON.stringify(result, null, 2)}\n`);
  console.log(`\nWrote ${OUT}`);
  console.log(`xmrig mode: ${result.xmrig.mode}`);
  if (result.xmrig.hashrateHps) console.log(`hashrate hint: ${result.xmrig.hashrateHps}`);

  if (!WALLET) {
    console.log("\nTo earn XMR: export MONERO_WALLET=4YourMoneroAddress… && XMRIG_BENCH=0 npm run mine:merkaba-monero");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
