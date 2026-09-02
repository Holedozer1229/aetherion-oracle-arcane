#!/usr/bin/env npx tsx
/**
 * Auto-mine daemon — discover → evaluate → mine best → collect → log.
 *
 * Dry-run by default. Live Tetra-PoW mining when AUTO_MINE_LIVE=1.
 *
 *   npm run mine:discover          # one-shot discovery
 *   npm run mine:daemon            # dry-run one iteration
 *   AUTO_MINE_LIVE=1 npm run mine:daemon
 *   AUTO_MINE_INTERVAL_MS=300000 AUTO_MINE_LIVE=1 npm run mine:daemon  # loop
 *
 * 24/7 on cloud agent (tmux):
 *   tmux new-session -d -s auto-mine 'cd /workspace && AUTO_MINE_LIVE=1 AUTO_MINE_INTERVAL_MS=300000 npm run mine:daemon'
 *
 * systemd pattern (see docs in public/treasure/auto-mine-status.json after first run).
 */
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runDeepDustScan } from "../src/lib/findAllDustDeep.ts";
import {
  AUTO_MINE_STATUS_PATH,
  runAutoMineDiscovery,
  runAutoMineIteration,
  type AutoMineDiscovery,
} from "../src/lib/mining/autoMineDiscovery.ts";
import { TETRA_POW_PATH, type TetraBlock } from "../src/lib/tetraPow.ts";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STATUS_OUT = join(ROOT, "public/treasure/auto-mine-status.json");
const TETRA_OUT = join(ROOT, "public", TETRA_POW_PATH.replace(/^\//, ""));

const LIVE = process.env.AUTO_MINE_LIVE === "1";
const INTERVAL_MS = Number(process.env.AUTO_MINE_INTERVAL_MS || 0);
const DISCOVER_ONLY = process.env.AUTO_MINE_DISCOVER_ONLY === "1";

type AutoMineStatus = {
  kind: "auto-mine-status";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  iteration: number;
  discovery: AutoMineDiscovery;
  lastMine: {
    mined: boolean;
    targetId: string | null;
    tetraTipHash: string | null;
    tetraHeight: number | null;
    reward: number | null;
  };
  dustFlywheel: {
    deepNewFinds: number;
    spendableKeyedEth: number;
    vacuumRan: boolean;
  };
  heartbeat: {
    nextRunMs: number | null;
    daemon24_7: boolean;
    tmuxHint: string;
    systemdHint: string;
  };
  honestSummary: string;
};

function loadTetraChain(): TetraBlock[] | null {
  if (!existsSync(TETRA_OUT)) return null;
  try {
    const view = JSON.parse(readFileSync(TETRA_OUT, "utf8")) as {
      genesis?: TetraBlock;
      tip?: TetraBlock;
      height?: number;
    };
    if (view.genesis && view.tip) return [view.genesis, ...(view.height && view.height > 0 ? [view.tip] : [])];
    return null;
  } catch {
    return null;
  }
}

async function runIteration(iteration: number): Promise<AutoMineStatus> {
  let signer: ReturnType<typeof resolveBridgeKey> = null;
  try {
    signer = resolveBridgeKey();
  } catch {
    signer = null;
  }

  /* Dust flywheel merge — deep scan for fuel */
  let deepNewFinds = 0;
  let spendableKeyedEth = 0;
  let vacuumRan = false;
  try {
    const dust = await runDeepDustScan({
      treasureDir: join(ROOT, "public/treasure"),
      keyedAddress: signer?.address ?? null,
      signerPresent: !!signer,
    });
    deepNewFinds = dust.deepNewFinds.length;
    spendableKeyedEth = dust.totals.spendableKeyedEth;
  } catch {
    /* dust scan optional in daemon */
  }

  if (!DISCOVER_ONLY) {
    try {
      execSync("npm run vacuum:dust:once", { cwd: ROOT, stdio: "pipe", timeout: 120_000 });
      vacuumRan = true;
    } catch {
      vacuumRan = false;
    }
  }

  const discovery = runAutoMineDiscovery({
    walletPresent: !!signer,
    walletAddress: signer?.address ?? null,
    spendableKeyedEth,
    wormholeSeed: `daemon-iter-${iteration}`,
  });

  const existingChain = loadTetraChain();
  const mineResult = DISCOVER_ONLY
    ? {
        discovery,
        mined: false,
        tetraBlock: null,
        tetraTipHash: null,
        mode: "dry-run" as const,
        operator: signer?.address ?? null,
      }
    : runAutoMineIteration({
        live: LIVE,
        walletPresent: !!signer,
        walletAddress: signer?.address ?? null,
        spendableKeyedEth,
        existingChain,
        wormholeSeed: `daemon-iter-${iteration}`,
      });

  if (mineResult.mined && mineResult.tetraBlock) {
    writeFileSync(TETRA_OUT, `${JSON.stringify(mineResult.discovery ? loadAndMergeTetraView(mineResult) : {}, null, 2)}\n`);
    /* Re-run tetra-mine script for consistent view */
    try {
      execSync("npx --yes tsx ./scripts/tetra-mine.mjs", { cwd: ROOT, stdio: "pipe" });
    } catch {
      /* fallback write above */
    }
  }

  const best = discovery.bestTarget;
  const status: AutoMineStatus = {
    kind: "auto-mine-status",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    mode: LIVE ? "live" : "dry-run",
    iteration,
    discovery,
    lastMine: {
      mined: mineResult.mined,
      targetId: best?.id ?? null,
      tetraTipHash: mineResult.tetraTipHash,
      tetraHeight: mineResult.tetraBlock?.height ?? null,
      reward: mineResult.tetraBlock?.reward ?? null,
    },
    dustFlywheel: {
      deepNewFinds,
      spendableKeyedEth,
      vacuumRan,
    },
    heartbeat: {
      nextRunMs: INTERVAL_MS > 0 ? INTERVAL_MS : null,
      daemon24_7: INTERVAL_MS > 0 && LIVE,
      tmuxHint:
        "tmux new-session -d -s auto-mine 'cd /workspace && AUTO_MINE_LIVE=1 AUTO_MINE_INTERVAL_MS=300000 npm run mine:daemon'",
      systemdHint:
        "[Service] ExecStart=/usr/bin/npm run mine:daemon Environment=AUTO_MINE_LIVE=1 Environment=AUTO_MINE_INTERVAL_MS=300000 WorkingDirectory=/workspace",
    },
    honestSummary: buildHonestSummary(discovery, mineResult.mined, LIVE),
  };

  writeFileSync(STATUS_OUT, `${JSON.stringify(status, null, 2)}\n`);
  return status;
}

function loadAndMergeTetraView(mineResult: ReturnType<typeof runAutoMineIteration>) {
  if (!mineResult.tetraBlock) return {};
  const existing = existsSync(TETRA_OUT) ? JSON.parse(readFileSync(TETRA_OUT, "utf8")) : {};
  return {
    ...existing,
    tip: mineResult.tetraBlock,
    height: mineResult.tetraBlock.height,
    supply: (existing.supply ?? 50) + (mineResult.tetraBlock.reward ?? 50),
  };
}

function buildHonestSummary(
  discovery: AutoMineDiscovery,
  mined: boolean,
  live: boolean,
): string {
  const best = discovery.bestTarget;
  if (!best) return "No mineable target found.";
  if (best.verdict === "FAIL_CLOSED") {
    return `${best.label} is FAIL_CLOSED — ${best.honestyNote}`;
  }
  if (!live) {
    return `Dry-run: best target ${best.label} (${best.verdict}). Set AUTO_MINE_LIVE=1 for Tetra-PoW local mining. BTC/ETH mainnet remain impossible on CPU.`;
  }
  if (mined) {
    return `Live: mined Tetra-PoW block on ${best.label}. Reward is local EXCAL ledger — not L1 ETH/BTC.`;
  }
  return `Live mode: ${best.label} selected but no block mined this iteration.`;
}

function printStatus(status: AutoMineStatus) {
  console.log(`Mode:       ${status.mode}`);
  console.log(`Iteration:  ${status.iteration}`);
  console.log(`Best:       ${status.discovery.bestTarget?.label ?? "none"} (${status.discovery.bestTarget?.verdict ?? "n/a"})`);
  console.log(`Mined:      ${status.lastMine.mined}`);
  if (status.lastMine.tetraTipHash) {
    console.log(`Tetra tip:  h${status.lastMine.tetraHeight} ${status.lastMine.tetraTipHash.slice(0, 16)}…`);
  }
  console.log(`Dust fuel:  ${status.dustFlywheel.spendableKeyedEth.toFixed(8)} ETH keyed`);
  console.log("");
  console.log("Targets:");
  for (const t of status.discovery.targets) {
    console.log(`  [${t.verdict}] ${t.id}: mineable=${t.mineable} reward=${t.expectedRewardPerDay}`);
  }
  console.log("");
  console.log(status.honestSummary);
  console.log("");
  console.log(`Wrote ${AUTO_MINE_STATUS_PATH}`);
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  AUTO-MINE DAEMON — discover · evaluate · mine · collect      ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(`Live: ${LIVE ? "YES" : "NO (dry-run)"}  Interval: ${INTERVAL_MS || "single run"}`);
  console.log("");

  if (DISCOVER_ONLY) {
    const signer = resolveBridgeKey();
    const discovery = runAutoMineDiscovery({
      walletPresent: !!signer,
      walletAddress: signer?.address ?? null,
    });
    console.log(JSON.stringify(discovery, null, 2));
    return;
  }

  let iteration = 0;
  do {
    iteration++;
    const status = await runIteration(iteration);
    printStatus(status);
    if (INTERVAL_MS <= 0) break;
    console.log(`Sleeping ${INTERVAL_MS}ms…`);
    await new Promise((r) => setTimeout(r, INTERVAL_MS));
  } while (INTERVAL_MS > 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
