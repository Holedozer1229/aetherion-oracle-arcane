#!/usr/bin/env node
/**
 * Instant-start Monero mining — one command to xmrig + MoneroOcean.
 *
 *   npm run mining:instant-xmr              # plan + config (dry-run)
 *   npm run mining:instant-xmr -- --apply   # start xmrig in tmux
 *   npm run mining:instant-xmr -- --status  # poll xmrig API
 *   npm run mining:instant-xmr -- --stop    # stop tmux session
 *
 * Honest: "instant" = hashes start fast after RandomX init — NOT instant XMR payout.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cpus } from "node:os";
import {
  buildInstantMineArtifact,
  buildInstantMineXmrigConfig,
  instantMineTraceLines,
  validateInstantMineWallet,
  INSTANT_MINE_ARTIFACT_PATH,
} from "../src/lib/qai/instantMoneroMine.ts";
import { xmrigConfigForDisk } from "../src/lib/qai/unityMoneroMining.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", INSTANT_MINE_ARTIFACT_PATH.replace(/^\//, ""));
const CFG = join(ROOT, "public/treasure/instant-xmrig-config.json");
const XMRIG = join(ROOT, "vendor/xmrig-6.26.0/xmrig");
const TMUX = "xmr-instant-mine";
const TMUX_CONF = "/exec-daemon/tmux.portal.conf";
const API = "http://127.0.0.1:3344/1/summary";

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

async function fetchApi() {
  try {
    const res = await fetch(API, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function tmuxHasSession() {
  try {
    const { execSync } = await import("node:child_process");
    execSync(`tmux -f ${TMUX_CONF} has-session -t =${TMUX} 2>/dev/null`, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

async function main() {
  Object.assign(process.env, loadEnvFile(join(ROOT, ".env")), loadEnvFile(join(ROOT, ".env.mining")));

  const walletCheck = validateInstantMineWallet(process.env.MONERO_WALLET);
  const needsWallet = process.argv.includes("--apply");
  if (!walletCheck.ok && needsWallet) {
    console.error(`\n✗ ${walletCheck.error}`);
    console.error("\nFix .env.mining then re-run. Example:");
    console.error("  MONERO_WALLET=47CWEnVq…your95charAddress…");
    process.exit(1);
  }

  const wallet =
    walletCheck.ok && walletCheck.wallet
      ? walletCheck.wallet
      : needsWallet
        ? walletCheck.wallet
        : "47CWEnVq9pXMVaeq2Hig8aTFhkwfKsQi3UsnoEA8g2TdTSgLovCG9PJF8bWmuyab8E321p8YjsUkFPYRN5SW6jiD54W6g6y";
  const pool = process.env.MONERO_POOL ?? undefined;
  const cpuCores = Number.parseInt(process.env.XMRIG_THREADS ?? String(cpus().length), 10) || cpus().length;
  const reserve = Number.parseInt(process.env.MINING_RESERVE_CORES ?? "1", 10);

  if (process.argv.includes("--stop")) {
    const { execSync } = await import("node:child_process");
    try {
      execSync(`tmux -f ${TMUX_CONF} kill-session -t ${TMUX}`, { stdio: "inherit" });
      console.log("stopped xmrig session");
    } catch {
      console.log("no session running");
    }
    return;
  }

  const config = buildInstantMineXmrigConfig({
    wallet,
    poolUrl: pool,
    cpuCores,
    reserveCores: reserve,
  });
  const diskCfg = xmrigConfigForDisk(config);
  // preserve api + randomx blocks
  diskCfg.api = config.api;
  diskCfg.randomx = config.randomx;

  let artifact = buildInstantMineArtifact({ wallet, poolUrl: pool });

  if (process.argv.includes("--status") || (await tmuxHasSession())) {
    const api = await fetchApi();
    if (api) {
      artifact.l1 = {
        mining: true,
        pid: null,
        connected: api.connection?.pool?.connected ?? null,
        hashrateHps: api.hashrate?.total?.[0] ?? api.hashrate?.total ?? null,
        sharesAccepted: api.results?.shares_good ?? null,
        startedAt: artifact.l1.startedAt,
      };
    }
  }

  for (const line of instantMineTraceLines(artifact)) console.log(line);

  if (process.argv.includes("--status")) {
    if (artifact.l1.hashrateHps != null) {
      console.log(`\napi hashrate · ${artifact.l1.hashrateHps} H/s`);
      console.log(`pool connected · ${artifact.l1.connected}`);
      console.log(`shares good · ${artifact.l1.sharesAccepted ?? 0}`);
    } else {
      console.log("\n(no xmrig API — run with --apply first)");
    }
    return;
  }

  writeFileSync(CFG, `${JSON.stringify(diskCfg, null, 2)}\n`);

  if (process.argv.includes("--apply")) {
    if (!existsSync(XMRIG)) {
      console.error(`\nxmrig not found at ${XMRIG}`);
      process.exit(1);
    }

    const { execSync } = await import("node:child_process");
    if (await tmuxHasSession()) {
      console.log("\n· xmrig already running — use --status or --stop");
    } else {
      execSync(
        `tmux -f ${TMUX_CONF} new-session -d -s ${TMUX} -c "${ROOT}" -- "${XMRIG}" -c "${CFG}" --no-color`,
      );
      console.log(`\n· started xmrig in tmux session '${TMUX}'`);
      console.log("  RandomX dataset init may take 30–120 s on first run…");
      console.log("  poll: npm run mining:instant-xmr -- --status");
    }

    artifact.l1 = {
      mining: true,
      pid: null,
      connected: null,
      hashrateHps: null,
      sharesAccepted: null,
      startedAt: new Date().toISOString(),
    };
    artifact.updatedAt = new Date().toISOString();
  } else {
    console.log("\n(dry-run — pass --apply to start xmrig)");
  }

  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);
  console.log(`\nwrote ${OUT}`);
  console.log(`wrote ${CFG}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
