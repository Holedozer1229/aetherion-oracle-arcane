#!/usr/bin/env node
/**
 * 24/7 Merkaba Bitcoin dual-SHA256 header hunt daemon.
 *
 *   npm run mine:merkaba-btc:daemon
 *   BTC_NETWORK=signet npm run mine:merkaba-btc:daemon
 *   BTC_PAYOUT_ADDRESS=1YourAddress… npm run mine:merkaba-btc:daemon
 *
 * Env:
 *   BTC_NETWORK            mainnet|signet|testnet4|regtest (default mainnet)
 *   BTC_PAYOUT_ADDRESS     optional coinbase payout (never commit)
 *   BITCOIN_RPC            required for regtest; optional live submitblock
 *   BTC_MINE_LIVE=1        attempt submitblock on find (needs BITCOIN_RPC)
 *   BTC_BITS_OVERRIDE      easy target for local demos (hex, e.g. 1f00ffff)
 *   HASHES_PER_BATCH       hashes per mining batch (default 200000)
 *   STATUS_INTERVAL_MS     status refresh (default 30000)
 *   JOB_REFRESH_MS         re-fetch template (default 300000)
 *   RESTART_PAUSE_MS       delay after crash (default 5000)
 *
 * Status: public/treasure/merkaba-btc-daemon.json
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildMerkabaBtcDaemonStatus,
  fetchBtcNetworkMeta,
  formatHashrate,
  parseBtcNetwork,
  resolveMinerIdentity,
  runMiningBatch,
  MERKABA_BTC_DAEMON_HONESTY,
  BTC_NETWORKS,
  compareHashToTarget,
} from "../src/lib/mining/merkabaBtcDaemon.ts";
import {
  checkCoinProfitGate,
  loadMiningProfitGateConfig,
  miningProfitGateTraceLines,
} from "../src/lib/mining/miningProfitGate.ts";
import { bitsToTarget } from "../src/lib/bitcoinBlockMine.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STATUS_PATH = join(ROOT, "public/treasure/merkaba-btc-daemon.json");
const GATE_PATH = join(ROOT, "public/treasure/mining-profit-gate.json");

const NETWORK = parseBtcNetwork(process.env.BTC_NETWORK);
const PAYOUT = process.env.BTC_PAYOUT_ADDRESS ?? "";
const RPC = process.env.BITCOIN_RPC ?? "";
const LIVE = process.env.BTC_MINE_LIVE === "1";
const BITS_OVERRIDE = process.env.BTC_BITS_OVERRIDE
  ? Number.parseInt(process.env.BTC_BITS_OVERRIDE, 16)
  : undefined;
const HASHES_PER_BATCH = Number(process.env.HASHES_PER_BATCH || 200_000);
const STATUS_INTERVAL_MS = Number(process.env.STATUS_INTERVAL_MS || 30_000);
const JOB_REFRESH_MS = Number(process.env.JOB_REFRESH_MS || 300_000);
const RESTART_PAUSE_MS = Number(process.env.RESTART_PAUSE_MS || 5_000);
const GATE_CONFIG = loadMiningProfitGateConfig();
const PROFIT_RECHECK_MS = Number(process.env.MINING_PROFIT_RECHECK_MS || 300_000);

const BTC_COIN_ID = {
  mainnet: "bitcoin-mainnet",
  signet: "bitcoin-signet",
  testnet4: "bitcoin-testnet4",
  regtest: "bitcoin-regtest",
};

function fromHex(hex) {
  const h = hex.replace(/^0x/i, "").toLowerCase();
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function reverse(bytes) {
  return Uint8Array.from(bytes).reverse();
}

function isBetterHash(candidate, current, target) {
  if (!candidate) return false;
  if (!current) return true;
  const cBe = reverse(fromHex(candidate));
  const curBe = reverse(fromHex(current));
  for (let i = 0; i < 32; i++) {
    if (cBe[i] !== curBe[i]) return cBe[i] < curBe[i];
  }
  return false;
}

function writeStatus(status) {
  mkdirSync(dirname(STATUS_PATH), { recursive: true });
  writeFileSync(STATUS_PATH, `${JSON.stringify(status, null, 2)}\n`);
}

async function submitBlock(blockHex) {
  if (!RPC) return { live: false, ok: false, error: "dry-run: no BITCOIN_RPC" };
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "submitblock",
      params: [blockHex],
    }),
  });
  const json = await res.json();
  return {
    live: true,
    ok: !json.error && (json.result === null || json.result === undefined),
    error: json.error?.message,
  };
}

async function runDaemon() {
  const cfg = BTC_NETWORKS[NETWORK];
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  MERKABA × BITCOIN — 24/7 dual-SHA256 header hunt            ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(MERKABA_BTC_DAEMON_HONESTY);
  console.log("");
  console.log(`network: ${cfg.label} (${NETWORK})`);
  console.log(`hashes/batch: ${HASHES_PER_BATCH}`);
  console.log(`live submit: ${LIVE && RPC ? "yes" : "no (dry-run)"}`);
  if (BITS_OVERRIDE) console.log(`bits override: 0x${BITS_OVERRIDE.toString(16)} (demo)`);
  if (cfg.mainnetCpuOddsNearZero) {
    console.log("HONEST: mainnet CPU mining will almost certainly never find a block.");
    console.log("       Use signet/testnet4/regtest for learning; this proves continuous SHA256d.");
  }
  console.log("");

  if (NETWORK === "regtest" && !RPC) {
    console.error("FAIL_CLOSED: BITCOIN_RPC required for BTC_NETWORK=regtest");
    process.exit(1);
  }

  const coinId = BTC_COIN_ID[NETWORK] ?? "bitcoin-mainnet";
  const initialGate = await checkCoinProfitGate(coinId, {
    config: GATE_CONFIG,
    btcNetwork: NETWORK,
  });
  mkdirSync(dirname(GATE_PATH), { recursive: true });
  writeFileSync(GATE_PATH, `${JSON.stringify(initialGate.gateStatus, null, 2)}\n`);
  for (const line of miningProfitGateTraceLines(initialGate.gateStatus)) console.log(line);
  if (!initialGate.worthwhile && !GATE_CONFIG.force && !initialGate.learningOk) {
    console.error("\nPROFIT_GATE_IDLE:", initialGate.reason);
    console.error(initialGate.recommendation);
    writeStatus({
      kind: "merkaba-btc-daemon",
      version: "1.0.0",
      updatedAt: new Date().toISOString(),
      running: false,
      network: NETWORK,
      networkLabel: cfg.label,
      honesty: MERKABA_BTC_DAEMON_HONESTY,
      error: "PROFIT_GATE_IDLE",
      profitGate: {
        worthwhile: false,
        estimatedDailyUsd: initialGate.estimatedDailyUsd,
        reason: initialGate.reason,
        recommendation: initialGate.recommendation,
        minDailyUsd: GATE_CONFIG.minDailyUsd,
      },
    });
    process.exit(0);
  }
  if (initialGate.learningOk && !initialGate.worthwhile && !GATE_CONFIG.force) {
    console.warn("Learning network — $0 profit expected. Running for demo/integration only.");
  }
  if (GATE_CONFIG.force && !initialGate.worthwhile) {
    console.warn("MINING_FORCE=1 — starting BTC daemon despite unprofitable estimate.");
  }

  const identity = resolveMinerIdentity(PAYOUT || undefined);
  console.log(`miner: ${identity.minerAddress}${identity.payoutConfigured ? " (BTC_PAYOUT_ADDRESS)" : " (dual-secp)"}`);

  let meta = await fetchBtcNetworkMeta({ network: NETWORK, rpcUrl: RPC || undefined });
  console.log(
    `template: height ${meta.tip.height + 1} · tip ${meta.tip.hash.slice(0, 16)}… · bits 0x${meta.bits.toString(16)} · source ${meta.tip.source}`,
  );

  const runtime = {
    running: true,
    startedAt: new Date().toISOString(),
    restarts: 0,
    totalAttempts: 0,
    totalHashes: 0,
    batchesCompleted: 0,
    hashrateHps: null,
    bestHash: null,
    bestHashMeetsTarget: false,
    claimStatus: "NO_FIND",
    headerHash: null,
    submitError: null,
    liveSubmitAttempted: false,
    minerAddress: identity.minerAddress,
    payoutConfigured: identity.payoutConfigured,
    payoutPrefix: identity.payoutPrefix,
  };

  let shuttingDown = false;
  let lastHashWindow = { hashes: 0, at: Date.now() };
  let lastTemplateHeight = meta.tip.height;

  function emitStatus() {
    writeStatus(
      buildMerkabaBtcDaemonStatus({
        network: NETWORK,
        meta,
        runtime,
        hashesPerBatch: HASHES_PER_BATCH,
      }),
    );
  }

  async function refreshTemplateIfNeeded() {
    try {
      const fresh = await fetchBtcNetworkMeta({ network: NETWORK, rpcUrl: RPC || undefined });
      if (fresh.tip.height !== lastTemplateHeight) {
        console.log(`\n==> Chain advanced ${lastTemplateHeight} → ${fresh.tip.height} — refreshing template`);
        meta = fresh;
        lastTemplateHeight = fresh.tip.height;
      }
    } catch (e) {
      console.warn("Template refresh failed:", e?.message ?? e);
    }
  }

  async function miningLoop() {
    while (!shuttingDown) {
      const batchStart = Date.now();
      const batch = runMiningBatch({
        meta,
        maxHashes: HASHES_PER_BATCH,
        dualKey: identity.dualKey,
        payout: identity.payout,
        bitsOverride: BITS_OVERRIDE,
      });

      runtime.totalAttempts += 1;
      runtime.totalHashes += batch.attempt.hashesTried;
      runtime.batchesCompleted += 1;

      const bits = BITS_OVERRIDE ?? meta.bits;
      const target = bitsToTarget(bits);
      if (batch.bestHash && isBetterHash(batch.bestHash, runtime.bestHash, target)) {
        runtime.bestHash = batch.bestHash;
        runtime.bestHashMeetsTarget =
          compareHashToTarget(reverse(fromHex(batch.bestHash)), target) <= 0;
      }

      const elapsed = (Date.now() - batchStart) / 1000;
      if (elapsed > 0) {
        const batchHps = batch.attempt.hashesTried / elapsed;
        runtime.hashrateHps = batchHps;
      }

      const windowElapsed = (Date.now() - lastHashWindow.at) / 1000;
      if (windowElapsed >= 10) {
        const windowHashes = runtime.totalHashes - lastHashWindow.hashes;
        runtime.hashrateHps = windowHashes / windowElapsed;
        lastHashWindow = { hashes: runtime.totalHashes, at: Date.now() };
        const hr = formatHashrate(runtime.hashrateHps);
        const best = runtime.bestHash ? runtime.bestHash.slice(0, 16) : "—";
        console.log(
          `batch #${runtime.batchesCompleted} · ${hr ?? "?"} · total ${runtime.totalHashes.toLocaleString()} hashes · best ${best}… · height ${meta.tip.height + 1}`,
        );
      }

      if (batch.found && batch.attempt.blockHex) {
        runtime.claimStatus = "HEADER_FOUND_DRY_RUN";
        runtime.headerHash = batch.attempt.header?.hash ?? null;
        console.log("\n==> HEADER FOUND (valid PoW) — preparing claim");
        console.log(`    hash: ${runtime.headerHash}`);
        console.log(`    miner: ${batch.attempt.coinbase.minerAddress}`);

        if (LIVE && RPC) {
          runtime.liveSubmitAttempted = true;
          const sub = await submitBlock(batch.attempt.blockHex);
          if (sub.ok) {
            runtime.claimStatus = "BLOCK_ACCEPTED";
            console.log("==> submitblock ACCEPTED by bitcoind");
          } else {
            runtime.claimStatus = "SUBMIT_FAILED";
            runtime.submitError = sub.error ?? "submitblock rejected";
            console.warn(`==> submitblock failed: ${runtime.submitError}`);
          }
        } else {
          runtime.submitError = "dry-run: set BTC_MINE_LIVE=1 + BITCOIN_RPC to submitblock";
        }
        emitStatus();
        // Continue hunting next template after a find attempt
        await refreshTemplateIfNeeded();
      }

      if (runtime.batchesCompleted % 50 === 0) {
        await refreshTemplateIfNeeded();
      }
    }
  }

  function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    runtime.running = false;
    if (profitTimer) clearInterval(profitTimer);
    console.log("\n==> Shutting down merkaba-btc daemon…");
    emitStatus();
    process.exit(0);
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  async function recheckProfitGate() {
    if (shuttingDown || GATE_CONFIG.force || cfg.learningNetwork) return;
    const gate = await checkCoinProfitGate(coinId, {
      config: GATE_CONFIG,
      hashrateHps: runtime.hashrateHps ?? undefined,
      btcNetwork: NETWORK,
    });
    writeFileSync(GATE_PATH, `${JSON.stringify(gate.gateStatus, null, 2)}\n`);
    if (!gate.worthwhile && GATE_CONFIG.autoStop) {
      console.warn("\nPROFIT_GATE_AUTO_STOP:", gate.reason);
      console.warn(gate.recommendation);
      shutdown();
    }
  }

  const statusTimer = setInterval(emitStatus, STATUS_INTERVAL_MS);
  statusTimer.unref();

  const profitTimer = setInterval(() => {
    recheckProfitGate().catch((e) => console.warn("Profit gate recheck failed:", e?.message ?? e));
  }, PROFIT_RECHECK_MS);
  profitTimer.unref();

  const jobTimer = setInterval(refreshTemplateIfNeeded, JOB_REFRESH_MS);
  jobTimer.unref();

  emitStatus();

  try {
    await miningLoop();
  } catch (e) {
    runtime.running = false;
    runtime.error = e instanceof Error ? e.message : String(e);
    emitStatus();
    throw e;
  }
}

async function main() {
  let restarts = 0;
  while (true) {
    try {
      await runDaemon();
      break;
    } catch (e) {
      restarts += 1;
      console.error(`Daemon crash (${restarts}):`, e);
      await new Promise((r) => setTimeout(r, RESTART_PAUSE_MS));
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
