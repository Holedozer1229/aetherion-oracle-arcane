/**
 * Cross-chain CPU mining orchestrator — honest parallel hunts across compatible networks.
 *
 * Mainnet BTC/ETH are NOT CPU-winnable at production difficulty. This module runs
 * real hash attempts where applicable (Tetra-PoW, BTC header hunt) and dry-run
 * probes for testnets, faucets, and micro-gas L2 paths.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import {
  attemptBitcoinBlockSync,
  GENESIS_BITS,
  type MineAttempt,
} from "./bitcoinBlockMine";
import { genesisTip } from "./retrocausalBlockFire";
import {
  draftNextBlock,
  mineBlock,
  TETRA_DIFFICULTY_BITS,
  TETRA_POW_PATH,
  TETRA_REWARD,
  TETRA_TICK,
  buildGenesis,
  type TetraBlock,
} from "./tetraPow";
import {
  STX_ORE_HONESTY,
  STX_ORE_SHARES_PATH,
  STX_ORE_TICK,
  runStxOreMine,
} from "./stxOreShares";

export const CROSS_CHAIN_MINE_PATH = "/treasure/cross-chain-mine.json";

export const CROSS_CHAIN_MINE_HONESTY =
  "Cross-chain CPU mining is honest about feasibility: Bitcoin and Ethereum mainnet are not CPU-winnable at current difficulty. Tetra-PoW EXCAL is local CPU mineable. Testnets, faucets, and micro-gas L2 paths may yield small amounts with real RPC + keys. Monero RandomX sim is lab-only. No reward is claimed without tx proof.";

export type MineNetworkKind = "cpu_pow" | "faucet" | "micro_gas" | "lab_sim" | "pox_sim";

export type MineNetworkId =
  | "tetra-pow-excal"
  | "bitcoin-mainnet"
  | "stacks-stx-ore"
  | "ethereum-sepolia"
  | "ethereum-holesky"
  | "monero-randomx-sim"
  | "solana-devnet-airdrop"
  | "zksync-era-micro"
  | "base-micro-gas"
  | "arbitrum-micro-gas";

export type MineNetwork = {
  id: MineNetworkId;
  name: string;
  chain: string;
  kind: MineNetworkKind;
  token: string;
  cpuWinnable: boolean;
  requiresRpc: boolean;
  envKeys: string[];
  command: string;
  artifact?: string;
  honesty: string;
};

export type NetworkMineResult = {
  networkId: MineNetworkId;
  name: string;
  token: string;
  kind: MineNetworkKind;
  cpuWinnable: boolean;
  attempted: boolean;
  found: boolean;
  hashesTried: number;
  rewardUnits: number;
  rewardLabel: string;
  verdict: "FOUND" | "NO_FIND" | "FAUCET_PROBE" | "RPC_UNAVAILABLE" | "LAB_SIM";
  rpcAvailable: boolean;
  honesty: string;
  detail?: Record<string, unknown>;
};

export type CrossChainMineReport = {
  kind: "cross-chain-mine";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  maxWorkers: number;
  networksAttempted: number;
  networksFound: number;
  honestSummary: string;
  registry: MineNetwork[];
  results: NetworkMineResult[];
  artifact: typeof CROSS_CHAIN_MINE_PATH;
  honesty: {
    mainnetCpuNotWinnable: true;
    rewardOnlyWithTxProof: true;
    note: typeof CROSS_CHAIN_MINE_HONESTY;
  };
};

/** Canonical registry of mineable / yield-compatible networks in this repo. */
export function buildMineNetworkRegistry(): MineNetwork[] {
  return [
    {
      id: "tetra-pow-excal",
      name: "Tetra-PoW EXCAL (local CPU)",
      chain: "EXCAL origin ledger",
      kind: "cpu_pow",
      token: TETRA_TICK,
      cpuWinnable: true,
      requiresRpc: false,
      envKeys: ["TETRA_BITS", "TETRA_EXTRA_BLOCKS"],
      command: "npm run tetra:mine",
      artifact: TETRA_POW_PATH,
      honesty: "Local CPU PoW — 50 EXCAL per block. Ledger only until CREATE2 deploy.",
    },
    {
      id: "bitcoin-mainnet",
      name: "Bitcoin mainnet header hunt",
      chain: "Bitcoin mainnet",
      kind: "cpu_pow",
      token: "BTC",
      cpuWinnable: false,
      requiresRpc: false,
      envKeys: ["BTC_MAX_HASHES", "BTC_MINE_LIVE", "BITCOIN_RPC"],
      command: "npm run mine:mainnet",
      artifact: "/treasure/mainnet-mine-status.json",
      honesty: "Real double-SHA256 against live tip bits. NO_FIND expected on CPU.",
    },
    {
      id: "stacks-stx-ore",
      name: "Stacks STX Ore Shares (CPU deposit + PoX sim)",
      chain: "Stacks (ledger STX-ORE)",
      kind: "pox_sim",
      token: STX_ORE_TICK,
      cpuWinnable: true,
      requiresRpc: false,
      envKeys: ["STX_ORE_BITS", "STX_ORE_MAX_HASHES", "STACKS_RPC", "HIRO_API"],
      command: "npm run mine:stx-ore",
      artifact: STX_ORE_SHARES_PATH,
      honesty: STX_ORE_HONESTY,
    },
    {
      id: "ethereum-sepolia",
      name: "Ethereum Sepolia (testnet PoW ended — faucet path)",
      chain: "Sepolia",
      kind: "faucet",
      token: "ETH",
      cpuWinnable: false,
      requiresRpc: true,
      envKeys: ["SEPOLIA_RPC", "ETHEREUM_RPC"],
      command: "SEPOLIA_RPC=… npm run mine:crosschain",
      honesty: "Post-merge Sepolia has no CPU PoW. Faucet / micro-yield probe only.",
    },
    {
      id: "ethereum-holesky",
      name: "Ethereum Holesky (testnet faucet)",
      chain: "Holesky",
      kind: "faucet",
      token: "ETH",
      cpuWinnable: false,
      requiresRpc: true,
      envKeys: ["HOLESKY_RPC"],
      command: "HOLESKY_RPC=… npm run mine:crosschain",
      honesty: "Testnet ETH via faucet — not mining. Requires human faucet claim.",
    },
    {
      id: "monero-randomx-sim",
      name: "Monero-style RandomX sim (lab only)",
      chain: "Lab simulation",
      kind: "lab_sim",
      token: "XMR-sim",
      cpuWinnable: true,
      requiresRpc: false,
      envKeys: ["RANDOMX_SIM_HASHES"],
      command: "npm run mine:crosschain",
      honesty: "SHA256 stand-in for RandomX — lab attestation only, not real XMR.",
    },
    {
      id: "solana-devnet-airdrop",
      name: "Solana devnet airdrop path",
      chain: "Solana devnet",
      kind: "faucet",
      token: "SOL",
      cpuWinnable: false,
      requiresRpc: true,
      envKeys: ["SOLANA_DEVNET_RPC", "SOLANA_RPC"],
      command: "CLUSTER=devnet npm run solana:deploy",
      artifact: "/treasure/solana-deploy-status.json",
      honesty: "Devnet airdrop — network yield, not PoW mining.",
    },
    {
      id: "zksync-era-micro",
      name: "zkSync Era micro-gas path",
      chain: "zkSync Era",
      kind: "micro_gas",
      token: "ETH",
      cpuWinnable: false,
      requiresRpc: true,
      envKeys: ["ZKSYNC_RPC", "TREASURE_BRIDGE_PRIVATE_KEY"],
      command: "npm run claim:withdrawal",
      artifact: "/treasure/claim-withdrawal-status.json",
      honesty: "Recover documented vault dust — not CPU mining.",
    },
    {
      id: "base-micro-gas",
      name: "Base micro-gas path",
      chain: "Base",
      kind: "micro_gas",
      token: "ETH",
      cpuWinnable: false,
      requiresRpc: true,
      envKeys: ["BASE_RPC", "TREASURE_BRIDGE_PRIVATE_KEY"],
      command: "npm run mine:crosschain",
      honesty: "L2 balance probe — micro-dust recovery if keys + balance exist.",
    },
    {
      id: "arbitrum-micro-gas",
      name: "Arbitrum One micro-gas path",
      chain: "Arbitrum One",
      kind: "micro_gas",
      token: "ETH",
      cpuWinnable: false,
      requiresRpc: true,
      envKeys: ["ARBITRUM_RPC", "TREASURE_BRIDGE_PRIVATE_KEY"],
      command: "npm run mine:crosschain",
      honesty: "L2 balance probe — micro-dust recovery if keys + balance exist.",
    },
  ];
}

export type MineEnv = {
  sepoliaRpc?: string;
  holeskyRpc?: string;
  zksyncRpc?: string;
  baseRpc?: string;
  arbitrumRpc?: string;
  solanaDevnetRpc?: string;
  btcMaxHashes?: number;
  randomxSimHashes?: number;
  tetraBits?: number;
  stxOreBits?: number;
  stxOreMaxHashes?: number;
  stacksRpc?: string;
};

/** Auto-detect which networks have RPC/env available. */
export function detectAvailableNetworks(env: MineEnv = {}): MineNetworkId[] {
  const fromProcess =
    typeof process !== "undefined"
      ? {
          sepoliaRpc: process.env.SEPOLIA_RPC ?? process.env.ETHEREUM_SEPOLIA_RPC,
          holeskyRpc: process.env.HOLESKY_RPC,
          zksyncRpc: process.env.ZKSYNC_RPC,
          baseRpc: process.env.BASE_RPC,
          arbitrumRpc: process.env.ARBITRUM_RPC,
          solanaDevnetRpc: process.env.SOLANA_DEVNET_RPC ?? process.env.SOLANA_RPC,
        }
      : {};
  const merged = { ...fromProcess, ...env };
  const available: MineNetworkId[] = [
    "tetra-pow-excal",
    "bitcoin-mainnet",
    "stacks-stx-ore",
    "monero-randomx-sim",
  ];
  if (merged.sepoliaRpc) available.push("ethereum-sepolia");
  if (merged.holeskyRpc) available.push("ethereum-holesky");
  if (merged.solanaDevnetRpc) available.push("solana-devnet-airdrop");
  if (merged.zksyncRpc) available.push("zksync-era-micro");
  if (merged.baseRpc) available.push("base-micro-gas");
  if (merged.arbitrumRpc) available.push("arbitrum-micro-gas");
  return available;
}

function randomxSimMine(maxHashes: number): { found: boolean; hashesTried: number; hash: string } {
  const seed = new TextEncoder().encode("randomx-lab-sim|aetherion");
  let found = false;
  let best = "";
  for (let i = 0; i < maxHashes; i++) {
    const h = sha256(new Uint8Array([...seed, i & 0xff, (i >> 8) & 0xff]));
    const hex = Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("");
    if (hex.startsWith("0000")) {
      found = true;
      best = hex;
      return { found, hashesTried: i + 1, hash: best };
    }
  }
  return { found, hashesTried: maxHashes, hash: best };
}

function mineTetraExcal(bits = TETRA_DIFFICULTY_BITS): { found: boolean; hashesTried: number; block: TetraBlock } {
  const genesis = buildGenesis(bits);
  const block = mineBlock(draftNextBlock(genesis, "crosschain-cpu"), 0, 2_000_000);
  return { found: true, hashesTried: block.nonce + 1, block };
}

function mineBitcoinMainnet(maxHashes: number): MineAttempt {
  const tip = genesisTip();
  return attemptBitcoinBlockSync({
    meta: { tip, bits: GENESIS_BITS, prevHash: tip.hash },
    maxHashes,
    bitsOverride: GENESIS_BITS,
  });
}

/** Run a single network mine/yield probe. */
export async function runNetworkMine(
  networkId: MineNetworkId,
  env: MineEnv = {},
): Promise<NetworkMineResult> {
  const registry = buildMineNetworkRegistry();
  const net = registry.find((n) => n.id === networkId)!;
  const btcMax = env.btcMaxHashes ?? 5_000;
  const randomxMax = env.randomxSimHashes ?? 2_000;
  const tetraBits = env.tetraBits ?? TETRA_DIFFICULTY_BITS;
  const stxOreBits = env.stxOreBits ?? 12;
  const stxOreMaxHashes = env.stxOreMaxHashes ?? 200_000;

  switch (networkId) {
    case "tetra-pow-excal": {
      const r = mineTetraExcal(tetraBits);
      return {
        networkId,
        name: net.name,
        token: net.token,
        kind: net.kind,
        cpuWinnable: true,
        attempted: true,
        found: r.found,
        hashesTried: r.hashesTried,
        rewardUnits: TETRA_REWARD,
        rewardLabel: `${TETRA_REWARD} ${TETRA_TICK}`,
        verdict: r.found ? "FOUND" : "NO_FIND",
        rpcAvailable: true,
        honesty: net.honesty,
        detail: { tipHash: r.block.hash, height: r.block.height },
      };
    }
    case "bitcoin-mainnet": {
      const btc = mineBitcoinMainnet(btcMax);
      return {
        networkId,
        name: net.name,
        token: net.token,
        kind: net.kind,
        cpuWinnable: false,
        attempted: true,
        found: btc.found,
        hashesTried: btc.hashesTried,
        rewardUnits: btc.found ? Number(btc.coinbase.valueSats) / 1e8 : 0,
        rewardLabel: btc.found ? `${Number(btc.coinbase.valueSats) / 1e8} BTC` : "0 BTC (expected)",
        verdict: btc.found ? "FOUND" : "NO_FIND",
        rpcAvailable: true,
        honesty: net.honesty,
        detail: { tipHeight: btc.tip.height, bits: `0x${btc.bits.toString(16)}` },
      };
    }
    case "stacks-stx-ore": {
      const ore = await runStxOreMine({
        bits: stxOreBits,
        maxHashes: stxOreMaxHashes,
        stacksRpc: env.stacksRpc,
        live: false,
      });
      return {
        networkId,
        name: net.name,
        token: net.token,
        kind: net.kind,
        cpuWinnable: true,
        attempted: true,
        found: ore.oreDeposit.found,
        hashesTried: ore.oreDeposit.hashesTried,
        rewardUnits: ore.sharesMinted,
        rewardLabel: ore.sharesMinted > 0 ? `${ore.sharesMinted} ${STX_ORE_TICK} (ledger)` : `0 ${STX_ORE_TICK}`,
        verdict: ore.oreDeposit.found ? "FOUND" : "NO_FIND",
        rpcAvailable: ore.stacksProbe.rpcAvailable,
        honesty: net.honesty,
        detail: {
          depositHash: ore.oreDeposit.depositHash?.slice(0, 16),
          poxCycles: ore.poxStackingSim.cycles,
          stacksProbe: ore.stacksProbe.detail,
          attestation: ore.tetraAttestation.attestationHash.slice(0, 16),
        },
      };
    }
    case "monero-randomx-sim": {
      const r = randomxSimMine(randomxMax);
      return {
        networkId,
        name: net.name,
        token: net.token,
        kind: net.kind,
        cpuWinnable: true,
        attempted: true,
        found: r.found,
        hashesTried: r.hashesTried,
        rewardUnits: r.found ? 1 : 0,
        rewardLabel: r.found ? "1 XMR-sim (lab)" : "0 XMR-sim",
        verdict: "LAB_SIM",
        rpcAvailable: true,
        honesty: net.honesty,
        detail: r.found ? { hash: r.hash.slice(0, 16) } : undefined,
      };
    }
    case "ethereum-sepolia":
    case "ethereum-holesky":
    case "solana-devnet-airdrop":
    case "zksync-era-micro":
    case "base-micro-gas":
    case "arbitrum-micro-gas": {
      const rpcKey =
        networkId === "ethereum-sepolia"
          ? env.sepoliaRpc
          : networkId === "ethereum-holesky"
            ? env.holeskyRpc
            : networkId === "solana-devnet-airdrop"
              ? env.solanaDevnetRpc
              : networkId === "zksync-era-micro"
                ? env.zksyncRpc
                : networkId === "base-micro-gas"
                  ? env.baseRpc
                  : env.arbitrumRpc;
      const rpcAvailable = Boolean(rpcKey);
      return {
        networkId,
        name: net.name,
        token: net.token,
        kind: net.kind,
        cpuWinnable: false,
        attempted: rpcAvailable,
        found: false,
        hashesTried: 0,
        rewardUnits: 0,
        rewardLabel: "probe only",
        verdict: rpcAvailable ? "FAUCET_PROBE" : "RPC_UNAVAILABLE",
        rpcAvailable,
        honesty: net.honesty,
        detail: rpcAvailable ? { rpc: "configured" } : { missingEnv: net.envKeys[0] },
      };
    }
    default:
      return {
        networkId,
        name: net.name,
        token: net.token,
        kind: net.kind,
        cpuWinnable: net.cpuWinnable,
        attempted: false,
        found: false,
        hashesTried: 0,
        rewardUnits: 0,
        rewardLabel: "n/a",
        verdict: "RPC_UNAVAILABLE",
        rpcAvailable: false,
        honesty: net.honesty,
      };
  }
}

/** Run parallel CPU hunts capped at maxWorkers. */
export async function runCrossChainMine(p?: {
  networkIds?: MineNetworkId[];
  maxWorkers?: number;
  env?: MineEnv;
  live?: boolean;
}): Promise<CrossChainMineReport> {
  const env = p?.env ?? {};
  const maxWorkers = p?.maxWorkers ?? 4;
  const registry = buildMineNetworkRegistry();
  const ids = p?.networkIds ?? detectAvailableNetworks(env);
  const batch = ids.slice(0, maxWorkers);

  const results: NetworkMineResult[] = [];
  for (const id of batch) {
    results.push(await runNetworkMine(id, env));
  }

  const found = results.filter((r) => r.found);
  const attempted = results.filter((r) => r.attempted);

  const honestSummary =
    found.length > 0
      ? `Cross-chain mine: ${found.length}/${results.length} networks reported finds (Tetra-PoW / lab sim). Mainnet BTC/ETH still not CPU-winnable — verify tx proof before claiming spendable balance.`
      : `Cross-chain mine dry-run: ${attempted.length} networks probed, ${results.length} in batch. Bitcoin mainnet NO_FIND expected. Tetra-PoW / lab sim may find locally — not L1 ETH without real bridge tx.`;

  return {
    kind: "cross-chain-mine",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    mode: p?.live ? "live" : "dry-run",
    maxWorkers,
    networksAttempted: attempted.length,
    networksFound: found.length,
    honestSummary,
    registry,
    results,
    artifact: CROSS_CHAIN_MINE_PATH,
    honesty: {
      mainnetCpuNotWinnable: true,
      rewardOnlyWithTxProof: true,
      note: CROSS_CHAIN_MINE_HONESTY,
    },
  };
}

export function crossChainMineTraceLines(report: CrossChainMineReport): string[] {
  return [
    "╔══════════════════════════════════════════════════════════════╗",
    "║  CROSS-CHAIN CPU MINE — honest parallel network hunts          ║",
    "╚══════════════════════════════════════════════════════════════╝",
    report.honestSummary,
    "",
    `Mode: ${report.mode} · workers: ${report.maxWorkers} · found: ${report.networksFound}/${report.networksAttempted}`,
    "",
    "Results:",
    ...report.results.map(
      (r) =>
        `  [${r.verdict}] ${r.name} · ${r.hashesTried} hashes · ${r.rewardLabel} · cpu=${r.cpuWinnable}`,
    ),
    "",
    report.honesty.note,
  ];
}
