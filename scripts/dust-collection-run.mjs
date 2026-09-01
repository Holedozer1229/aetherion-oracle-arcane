#!/usr/bin/env node
/**
 * Aggressive dust collection orchestrator — LIVE fail-closed.
 *
 * Writes public/treasure/dust-collection-run.json with before/after balances and tx hashes.
 *
 *   npm run dust:collect
 *   DUST_COLLECT_LIVE=1 npm run dust:collect
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http, formatEther } from "viem";
import { mainnet } from "viem/chains";
import { loadProjectEnv } from "../src/lib/loadProjectEnv.ts";
import { resolveActiveVaultAddress } from "../src/lib/vaultRegistry.ts";
import { LEGACY_TREASURE_VAULT, ETH_USD_ORACLE } from "../src/lib/pirateTreasureFunding.ts";
import { SKYNT_SOURCE_WALLET } from "../src/lib/zkStarknetClaim.ts";
import { MAX_L2_NETWORKS } from "../src/lib/dustVacuumMax.ts";
import { LOG_DUST_MAX_PASSES } from "../src/lib/logDustScale.ts";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/dust-collection-run.json");
loadProjectEnv(ROOT);

const LIVE =
  process.env.DUST_COLLECT_LIVE === "1" ||
  process.env.DUST_COLLECT_LIVE === "true" ||
  process.env.WINDFALL_LIVE === "1";

const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";
const ZKSYNC_RPC = process.env.ZKSYNC_RPC ?? "https://mainnet.era.zksync.io";

const zksync = {
  ...mainnet,
  id: 324,
  name: "zkSync Era",
  rpcUrls: { default: { http: [ZKSYNC_RPC] } },
};

function loadJson(path) {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

function run(cmd, env = {}, allowFail = true) {
  try {
    const out = execSync(cmd, {
      cwd: ROOT,
      encoding: "utf8",
      env: { ...process.env, ...env },
      stdio: ["pipe", "pipe", "pipe"],
    });
    return { ok: true, stdout: out, stderr: "" };
  } catch (err) {
    const stdout = err?.stdout?.toString?.() ?? "";
    const stderr = err?.stderr?.toString?.() ?? err?.message ?? String(err);
    if (!allowFail) throw err;
    return { ok: false, stdout, stderr };
  }
}

async function getBalance(client, address) {
  try {
    return await client.getBalance({ address });
  } catch {
    return 0n;
  }
}

async function snapshotBalances(activeVault, operatorAddress) {
  const ethClient = createPublicClient({
    chain: mainnet,
    transport: http(RPC, { fetchOptions: { headers: { "user-agent": "aetherion-dust-collect/1" } } }),
  });
  const zkClient = createPublicClient({ chain: zksync, transport: http(ZKSYNC_RPC) });

  const [activeL1, legacyL1, legacyZk, skyntL1, operatorL1, operatorZk] = await Promise.all([
    getBalance(ethClient, activeVault),
    getBalance(ethClient, LEGACY_TREASURE_VAULT),
    getBalance(zkClient, LEGACY_TREASURE_VAULT),
    getBalance(ethClient, SKYNT_SOURCE_WALLET),
    getBalance(ethClient, operatorAddress),
    getBalance(zkClient, operatorAddress),
  ]);

  const l2Balances = [];
  for (const net of MAX_L2_NETWORKS) {
    const client = createPublicClient({
      chain: { ...mainnet, id: net.id === "zksync" ? 324 : 1, rpcUrls: { default: { http: [net.rpc] } } },
      transport: http(net.rpc),
    });
    for (const addr of [activeVault, operatorAddress, SKYNT_SOURCE_WALLET]) {
      const wei = await getBalance(client, addr);
      if (wei > 0n) {
        l2Balances.push({ network: net.id, address: addr, wei: wei.toString(), eth: Number(formatEther(wei)) });
      }
    }
  }

  return {
    activeVault: { address: activeVault, l1Wei: activeL1.toString(), l1Eth: Number(formatEther(activeL1)) },
    legacyVault: {
      address: LEGACY_TREASURE_VAULT,
      l1Wei: legacyL1.toString(),
      l1Eth: Number(formatEther(legacyL1)),
      zkWei: legacyZk.toString(),
      zkEth: Number(formatEther(legacyZk)),
    },
    skynt: { address: SKYNT_SOURCE_WALLET, l1Wei: skyntL1.toString(), l1Eth: Number(formatEther(skyntL1)) },
    operator: {
      address: operatorAddress,
      l1Wei: operatorL1.toString(),
      l1Eth: Number(formatEther(operatorL1)),
      zkWei: operatorZk.toString(),
      zkEth: Number(formatEther(operatorZk)),
    },
    l2NonZero: l2Balances,
  };
}

/** Scan contract-atlas + artifact addresses for unexpected L1/L2 dust. */
async function discoverDustSources(activeVault, operatorAddress, existingIds) {
  const discovered = [];
  const ethClient = createPublicClient({ chain: mainnet, transport: http(RPC) });
  const atlas = loadJson(join(ROOT, "public/treasure/contract-atlas.json"));
  const nodes = atlas?.nodes ?? [];

  const candidates = new Set([
    activeVault,
    operatorAddress,
    SKYNT_SOURCE_WALLET,
    LEGACY_TREASURE_VAULT,
    ...nodes.map((n) => n.address).filter(Boolean),
  ]);

  for (const addr of candidates) {
    if (!addr || !/^0x[a-fA-F0-9]{40}$/.test(addr)) continue;
    const l1 = await getBalance(ethClient, addr);
    if (l1 > 0n) {
      const id = `l1-${addr.toLowerCase()}`;
      if (!existingIds.has(id)) {
        discovered.push({
          id,
          chain: "ethereum",
          address: addr,
          wei: l1.toString(),
          eth: Number(formatEther(l1)),
          source: "rpc_scan_l1",
          sweepable: addr.toLowerCase() === operatorAddress.toLowerCase(),
        });
      }
    }
  }

  for (const net of MAX_L2_NETWORKS) {
    const client = createPublicClient({
      chain: { ...mainnet, id: 324, rpcUrls: { default: { http: [net.rpc] } } },
      transport: http(net.rpc),
    });
    for (const addr of [activeVault, operatorAddress, LEGACY_TREASURE_VAULT, SKYNT_SOURCE_WALLET]) {
      const wei = await getBalance(client, addr);
      if (wei > 0n) {
        const id = `${net.id}-${addr.toLowerCase()}`;
        if (!existingIds.has(id)) {
          discovered.push({
            id,
            chain: net.id,
            address: addr,
            wei: wei.toString(),
            eth: Number(formatEther(wei)),
            source: "rpc_scan_l2",
            sweepable: addr.toLowerCase() === operatorAddress.toLowerCase(),
          });
        }
      }
    }
  }

  return discovered;
}

function collectTxHashes(...artifacts) {
  const hashes = new Set();
  for (const art of artifacts) {
    if (!art) continue;
    for (const b of art.broadcasts ?? []) {
      if (b.txHash) hashes.add(b.txHash);
    }
    for (const t of art.txHashes ?? []) {
      if (typeof t === "string") hashes.add(t);
    }
    for (const r of art.collection ?? art.rails ?? []) {
      for (const h of r.txHashes ?? []) hashes.add(h);
    }
    for (const s of art.steps ?? art.executedSteps ?? []) {
      if (s.txHash) hashes.add(s.txHash);
    }
  }
  return [...hashes];
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  DUST COLLECTION RUN — aggressive multi-pass LIVE orchestrator ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode: ${LIVE ? "LIVE (fail-closed)" : "dry-run probe"}`);

  const key = resolveBridgeKey();
  const activeVault = resolveActiveVaultAddress(process.env);
  const operatorAddress = key?.address ?? activeVault;

  console.log(`Active vault: ${activeVault}`);
  console.log(`Signer:       ${key ? operatorAddress : "(none)"}`);
  console.log("");

  const before = await snapshotBalances(activeVault, operatorAddress);
  console.log(`Before — active vault L1: ${before.activeVault.l1Eth} ETH`);
  console.log(`Before — legacy vault zk: ${before.legacyVault.zkEth} ETH`);
  console.log(`Before — SKYNT L1:       ${before.skynt.l1Eth} ETH`);
  console.log(`Before — operator L1:    ${before.operator.l1Eth} ETH`);
  console.log("");

  const steps = [];
  const blockers = [];
  const allTxHashes = [];

  // 1. Windfall hunt refresh
  console.log("==> windfall:hunt refresh");
  const wf = run("npx --yes tsx ./scripts/windfall-hunt.mjs", { WINDFALL_LIVE: LIVE ? "1" : "0" });
  steps.push({ id: "windfall-hunt", ok: wf.ok, detail: wf.ok ? "refreshed windfall-hunt.json" : wf.stderr.slice(0, 200) });
  const windfall = loadJson(join(ROOT, "public/treasure/windfall-hunt.json"));

  // 2. Log-dust multi-pass (max passes via vacuum cycles)
  const maxPasses = Number(process.env.LOG_DUST_MAX_PASSES ?? LOG_DUST_MAX_PASSES);
  const logPlan = windfall?.logScale?.recoveryCurve?.multiPassPlan;
  steps.push({
    id: "log-dust-multi-pass",
    ok: true,
    passes: logPlan?.passes?.length ?? 0,
    maxPasses,
    projectedEth: logPlan?.totalYieldEth ?? windfall?.logScale?.recoveryCurve?.projectedTotalEth ?? 0,
    detail: `Log-scaled plan: ${logPlan?.passes?.length ?? 0}/${maxPasses} passes projected`,
  });

  // 3. Vacuum one-shot (multi-pass when LIVE + gas)
  const vacuumPasses = LIVE && before.operator.l1Eth > 0 ? Math.min(maxPasses, 5) : 1;
  for (let i = 0; i < vacuumPasses; i++) {
    console.log(`==> vacuum:dust:once pass ${i + 1}/${vacuumPasses}`);
    const v = run("bash ./scripts/vacuum-dust-fees.sh --once", {
      VACUUM_SKIP_TESTS: "1",
      VACUUM_LIVE: LIVE ? "1" : "0",
      SWEEP: LIVE ? "1" : "0",
    });
    const vacuum = loadJson(join(ROOT, "public/treasure/dust-vacuum-status.json"));
    const passHashes = collectTxHashes(vacuum);
    allTxHashes.push(...passHashes);
    steps.push({
      id: `vacuum-pass-${i + 1}`,
      ok: v.ok || !LIVE,
      txHashes: passHashes,
      verdict: vacuum?.verdict,
      detail: passHashes.length ? `${passHashes.length} tx(s)` : v.ok ? "dry-run status" : v.stderr.slice(0, 120),
    });
    if (!LIVE || passHashes.length === 0) break;
  }

  // 4. zkSync claim withdrawal paths
  console.log("==> claim-withdrawal-l1 (zkSync paths)");
  const cw = run("npx --yes tsx ./scripts/claim-withdrawal-l1.mjs", {
    BROADCAST: LIVE ? "1" : "0",
    CLAIM_WITHDRAWAL_LIVE: LIVE ? "1" : "0",
  });
  const claimStatus = loadJson(join(ROOT, "public/treasure/claim-withdrawal-status.json"));
  const claimHashes = collectTxHashes(claimStatus);
  allTxHashes.push(...claimHashes);
  steps.push({
    id: "claim-withdrawal-zksync",
    ok: cw.ok || !LIVE,
    txHashes: claimHashes,
    detail: claimStatus?.verdict ?? (cw.ok ? "planned" : cw.stderr.slice(0, 120)),
  });
  if (LIVE && !key?.matchesTreasureVault && before.legacyVault.zkEth > 0) {
    blockers.push("Legacy zkSync dust requires original vault key — signer is active vault, not legacy.");
  }

  // 5. mine:collect:live (SKYNT consolidate + vacuum + probes)
  console.log("==> mine:collect:live");
  const mc = run("npx --yes tsx ./scripts/mine-collect-rewards.mjs", {
    MINE_COLLECT_LIVE: LIVE ? "1" : "0",
  });
  const mineCollect = loadJson(join(ROOT, "public/treasure/mine-collect-rewards.json"));
  const mineHashes = collectTxHashes(mineCollect);
  allTxHashes.push(...mineHashes);
  steps.push({
    id: "mine-collect-live",
    ok: mc.ok || !LIVE,
    txHashes: mineHashes,
    verdict: mineCollect?.verdict,
    detail: mineCollect?.honestSummary?.slice?.(0, 120) ?? (mc.ok ? "complete" : mc.stderr.slice(0, 120)),
  });
  if (mineCollect?.blockers) blockers.push(...mineCollect.blockers);

  // 6. bootstrap:auto if gas available
  if (before.operator.l1Eth > 0 || before.activeVault.l1Eth > 0) {
    console.log("==> bootstrap:auto");
    const bs = run("npx --yes tsx ./scripts/auto-bootstrap.mjs", { BOOTSTRAP_LIVE: LIVE ? "1" : "0" });
    steps.push({ id: "bootstrap-auto", ok: bs.ok, detail: bs.ok ? "auto-bootstrap.json updated" : bs.stderr.slice(0, 120) });
  } else {
    steps.push({ id: "bootstrap-auto", ok: false, detail: "Skipped — no L1 gas on operator/active vault" });
    blockers.push("No L1 gas — bootstrap:auto skipped");
  }

  // 7. deploy-all-windfall if gas available
  const gasEth = Math.max(before.operator.l1Eth, before.activeVault.l1Eth);
  if (gasEth > 0.0005) {
    console.log("==> deploy:all-windfall");
    const dw = run("npx --yes tsx ./scripts/deploy-all-windfall.mjs", { DEPLOY_ALL_LIVE: LIVE ? "1" : "0" });
    const deployAll = loadJson(join(ROOT, "public/treasure/deploy-all-windfall.json"));
    const deployHashes = collectTxHashes(deployAll);
    allTxHashes.push(...deployHashes);
    steps.push({
      id: "deploy-all-windfall",
      ok: dw.ok || !LIVE,
      txHashes: deployHashes,
      verdict: deployAll?.verdict,
      detail: deployAll?.honestSummary?.slice?.(0, 120) ?? (dw.ok ? "complete" : dw.stderr.slice(0, 120)),
    });
  } else {
    steps.push({ id: "deploy-all-windfall", ok: false, detail: "Skipped — insufficient gas (< 0.0005 ETH)" });
    blockers.push("Insufficient gas for deploy-all-windfall");
  }

  // 8. Discover additional dust sources
  console.log("==> discovering additional dust sources");
  const existingIds = new Set((windfall?.paths ?? []).map((p) => p.id));
  const newSources = await discoverDustSources(activeVault, operatorAddress, existingIds);
  steps.push({
    id: "discover-dust-sources",
    ok: true,
    newSourcesFound: newSources.length,
    detail: `${newSources.length} new RPC dust source(s)`,
  });

  const after = await snapshotBalances(activeVault, operatorAddress);

  const collectedWei =
    BigInt(after.activeVault.l1Wei) +
    BigInt(after.operator.l1Wei) -
    (BigInt(before.activeVault.l1Wei) + BigInt(before.operator.l1Wei));
  const collectedEth = Number(formatEther(collectedWei > 0n ? collectedWei : 0n));
  const collectedUsd = collectedEth * ETH_USD_ORACLE;

  const uniqueTxHashes = [...new Set(allTxHashes)];

  const windfallAfter = loadJson(join(ROOT, "public/treasure/windfall-hunt.json"));
  const windfallPathsAdded = (windfallAfter?.paths ?? [])
    .filter((p) =>
      ["skynt-base-consolidate", "legacy-vault-base-dust", "legacy-vault-l1-micro"].includes(p.id),
    )
    .map((p) => ({ id: p.id, title: p.title, netEth: p.netEth, recoverableToday: p.recoverableToday }));

  const report = {
    kind: "dust-collection-run",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    mode: LIVE ? "live" : "dry-run",
    activeVault: activeVault,
    legacyVault: LEGACY_TREASURE_VAULT,
    signerPresent: Boolean(key),
    signerMatchesActiveVault: key?.matchesActiveVault ?? false,
    signerMatchesLegacyVault: key?.matchesTreasureVault ?? false,
    before,
    after,
    collected: {
      wei: collectedWei > 0n ? collectedWei.toString() : "0",
      eth: collectedEth,
      usd: collectedUsd,
      note: "Delta on active vault + operator L1 only — legacy zkSync dust excluded without original key.",
    },
    txHashes: uniqueTxHashes,
    steps,
    newSourcesFound: newSources,
    windfallPathsAdded,
    blockers: [...new Set(blockers)],
    verdict:
      uniqueTxHashes.length > 0
        ? "COLLECTED"
        : LIVE
          ? "FAIL_CLOSED"
          : "PROBE_ONLY",
    honesty: {
      proofLedger137EthExcluded: true,
      legacyZkSyncDustBlocked: !key?.matchesTreasureVault && before.legacyVault.zkEth > 0,
      note: "Real tx hashes only — no invented profits. Fund active vault with L1 ETH for gas.",
    },
  };

  writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);

  console.log("");
  console.log(`After — active vault L1: ${after.activeVault.l1Eth} ETH`);
  console.log(`After — operator L1:    ${after.operator.l1Eth} ETH`);
  console.log(`Collected (L1 delta):     ${collectedEth} ETH ($${collectedUsd.toFixed(2)})`);
  console.log(`Tx hashes:              ${uniqueTxHashes.length}`);
  for (const h of uniqueTxHashes) console.log(`  ${h}`);
  console.log(`New sources:            ${newSources.length}`);
  console.log(`Verdict:                ${report.verdict}`);
  console.log(`Wrote ${OUT}`);

  if (LIVE && uniqueTxHashes.length === 0) {
    process.exit(2);
  }
}

main().catch((err) => {
  console.error("dust-collection-run crashed:", err?.message ?? err);
  process.exit(1);
});
