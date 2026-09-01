#!/usr/bin/env node
/**
 * Windfall Hunt — chains every honest micro-recovery path into one orchestrator.
 *
 * Default: dry-run — writes public/treasure/windfall-hunt.json and exits 0.
 * Live:    WINDFALL_LIVE=1 — same RPC probes; never fakes txs or profits.
 *
 *   npm run windfall:hunt
 *   WINDFALL_LIVE=1 npm run windfall:hunt
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http, formatEther } from "viem";
import { mainnet } from "viem/chains";
import { Connection, PublicKey } from "@solana/web3.js";
import {
  buildWindfallHunt,
  windfallTraceLines,
} from "../src/lib/windfallHunt.ts";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";
import { SKYNT_SOURCE_WALLET } from "../src/lib/zkStarknetClaim.ts";
import { SOLANA_DERIVED_EVM } from "../src/lib/liveMainnetLedger.ts";
import { LAST_VACUUM_NET_WEI } from "../src/lib/engineSelfFund.ts";
import { SOLANA_DEPLOY_WALLET } from "../src/lib/wormholeEventHorizon.ts";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";
import { loadProjectEnv } from "../src/lib/loadProjectEnv.ts";
import { resolveActiveVaultAddress } from "../src/lib/vaultRegistry.ts";
import { LEGACY_TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
loadProjectEnv(ROOT);
const OUT = join(ROOT, "public/treasure/windfall-hunt.json");
const SPEND = join(ROOT, "public/treasure/spendability-playbook.json");
const VACUUM = join(ROOT, "public/treasure/dust-vacuum-status.json");
const TETRA = join(ROOT, "public/treasure/tetra-pow.json");
const SKYNT = join(ROOT, "public/treasure/skynt-provenance-chain.json");

const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";
const ZKSYNC_RPC = process.env.ZKSYNC_RPC ?? "https://mainnet.era.zksync.io";
const SOLANA_RPC = process.env.SOLANA_RPC ?? "https://api.mainnet-beta.solana.com";
const LIVE = process.env.WINDFALL_LIVE === "1" || process.env.WINDFALL_LIVE === "true";

const zksync = {
  ...mainnet,
  id: 324,
  name: "zkSync Era",
  rpcUrls: { default: { http: [ZKSYNC_RPC] } },
};

const BASE_RPC = process.env.BASE_RPC ?? "https://base.publicnode.com";
const base = {
  ...mainnet,
  id: 8453,
  name: "Base",
  rpcUrls: { default: { http: [BASE_RPC] } },
};

async function getBalance(client, address) {
  try {
    return await client.getBalance({ address });
  } catch {
    return 0n;
  }
}

function loadJson(path) {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

async function solanaBalanceLamports() {
  try {
    const conn = new Connection(SOLANA_RPC, "confirmed");
    const pk = new PublicKey(SOLANA_DEPLOY_WALLET);
    return BigInt(await conn.getBalance(pk));
  } catch {
    return 0n;
  }
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  WINDFALL HUNT — honest micro-recovery orchestrator            ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode: ${LIVE ? "live RPC probe" : "dry-run"}`);
  console.log("137 ETH proof-ledger: EXCLUDED from recoverable totals");
  console.log("");

  const ethClient = createPublicClient({
    chain: mainnet,
    transport: http(RPC, { fetchOptions: { headers: { "user-agent": "aetherion-windfall/1" } } }),
  });
  const zkClient = createPublicClient({ chain: zksync, transport: http(ZKSYNC_RPC) });

  let operatorAddress = SOLANA_DERIVED_EVM;
  let signerPresent = false;
  let signerIsVault = false;
  try {
    const key = resolveBridgeKey();
    if (key?.address) {
      operatorAddress = key.address;
      signerPresent = true;
      signerIsVault = key.address.toLowerCase() === TREASURE_VAULT.toLowerCase();
    }
  } catch {
    /* no signer */
  }

  const baseClient = createPublicClient({ chain: base, transport: http(BASE_RPC) });
  const activeVault = resolveActiveVaultAddress(process.env);
  const [activeVaultL1, vaultL1, vaultZk, operatorL1, skyntL1, skyntBase, legacyBase, feeData, solLamports] =
    await Promise.all([
    ethClient.getBalance({ address: activeVault }),
    ethClient.getBalance({ address: LEGACY_TREASURE_VAULT }),
    zkClient.getBalance({ address: LEGACY_TREASURE_VAULT }),
    ethClient.getBalance({ address: operatorAddress }),
    ethClient.getBalance({ address: SKYNT_SOURCE_WALLET }),
    getBalance(baseClient, SKYNT_SOURCE_WALLET),
    getBalance(baseClient, LEGACY_TREASURE_VAULT),
    ethClient.getFeeHistory({ blockCount: 1, rewardPercentiles: [50] }).catch(() => null),
    solanaBalanceLamports(),
  ]);

  const l1WeiPerGas =
    feeData?.baseFeePerGas?.[0] != null
      ? feeData.baseFeePerGas[0] + (feeData.reward?.[0]?.[0] ?? 0n)
      : undefined;

  const vacuum = loadJson(VACUUM);
  const tetra = loadJson(TETRA);
  const provenance = loadJson(SKYNT) ?? {
    stateSig: "0x0",
    verdict: "MISSING",
    onChainL1TxFound: 0,
  };

  const spendability = loadJson(SPEND);

  const hunt = buildWindfallHunt({
    vaultL1Wei: activeVaultL1 > 0n ? activeVaultL1 : vaultL1,
    vaultZkWei: vaultZk,
    legacyVaultL1Wei: vaultL1,
    skyntBaseWei: skyntBase,
    legacyVaultBaseWei: legacyBase,
    operatorL1Wei: operatorL1,
    skyntPortfolioL1Wei: skyntL1,
    vacuumStockWei: BigInt(LAST_VACUUM_NET_WEI),
    vacuumNetWei: vacuum?.profit?.netWei ? BigInt(vacuum.profit.netWei) : undefined,
    vacuumCostWei: vacuum?.profit?.costWei ? BigInt(vacuum.profit.costWei) : undefined,
    solanaLamports: solLamports,
    tetraSupply: tetra?.supply ?? 0,
    tetraTipHash: tetra?.tip?.hash ?? null,
    operatorAddress,
    signerPresent,
    signerIsVault,
    spendabilityVerdict: spendability?.verdict ?? null,
    l1WeiPerGas,
    live: LIVE,
  });

  writeFileSync(OUT, `${JSON.stringify(hunt, null, 2)}\n`);

  console.log(`Active L1:   ${formatEther(activeVaultL1)} ETH (${activeVault})`);
  console.log(`Legacy L1:   ${formatEther(vaultL1)} ETH`);
  console.log(`Legacy zk:   ${formatEther(vaultZk)} ETH`);
  console.log(`Operator:    ${operatorAddress}  ${formatEther(operatorL1)} ETH`);
  console.log(`SKYNT L1:    ${formatEther(skyntL1)} ETH`);
  console.log(`SKYNT Base:  ${formatEther(skyntBase)} ETH`);
  console.log(`Legacy Base: ${formatEther(legacyBase)} ETH`);
  console.log(`Solana:      ${solLamports} lamports`);
  console.log(`Signer:      ${signerPresent ? (signerIsVault ? "vault key" : "non-vault") : "absent"}`);
  console.log("");
  console.log(`Net recoverable:  ${hunt.totals.netRecoverableEth} ETH ($${hunt.totals.netRecoverableUsd})`);
  console.log(`Log-scaled plan:  ${hunt.logScale.recoveryCurve.projectedTotalEth} ETH ($${hunt.logScale.recoveryCurve.projectedTotalUsd}) — ${hunt.logScale.recoveryCurve.multiPassPlan.passes.length} passes`);
  console.log(`Today (keys+gas): ${hunt.totals.recoverableTodayEth} ETH ($${hunt.totals.recoverableTodayUsd})`);
  console.log(`Grant potential:  $${hunt.totals.grantPotentialUsd.toLocaleString()}`);
  console.log(`137 ETH:          EXCLUDED (proof-ledger)`);
  console.log("");
  console.log(`Verdict: ${hunt.verdict}`);
  console.log(hunt.honestSummary);
  console.log("");
  console.log(`Oracle: ${hunt.oracle.card} · ${hunt.oracle.caduceus.hexagram}`);
  console.log(`Fortune: ${hunt.oracle.fortune}`);
  console.log("");
  console.log("Top paths:");
  for (const p of hunt.paths.slice(0, 5)) {
    console.log(`  [${p.rank}] ${p.title} · $${p.netUsd} · today=${p.recoverableToday}`);
  }
  console.log("");
  console.log(`Wrote ${OUT}`);
  console.log("");
  for (const line of windfallTraceLines(hunt)) {
    console.log(line);
  }
}

main().catch((err) => {
  console.error("windfall-hunt crashed:", err?.message ?? err);
  process.exit(1);
});
