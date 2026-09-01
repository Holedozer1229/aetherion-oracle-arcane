/**
 * Unified mine-and-collect orchestrator — honest mining + real collection only with tx proof.
 *
 * Sequence: mine all networks → consolidate recoverable → collect to operator wallet.
 * 137 ETH remains proof-ledger only — never counted as collected without on-chain proof.
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createPublicClient, formatEther, http } from "viem";
import { mainnet } from "viem/chains";
import { runAlchemicalHunt } from "./alchemicalHunt";
import { resolveBridgeKey } from "./bridgeKeyResolver";
import {
  CROSS_CHAIN_MINE_PATH,
  detectAvailableNetworks,
  runCrossChainMine,
  type CrossChainMineReport,
  type NetworkMineResult,
} from "./crossChainCpuMine";
import { isLiveBroadcastEnabled } from "./dustVacuum";
import { CANONICAL_BOOTY_ETH, LEGACY_TREASURE_VAULT } from "./pirateTreasureFunding";
import { resolveActiveVaultAddress } from "./vaultRegistry";
import { SKYNT_SOURCE_WALLET } from "./zkStarknetClaim";
import {
  STX_ORE_SHARES_PATH,
  STX_ORE_TICK,
  runStxOreMine,
  type StxOreSharesReport,
} from "./stxOreShares";
import {
  TETRA_POW_PATH,
  TETRA_REWARD,
  TETRA_TICK,
  buildGenesis,
  buildTetraView,
  draftNextBlock,
  mineBlock,
  TETRA_DIFFICULTY_BITS,
} from "./tetraPow";
import { isLiveFlag } from "./loadProjectEnv";

export const MINE_COLLECT_REWARDS_PATH = "/treasure/mine-collect-rewards.json";

export const MINE_COLLECT_HONESTY =
  "Mine & Collect runs honest CPU hunts (Tetra-PoW EXCAL, STX-ORE ledger, cross-chain probes, BTC header hunt) then attempts real collection (vacuum, zkSync withdraw, SKYNT consolidate, testnet faucet probes). Rewards count as collected ONLY with verifiable tx hashes. 137 ETH is proof-ledger — not spendable without claimStarkProof. Browser MetaMask collection is documented for UI — vault keys required for CLI live sweeps.";

export type RewardVerdict =
  | "COLLECTED"
  | "MINED_LEDGER"
  | "NO_FIND"
  | "FAIL_CLOSED"
  | "PROBE_ONLY"
  | "SKIPPED";

export type NetworkRewardRow = {
  networkId: string;
  name: string;
  token: string;
  minedAmount: number;
  minedLabel: string;
  collectedAmount: number;
  collectedLabel: string;
  txHash: string | null;
  verdict: RewardVerdict;
  honesty: string;
};

export type CollectionRailResult = {
  rail: string;
  attempted: boolean;
  collectedEth: number;
  collectedSol: number;
  txHashes: string[];
  verdict: RewardVerdict;
  detail: string;
};

export type MineCollectReport = {
  kind: "mine-collect-rewards";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  verdict: "COLLECTED" | "MINED_ONLY" | "FAIL_CLOSED" | "NO_FIND";
  honestSummary: string;
  phases: {
    mining: { completed: boolean; networks: number; found: number };
    collection: { completed: boolean; railsAttempted: number; txCount: number };
  };
  networks: NetworkRewardRow[];
  collection: CollectionRailResult[];
  totals: {
    realEthCollected: number;
    realSolCollected: number;
    excalMined: number;
    stxOreMined: number;
    btcMined: number;
    txHashes: string[];
  };
  operator: {
    address: string | null;
    l1Eth: number;
    keySource: string | null;
    fundedForGas: boolean;
  };
  vault: {
    address: string;
    activeAddress: string;
    legacyAddress: string;
    l1Eth: number;
    activeL1Eth: number;
    zkEth: number;
    canonicalBootyEth: number;
    spendableCanonical: false;
  };
  blockers: string[];
  metamaskUiNote: string;
  artifact: typeof MINE_COLLECT_REWARDS_PATH;
  honesty: {
    rewardOnlyWithTxProof: true;
    proofLedger137ExcludedFromCollected: true;
    note: typeof MINE_COLLECT_HONESTY;
  };
};

export type MineCollectEnv = {
  root?: string;
  live?: boolean;
  ethereumRpc?: string;
  zksyncRpc?: string;
  sepoliaRpc?: string;
  holeskyRpc?: string;
  solanaDevnetRpc?: string;
  btcMaxHashes?: number;
  crosschainMaxWorkers?: number;
  stxOreBits?: number;
  stxOreMaxHashes?: number;
  tetraBits?: number;
  tetraExtraBlocks?: number;
  /** When set, exec vacuum / write tetra artifacts (CLI). Browser/tests pass false. */
  writeArtifacts?: boolean;
  /** Optional exec for vacuum script (tests inject mock). */
  runVacuumOnce?: () => { broadcasts: Array<{ txHash: string; chain: string }>; blockers: string[] };
};

const METAMASK_UI_NOTE =
  "Browser: connect MetaMask or Rainbow on /bridge/booty or SphinxOS Bridge to sign user-wallet collects. CLI vault/zkSync sweeps require TREASURE_BRIDGE_PRIVATE_KEY via loadProjectEnv — never fakes 137 ETH.";

const ETHEREUM_RPC_DEFAULT = "https://ethereum.publicnode.com";
const ZKSYNC_RPC_DEFAULT = "https://mainnet.era.zksync.io";

function weiToEth(wei: bigint): number {
  return Number(wei) / 1e18;
}

function loadJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return null;
  }
}

function mineTetraLocal(bits: number, extra: number) {
  const genesis = buildGenesis(bits);
  const chain = [genesis];
  for (let i = 0; i < extra; i += 1) {
    chain.push(mineBlock(draftNextBlock(chain[chain.length - 1], "mine-collect-cpu")));
  }
  return buildTetraView(chain);
}

function networkRowFromMine(r: NetworkMineResult): NetworkRewardRow {
  return {
    networkId: r.networkId,
    name: r.name,
    token: r.token,
    minedAmount: r.found ? r.rewardUnits : 0,
    minedLabel: r.found ? r.rewardLabel : `0 ${r.token}`,
    collectedAmount: 0,
    collectedLabel: "0 (ledger / probe — no tx)",
    txHash: null,
    verdict: r.found ? "MINED_LEDGER" : r.verdict === "NO_FIND" ? "NO_FIND" : "PROBE_ONLY",
    honesty: r.honesty,
  };
}

function rowFromStxOre(report: StxOreSharesReport): NetworkRewardRow {
  return {
    networkId: "stacks-stx-ore",
    name: "STX Ore Shares",
    token: STX_ORE_TICK,
    minedAmount: report.sharesMinted,
    minedLabel: `${report.sharesMinted} ${STX_ORE_TICK} (ledger)`,
    collectedAmount: 0,
    collectedLabel: "0 STX (ledger only — not spendable Stacks)",
    txHash: null,
    verdict: report.oreDeposit.found ? "MINED_LEDGER" : "NO_FIND",
    honesty: report.honesty.note,
  };
}

function rowFromBtc(hunt: Awaited<ReturnType<typeof runAlchemicalHunt>>): NetworkRewardRow {
  const btc = hunt.bitcoin;
  const subsidy = btc.found ? Number(btc.coinbase.valueSats) / 1e8 : 0;
  return {
    networkId: "bitcoin-mainnet",
    name: "Bitcoin mainnet header hunt",
    token: "BTC",
    minedAmount: subsidy,
    minedLabel: btc.found ? `${subsidy} BTC (header found)` : "0 BTC (NO_FIND expected)",
    collectedAmount: 0,
    collectedLabel: "0 BTC (no accepted submitblock)",
    txHash: null,
    verdict: btc.found ? "MINED_LEDGER" : "NO_FIND",
    honesty: "Real double-SHA256 against live tip — CPU NO_FIND expected on mainnet.",
  };
}

function rowFromTetra(supply: number, tipHash: string): NetworkRewardRow {
  return {
    networkId: "tetra-pow-excal",
    name: "Tetra-PoW EXCAL",
    token: TETRA_TICK,
    minedAmount: TETRA_REWARD,
    minedLabel: `${TETRA_REWARD} ${TETRA_TICK} (ledger block)`,
    collectedAmount: 0,
    collectedLabel: "0 EXCAL on L1 (CREATE2 not funded)",
    txHash: null,
    verdict: "MINED_LEDGER",
    honesty: `Local CPU mine · chain supply ${supply} · tip ${tipHash.slice(0, 16)}…`,
  };
}

/** Probe testnet faucet rails — no automated claim without human faucet + funded wallet. */
function buildFaucetProbes(env: MineCollectEnv): CollectionRailResult[] {
  const rails: CollectionRailResult[] = [];
  const probes = [
    { rail: "ethereum-sepolia-faucet", rpc: env.sepoliaRpc, token: "ETH" },
    { rail: "ethereum-holesky-faucet", rpc: env.holeskyRpc, token: "ETH" },
    { rail: "solana-devnet-airdrop", rpc: env.solanaDevnetRpc, token: "SOL" },
  ];
  for (const p of probes) {
    rails.push({
      rail: p.rail,
      attempted: Boolean(p.rpc),
      collectedEth: 0,
      collectedSol: 0,
      txHashes: [],
      verdict: p.rpc ? "PROBE_ONLY" : "SKIPPED",
      detail: p.rpc
        ? `${p.token} faucet RPC configured — human faucet claim required; no auto-mint without tx proof.`
        : `No RPC — set SEPOLIA_RPC / HOLESKY_RPC / SOLANA_DEVNET_RPC`,
    });
  }
  return rails;
}

export function aggregateTotals(
  networks: NetworkRewardRow[],
  collection: CollectionRailResult[],
): MineCollectReport["totals"] {
  const txHashes = [
    ...networks.filter((n) => n.txHash).map((n) => n.txHash!),
    ...collection.flatMap((c) => c.txHashes),
  ];
  const realEthCollected = collection.reduce((s, c) => s + c.collectedEth, 0);
  const realSolCollected = collection.reduce((s, c) => s + c.collectedSol, 0);
  const excalMined = networks
    .filter((n) => n.networkId === "tetra-pow-excal")
    .reduce((s, n) => s + n.minedAmount, 0);
  const stxOreMined = networks
    .filter((n) => n.networkId === "stacks-stx-ore")
    .reduce((s, n) => s + n.minedAmount, 0);
  const btcMined = networks
    .filter((n) => n.networkId === "bitcoin-mainnet")
    .reduce((s, n) => s + n.minedAmount, 0);
  return { realEthCollected, realSolCollected, excalMined, stxOreMined, btcMined, txHashes };
}

export function resolveMineCollectVerdict(
  totals: MineCollectReport["totals"],
  networks: NetworkRewardRow[],
): MineCollectReport["verdict"] {
  if (totals.txHashes.length > 0) {
    return "COLLECTED";
  }
  const mined = networks.some((n) => n.verdict === "MINED_LEDGER" && n.minedAmount > 0);
  if (mined) return "MINED_ONLY";
  if (networks.every((n) => n.verdict === "NO_FIND" || n.verdict === "SKIPPED")) return "NO_FIND";
  return "FAIL_CLOSED";
}

export function buildMineCollectReport(p: {
  mode: "dry-run" | "live";
  networks: NetworkRewardRow[];
  collection: CollectionRailResult[];
  operator: MineCollectReport["operator"];
  vault: MineCollectReport["vault"];
  blockers: string[];
}): MineCollectReport {
  const totals = aggregateTotals(p.networks, p.collection);
  const verdict = resolveMineCollectVerdict(totals, p.networks);
  const found = p.networks.filter((n) => n.minedAmount > 0).length;

  let honestSummary: string;
  if (verdict === "COLLECTED") {
    honestSummary = `Collected ${totals.realEthCollected.toFixed(8)} ETH / ${totals.realSolCollected.toFixed(6)} SOL with ${totals.txHashes.length} on-chain proof(s). Mined ${found} network(s) locally.`;
  } else if (verdict === "MINED_ONLY") {
    honestSummary = `Mined ledger rewards (EXCAL ${totals.excalMined}, STX-ORE ${totals.stxOreMined}) — no spendable L1 tx yet. ${CANONICAL_BOOTY_ETH} ETH proof-ledger excluded.`;
  } else if (verdict === "NO_FIND") {
    honestSummary = "Mining complete — BTC mainnet NO_FIND (expected). No collection txs — operator gas / vault key blockers likely.";
  } else {
    honestSummary = "FAIL_CLOSED — collection rails blocked (operator 0 ETH, vault key absent, or unprofitable vacuum). Ledger mining may still have run.";
  }

  return {
    kind: "mine-collect-rewards",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    mode: p.mode,
    verdict,
    honestSummary,
    phases: {
      mining: { completed: true, networks: p.networks.length, found },
      collection: {
        completed: true,
        railsAttempted: p.collection.filter((c) => c.attempted).length,
        txCount: totals.txHashes.length,
      },
    },
    networks: p.networks,
    collection: p.collection,
    totals,
    operator: p.operator,
    vault: p.vault,
    blockers: p.blockers,
    metamaskUiNote: METAMASK_UI_NOTE,
    artifact: MINE_COLLECT_REWARDS_PATH,
    honesty: {
      rewardOnlyWithTxProof: true,
      proofLedger137ExcludedFromCollected: true,
      note: MINE_COLLECT_HONESTY,
    },
  };
}

/** Run collection rails — vacuum, zkSync withdraw probe, SKYNT consolidate, faucets. */
export async function runCollectionPhase(p: {
  env: MineCollectEnv;
  operatorL1Wei: bigint;
  vaultL1Wei: bigint;
  vaultZkWei: bigint;
  skyntL1Wei: bigint;
  signerPresent: boolean;
  signerIsVault: boolean;
  signerIsActiveVault: boolean;
  activeVaultAddress: string;
}): Promise<{ collection: CollectionRailResult[]; blockers: string[] }> {
  const live = p.env.live ?? false;
  const blockers: string[] = [];
  const collection: CollectionRailResult[] = [];
  const root = p.env.root ?? process.cwd();

  // Vacuum one-shot
  let vacuumBroadcasts: Array<{ txHash: string; chain: string }> = [];
  const operatorFunded = p.operatorL1Wei > 0n;
  if (!p.signerPresent) {
    blockers.push("No operator key — set TREASURE_BRIDGE_PRIVATE_KEY or Solana id.json (loadProjectEnv).");
  } else if (!operatorFunded && live) {
    blockers.push(`Operator has 0 ETH on L1 — fund for seed gas before live vacuum.`);
  }

  if (p.env.runVacuumOnce) {
    const v = p.env.runVacuumOnce();
    vacuumBroadcasts = v.broadcasts;
    blockers.push(...v.blockers);
  } else if (p.env.writeArtifacts !== false) {
    try {
      const { execSync } = await import("node:child_process");
      const vacuumEnv = {
        ...process.env,
        VACUUM_SKIP_TESTS: "1",
        VACUUM_ONCE: "1",
        ...(live && operatorFunded && p.signerPresent ? { VACUUM_LIVE: "1", SWEEP: "1" } : {}),
      };
      execSync("bash ./scripts/vacuum-dust-fees.sh --once", {
        cwd: root,
        stdio: "pipe",
        env: vacuumEnv,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (live) blockers.push(`Vacuum once failed: ${msg.slice(0, 120)}`);
    }
    const vacuumStatus = loadJson<{ broadcasts?: Array<{ txHash: string; chain: string }> }>(
      join(root, "public/treasure/dust-vacuum-status.json"),
    );
    vacuumBroadcasts = vacuumStatus?.broadcasts ?? [];
  }

  const vacuumEth = vacuumBroadcasts.filter((b) => b.chain === "ethereum" || b.chain === "zksync").length;
  collection.push({
    rail: "vacuum-dust-once",
    attempted: true,
    collectedEth: vacuumEth > 0 ? 0 : 0, // amount unknown without parsing receipts — tx proof only
    collectedSol: vacuumBroadcasts.filter((b) => b.chain === "solana").length > 0 ? 0 : 0,
    txHashes: vacuumBroadcasts.map((b) => b.txHash),
    verdict:
      vacuumBroadcasts.length > 0
        ? "COLLECTED"
        : live && operatorFunded
          ? "FAIL_CLOSED"
          : "PROBE_ONLY",
    detail:
      vacuumBroadcasts.length > 0
        ? `${vacuumBroadcasts.length} broadcast(s) — verify amounts on-chain.`
        : live
          ? "Live vacuum ran — no profitable sweep or blocked by gates."
          : "Dry-run vacuum status scan — set MINE_COLLECT_LIVE=1 + fund operator for live sweep.",
  });

  // zkSync vault withdraw (legacy vault — requires original key)
  const vaultKey = p.signerPresent && p.signerIsVault;
  const zkWithdrawAttempted = live && vaultKey && p.vaultZkWei > 0n;
  collection.push({
    rail: "zksync-vault-withdraw",
    attempted: Boolean(p.env.zksyncRpc) && p.signerPresent,
    collectedEth: 0,
    collectedSol: 0,
    txHashes: vacuumBroadcasts.filter((b) => b.chain === "zksync").map((b) => b.txHash),
    verdict: zkWithdrawAttempted
      ? vacuumBroadcasts.some((b) => b.chain === "zksync")
        ? "COLLECTED"
        : "FAIL_CLOSED"
      : p.vaultZkWei > 0n && !vaultKey
        ? "FAIL_CLOSED"
        : "SKIPPED",
    detail: !p.signerPresent
      ? "TREASURE_BRIDGE_PRIVATE_KEY absent — cannot withdraw zkSync vault."
      : !p.signerIsVault
        ? `Signer is not legacy vault ${LEGACY_TREASURE_VAULT} — zkSync withdraw requires original vault key. Active vault: ${p.activeVaultAddress}.`
        : p.vaultZkWei === 0n
          ? "Legacy vault zkSync balance 0 — nothing to withdraw."
          : `Legacy vault zk ${formatEther(p.vaultZkWei)} ETH — withdraw via vacuum withdraw_l2 when live.`,
  });
  if (p.vaultZkWei > 0n && !vaultKey) {
    blockers.push(
      `Legacy vault zkSync balance exists (${formatEther(p.vaultZkWei)} ETH) but key is not legacy vault owner — unreachable without original key.`,
    );
  }

  collection.push({
    rail: "active-vault-recipient",
    attempted: Boolean(p.activeVaultAddress),
    collectedEth: 0,
    collectedSol: 0,
    txHashes: [],
    verdict: p.signerIsActiveVault && p.operatorL1Wei > 0n ? "PROBE_ONLY" : "SKIPPED",
    detail: `Collection rails target active vault ${p.activeVaultAddress}. Fund this address with L1 ETH for gas.`,
  });

  // SKYNT micro-dust consolidate
  const skyntDust = p.skyntL1Wei > 0n;
  collection.push({
    rail: "skynt-l1-consolidate",
    attempted: skyntDust,
    collectedEth: 0,
    collectedSol: 0,
    txHashes: [],
    verdict: skyntDust ? (live && operatorFunded ? "FAIL_CLOSED" : "PROBE_ONLY") : "SKIPPED",
    detail: skyntDust
      ? `SKYNT portfolio ${formatEther(p.skyntL1Wei)} ETH L1 — consolidate only when value > sweep fee and signer owns source.`
      : "SKYNT portfolio L1 balance 0.",
  });

  collection.push(...buildFaucetProbes(p.env));

  return { collection, blockers };
}

/** Full mine → collect orchestrator. */
export async function runMineCollectOrchestrator(env: MineCollectEnv = {}): Promise<MineCollectReport> {
  const root = env.root ?? process.cwd();
  const live = env.live ?? isLiveFlag(process.env, "MINE_COLLECT_LIVE");
  const mode = live ? "live" : "dry-run";
  const ethRpc = env.ethereumRpc ?? process.env.ETHEREUM_RPC ?? ETHEREUM_RPC_DEFAULT;
  const zkRpc = env.zksyncRpc ?? process.env.ZKSYNC_RPC ?? ZKSYNC_RPC_DEFAULT;

  const zksync = {
    ...mainnet,
    id: 324,
    name: "zkSync Era",
    rpcUrls: { default: { http: [zkRpc] } },
  };

  const ethClient = createPublicClient({ chain: mainnet, transport: http(ethRpc) });
  const zkClient = createPublicClient({ chain: zksync, transport: http(zkRpc) });

  let operatorAddress: `0x${string}` | null = null;
  let keySource: string | null = null;
  let signerPresent = false;
  let signerIsVault = false;
  let signerIsActiveVault = false;
  let activeVaultAddress = resolveActiveVaultAddress(process.env);
  try {
    const key = resolveBridgeKey();
    if (key) {
      operatorAddress = key.address;
      keySource = key.source;
      signerPresent = true;
      signerIsVault = key.matchesTreasureVault;
      signerIsActiveVault = key.matchesActiveVault;
      activeVaultAddress = key.activeVaultAddress;
    }
  } catch {
    /* no key */
  }

  const opAddr = operatorAddress ?? "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6";
  const [operatorL1, legacyVaultL1, legacyVaultZk, activeVaultL1, skyntL1] = await Promise.all([
    ethClient.getBalance({ address: opAddr }),
    ethClient.getBalance({ address: LEGACY_TREASURE_VAULT }),
    zkClient.getBalance({ address: LEGACY_TREASURE_VAULT }),
    ethClient.getBalance({ address: activeVaultAddress }),
    ethClient.getBalance({ address: SKYNT_SOURCE_WALLET }),
  ]);

  const blockers: string[] = [];
  const networks: NetworkRewardRow[] = [];

  // --- Mining phase ---
  const tetraBits = env.tetraBits ?? Number(process.env.TETRA_BITS || TETRA_DIFFICULTY_BITS);
  const tetraExtra = env.tetraExtraBlocks ?? Number(process.env.TETRA_EXTRA_BLOCKS || 1);
  const tetraView = mineTetraLocal(tetraBits, tetraExtra);
  if (env.writeArtifacts !== false) {
    writeFileSync(
      join(root, "public", TETRA_POW_PATH.replace(/^\//, "")),
      `${JSON.stringify(tetraView, null, 2)}\n`,
    );
  }
  networks.push(rowFromTetra(tetraView.supply, tetraView.tip.hash));

  const stxReport = await runStxOreMine({
    bits: env.stxOreBits ?? Number(process.env.STX_ORE_BITS || 14),
    maxHashes: env.stxOreMaxHashes ?? Number(process.env.STX_ORE_MAX_HASHES || 400_000),
    tetraTipHash: tetraView.tip.hash,
    stacksRpc: process.env.STACKS_RPC ?? process.env.HIRO_API,
    stacksNetwork: process.env.STACKS_NETWORK === "testnet" ? "testnet" : "mainnet",
    live,
  });
  if (env.writeArtifacts !== false) {
    writeFileSync(
      join(root, "public", STX_ORE_SHARES_PATH.replace(/^\//, "")),
      `${JSON.stringify(stxReport, null, 2)}\n`,
    );
  }
  networks.push(rowFromStxOre(stxReport));

  const mineEnv = {
    sepoliaRpc: env.sepoliaRpc ?? process.env.SEPOLIA_RPC,
    holeskyRpc: env.holeskyRpc ?? process.env.HOLESKY_RPC,
    zksyncRpc: zkRpc,
    baseRpc: process.env.BASE_RPC,
    arbitrumRpc: process.env.ARBITRUM_RPC,
    solanaDevnetRpc: env.solanaDevnetRpc ?? process.env.SOLANA_DEVNET_RPC,
    btcMaxHashes: env.btcMaxHashes ?? Number(process.env.BTC_MAX_HASHES || 5_000),
    stxOreBits: env.stxOreBits,
    stacksRpc: process.env.STACKS_RPC,
  };

  const crossReport: CrossChainMineReport = await runCrossChainMine({
    networkIds: detectAvailableNetworks(mineEnv),
    maxWorkers: env.crosschainMaxWorkers ?? Number(process.env.CROSSCHAIN_MAX_WORKERS || 6),
    env: mineEnv,
    live,
  });
  if (env.writeArtifacts !== false) {
    writeFileSync(
      join(root, "public", CROSS_CHAIN_MINE_PATH.replace(/^\//, "")),
      `${JSON.stringify(crossReport, null, 2)}\n`,
    );
  }
  for (const r of crossReport.results) {
    if (r.networkId === "tetra-pow-excal" || r.networkId === "stacks-stx-ore" || r.networkId === "bitcoin-mainnet") {
      continue;
    }
    networks.push(networkRowFromMine(r));
  }

  const btcHunt = await runAlchemicalHunt({
    maxHashes: mineEnv.btcMaxHashes ?? 5_000,
    liveSubmit: live && Boolean(process.env.BITCOIN_RPC),
    rpcUrl: process.env.BITCOIN_RPC || undefined,
  });
  networks.push(rowFromBtc(btcHunt));

  // --- Collection phase ---
  const { collection, blockers: collectBlockers } = await runCollectionPhase({
    env: { ...env, live, root, zksyncRpc: zkRpc },
    operatorL1Wei: operatorL1,
    vaultL1Wei: legacyVaultL1,
    vaultZkWei: legacyVaultZk,
    skyntL1Wei: skyntL1,
    signerPresent,
    signerIsVault,
    signerIsActiveVault,
    activeVaultAddress,
  });
  blockers.push(...collectBlockers);

  if (operatorL1 === 0n) {
    blockers.push(`Operator ${opAddr} has 0 ETH on L1 — fund for gas (do not invent ${CANONICAL_BOOTY_ETH} ETH).`);
  }
  if (!signerPresent) {
    blockers.push("Vault/bridge private key absent — live collection FAIL_CLOSED.");
  }
  if (legacyVaultL1 < 1_000_000_000_000_000n) {
    blockers.push(
      `Legacy vault L1 ${formatEther(legacyVaultL1)} ETH — canonical ${CANONICAL_BOOTY_ETH} ETH remains proof-ledger only.`,
    );
  }
  if (activeVaultL1 === 0n && live) {
    blockers.push(`Active vault ${activeVaultAddress} has 0 ETH — fund this vault for gas before live collection.`);
  }

  const report = buildMineCollectReport({
    mode,
    networks,
    collection,
    operator: {
      address: operatorAddress,
      l1Eth: weiToEth(operatorL1),
      keySource,
      fundedForGas: operatorL1 > 0n,
    },
    vault: {
      address: activeVaultAddress,
      activeAddress: activeVaultAddress,
      legacyAddress: LEGACY_TREASURE_VAULT,
      l1Eth: weiToEth(legacyVaultL1),
      activeL1Eth: weiToEth(activeVaultL1),
      zkEth: weiToEth(legacyVaultZk),
      canonicalBootyEth: CANONICAL_BOOTY_ETH,
      spendableCanonical: false,
    },
    blockers: [...new Set(blockers)],
  });

  if (env.writeArtifacts !== false) {
    writeFileSync(
      join(root, "public", MINE_COLLECT_REWARDS_PATH.replace(/^\//, "")),
      `${JSON.stringify(report, null, 2)}\n`,
    );
  }

  return report;
}

export function mineCollectTraceLines(report: MineCollectReport): string[] {
  return [
    "╔══════════════════════════════════════════════════════════════╗",
    "║  MINE & COLLECT — unified orchestrator                         ║",
    "╚══════════════════════════════════════════════════════════════╝",
    report.honestSummary,
    "",
    `Mode: ${report.mode} · verdict: ${report.verdict}`,
    `Mined: ${report.phases.mining.found}/${report.phases.mining.networks} networks · collection txs: ${report.totals.txHashes.length}`,
    "",
    "Networks:",
    ...report.networks.map(
      (n) =>
        `  [${n.verdict}] ${n.name} · mined ${n.minedLabel} · collected ${n.collectedLabel}${n.txHash ? ` · tx ${n.txHash}` : ""}`,
    ),
    "",
    "Collection:",
    ...report.collection.map(
      (c) => `  [${c.verdict}] ${c.rail} · txs ${c.txHashes.length} · ${c.detail.slice(0, 80)}`,
    ),
    "",
    `Totals: ${report.totals.realEthCollected} ETH · ${report.totals.realSolCollected} SOL · EXCAL ${report.totals.excalMined} · STX-ORE ${report.totals.stxOreMined}`,
    report.totals.txHashes.length ? `Tx hashes: ${report.totals.txHashes.join(", ")}` : "Tx hashes: (none — FAIL_CLOSED or dry-run)",
    "",
    report.blockers.length ? `Blockers:\n${report.blockers.map((b) => `  · ${b}`).join("\n")}` : "",
    report.honesty.note,
  ].filter(Boolean);
}

export function isMineCollectLive(
  env: NodeJS.Dict<string> | Record<string, string | undefined> = process.env,
): boolean {
  return isLiveFlag(env, "MINE_COLLECT_LIVE") || isLiveBroadcastEnabled(env);
}
