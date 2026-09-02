/**
 * Auto-mine discovery — probe mineable targets, rate profitability, fail-closed on mainnet.
 *
 * Honesty:
 *   - BTC/ETH mainnet CPU/PoS mining is NOT marked MINE_24_7
 *   - Tetra-PoW local chain IS mineable on any CPU
 *   - Wormhole/Merkaba hash does NOT bypass difficulty
 *   - Rewards are local/testnet unless explicitly configured + keyed
 */

import { sha256 } from "@noble/hashes/sha2.js";
import {
  TETRA_CHAIN,
  TETRA_DIFFICULTY_BITS,
  TETRA_REWARD,
  TETRA_TICK,
  buildGenesis,
  buildTetraView,
  draftNextBlock,
  meetsDifficulty,
  mineBlock,
  tetraHash,
  type TetraBlock,
} from "../tetraPow";
import { tetraGroverTipHash } from "../qai/tetraGrover";
import { MINE_HONESTY } from "../bitcoinBlockMine";
import { CANONICAL_BOOTY_ETH } from "../pirateTreasureFunding";
import { OPERATOR_EVM } from "../dustVacuum";

export const AUTO_MINE_STATUS_PATH = "/treasure/auto-mine-status.json";

export const AUTO_MINE_HONESTY =
  "Auto-mine discovery rates targets honestly. BTC mainnet ~600 EH/s — CPU cannot win blocks. ETH is PoS. 137 ETH is proof-ledger only. Tetra-PoW local chain is the only guaranteed CPU-mineable reward. Wormhole/Merkaba candidates still meet tetra difficulty — no bypass.";

export type MineVerdict = "MINE_24_7" | "MINE_LOCAL" | "ORE_ACCUMULATE" | "FAIL_CLOSED" | "PROBE_ONLY";

export type MineTarget = {
  id: string;
  label: string;
  chain: string;
  algorithm: string;
  mineable: boolean;
  verdict: MineVerdict;
  difficultyAchievable: boolean;
  walletRequired: boolean;
  walletPresent: boolean;
  expectedRewardPerDay: string;
  expectedRewardUsd: number;
  electricityCostUsdPerDay: number;
  netUsdPerDay: number;
  gasOrKeyNeeded?: string;
  honestyNote: string;
  configEnv?: string[];
};

export type WormholeBlockCandidate = {
  seed: string;
  tipHash: string;
  groverTipHash: string;
  candidateHash: string;
  meetsTetraDifficulty: boolean;
  bits: number;
  note: string;
};

export type AutoMineDiscovery = {
  kind: "auto-mine-discovery";
  version: "1.0.0";
  updatedAt: string;
  honesty: typeof AUTO_MINE_HONESTY;
  proofLedger: { eth: number; spendable: false; note: string };
  targets: MineTarget[];
  bestTarget: MineTarget | null;
  wormholeCandidate: WormholeBlockCandidate;
  dustFuel: {
    spendableKeyedEth: number;
    canPayClaimGas: boolean;
    note: string;
  };
  stxOre: {
    configured: boolean;
    sharesAccumulated: number;
    note: string;
  };
};

/** Cloud VM rough electricity: ~$0.05/kWh, 100W CPU draw */
const CPU_KWH_PER_DAY = (100 / 1000) * 24;
const ELECTRICITY_USD_PER_KWH = 0.05;
const CPU_COST_USD_PER_DAY = CPU_KWH_PER_DAY * ELECTRICITY_USD_PER_KWH;

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Wormhole hash as Tetra block candidate — still must meet difficulty (no bypass). */
export function wormholeBlockCandidate(seed: string, bits = TETRA_DIFFICULTY_BITS): WormholeBlockCandidate {
  const tipHash = tetraGroverTipHash(seed);
  const groverTipHash = tetraGroverTipHash(`wormhole|${seed}`);
  const preimage = utf8(`wormhole-merkaba|${TETRA_CHAIN}|${seed}|${tipHash}|${groverTipHash}`);
  const mixed = tetraHash(sha256(preimage));
  const candidateHash = toHex(mixed);
  return {
    seed,
    tipHash,
    groverTipHash,
    candidateHash,
    meetsTetraDifficulty: meetsDifficulty(candidateHash, bits),
    bits,
    note: "Wormhole/Merkaba mix is a candidate generator only — difficulty gate unchanged",
  };
}

/** Estimate Tetra-PoW blocks per day at ~12 bits on modern CPU (rough). */
function estimateTetraBlocksPerDay(): number {
  /* 12-bit ≈ 4096 tries avg; ~100k hashes/sec conservative → ~21M/day / 4096 ≈ 5000 blocks */
  return 500;
}

export function buildMineTargets(deps: {
  walletPresent?: boolean;
  walletAddress?: string | null;
  spendableKeyedEth?: number;
  stxOreShares?: number;
  stxConfigured?: boolean;
}): MineTarget[] {
  const walletPresent = deps.walletPresent ?? false;
  const spendableEth = deps.spendableKeyedEth ?? 0;

  const targets: MineTarget[] = [
    {
      id: "tetra-pow-local",
      label: "Tetra-PoW EXCAL origin ledger (local CPU)",
      chain: TETRA_CHAIN,
      algorithm: "tetra-sha256-x4",
      mineable: true,
      verdict: walletPresent ? "MINE_24_7" : "MINE_LOCAL",
      difficultyAchievable: true,
      walletRequired: false,
      walletPresent: true,
      expectedRewardPerDay: `${estimateTetraBlocksPerDay() * TETRA_REWARD} ${TETRA_TICK}`,
      expectedRewardUsd: 0,
      electricityCostUsdPerDay: CPU_COST_USD_PER_DAY,
      netUsdPerDay: -CPU_COST_USD_PER_DAY,
      honestyNote: "Local ledger EXCAL — not L1 ERC-20 until CREATE2 live. Real CPU work, real local blocks.",
      configEnv: ["TETRA_BITS", "TETRA_EXTRA_BLOCKS"],
    },
    {
      id: "tetra-wormhole-candidate",
      label: "Tetra-PoW + wormhole/Merkaba candidate lane",
      chain: TETRA_CHAIN,
      algorithm: "wormhole-tetra-mix",
      mineable: true,
      verdict: "MINE_LOCAL",
      difficultyAchievable: true,
      walletRequired: false,
      walletPresent: true,
      expectedRewardPerDay: `${TETRA_REWARD} ${TETRA_TICK}/block if nonce found`,
      expectedRewardUsd: 0,
      electricityCostUsdPerDay: CPU_COST_USD_PER_DAY,
      netUsdPerDay: -CPU_COST_USD_PER_DAY,
      honestyNote: "Candidate generator — Merkaba/wormhole hash does NOT bypass difficulty",
    },
    {
      id: "bitcoin-mainnet",
      label: "Bitcoin mainnet double-SHA256",
      chain: "bitcoin-mainnet",
      algorithm: "sha256d",
      mineable: false,
      verdict: "FAIL_CLOSED",
      difficultyAchievable: false,
      walletRequired: true,
      walletPresent,
      expectedRewardPerDay: "0 BTC (expected)",
      expectedRewardUsd: 0,
      electricityCostUsdPerDay: CPU_COST_USD_PER_DAY * 10,
      netUsdPerDay: -(CPU_COST_USD_PER_DAY * 10),
      gasOrKeyNeeded: "BITCOIN_RPC + BTC_MINE_LIVE=1 (still ~0 CPU odds)",
      honestyNote: MINE_HONESTY,
      configEnv: ["BTC_MINE_LIVE", "BITCOIN_RPC", "BTC_MAX_HASHES"],
    },
    {
      id: "ethereum-mainnet-pos",
      label: "Ethereum mainnet (PoS — not hash mineable)",
      chain: "ethereum-mainnet",
      algorithm: "pos",
      mineable: false,
      verdict: "FAIL_CLOSED",
      difficultyAchievable: false,
      walletRequired: true,
      walletPresent,
      expectedRewardPerDay: "0 ETH",
      expectedRewardUsd: 0,
      electricityCostUsdPerDay: 0,
      netUsdPerDay: 0,
      honestyNote: "ETH mainnet is proof-of-stake since The Merge — no CPU mining",
    },
    {
      id: "monero-testnet",
      label: "Monero stagenet/testnet RandomX (documented low diff IF public)",
      chain: "monero-testnet",
      algorithm: "randomx",
      mineable: false,
      verdict: "PROBE_ONLY",
      difficultyAchievable: false,
      walletRequired: true,
      walletPresent,
      expectedRewardPerDay: "unknown — needs monerod + testnet sync",
      expectedRewardUsd: 0,
      electricityCostUsdPerDay: CPU_COST_USD_PER_DAY * 2,
      netUsdPerDay: -CPU_COST_USD_PER_DAY * 2,
      gasOrKeyNeeded: "MONERO_TESTNET_RPC + XMR wallet",
      honestyNote: "Not wired in repo — probe only. Mainnet Monero needs ASIC/GPU farm.",
      configEnv: ["MONERO_TESTNET_RPC"],
    },
    {
      id: "stx-ore-shares",
      label: "STX/Stacks ore share accumulation",
      chain: "stacks",
      algorithm: "ore-share",
      mineable: deps.stxConfigured ?? false,
      verdict: deps.stxConfigured ? "ORE_ACCUMULATE" : "PROBE_ONLY",
      difficultyAchievable: deps.stxConfigured ?? false,
      walletRequired: true,
      walletPresent,
      expectedRewardPerDay: deps.stxOreShares ? `${deps.stxOreShares} shares/day (configured)` : "0",
      expectedRewardUsd: 0,
      electricityCostUsdPerDay: 0,
      netUsdPerDay: 0,
      gasOrKeyNeeded: "STX_ORE_API + STACKS_WALLET",
      honestyNote: "Ore shares are off-chain accumulation — not BTC mining",
      configEnv: ["STX_ORE_API", "STACKS_WALLET"],
    },
    {
      id: "crosschain-lattice",
      label: "Cross-chain lattice mine (Solana fair_lattice devnet)",
      chain: "solana-devnet",
      algorithm: "lattice-attestation",
      mineable: false,
      verdict: "PROBE_ONLY",
      difficultyAchievable: false,
      walletRequired: true,
      walletPresent,
      expectedRewardPerDay: "devnet SOL drips only",
      expectedRewardUsd: 0,
      electricityCostUsdPerDay: 0,
      netUsdPerDay: 0,
      honestyNote: "npm run solana:deploy on devnet — testnet rewards only",
      configEnv: ["CLUSTER=devnet"],
    },
  ];

  /* Dust-as-fuel for claim txs */
  if (spendableEth > 0.0001) {
    targets.push({
      id: "dust-fuel-airdrop-claims",
      label: "Dust-as-fuel → airdrop claim gas",
      chain: "ethereum-mainnet",
      algorithm: "gas-recycling",
      mineable: true,
      verdict: walletPresent ? "MINE_24_7" : "FAIL_CLOSED",
      difficultyAchievable: true,
      walletRequired: true,
      walletPresent,
      expectedRewardPerDay: "claim-dependent (not mining)",
      expectedRewardUsd: 0,
      electricityCostUsdPerDay: 0,
      netUsdPerDay: 0,
      honestyNote: `Use ${spendableEth.toFixed(6)} keyed ETH dust for claim tx gas — flywheel with dust vacuum`,
    });
  }

  return targets;
}

export function selectBestTarget(targets: MineTarget[]): MineTarget | null {
  const order: Record<MineVerdict, number> = {
    MINE_24_7: 0,
    MINE_LOCAL: 1,
    ORE_ACCUMULATE: 2,
    PROBE_ONLY: 3,
    FAIL_CLOSED: 4,
  };
  const viable = targets.filter((t) => t.verdict !== "FAIL_CLOSED" && t.mineable);
  if (viable.length === 0) return targets.find((t) => t.id === "tetra-pow-local") ?? null;
  return [...viable].sort((a, b) => order[a.verdict] - order[b.verdict])[0] ?? null;
}

/** Execute one Tetra-PoW mining iteration — returns mined block or null. */
export function mineTetraIteration(
  chain: TetraBlock[] | null,
  miner = "auto-mine-daemon",
  maxTries = 500_000,
): { block: TetraBlock; chain: TetraBlock[]; view: ReturnType<typeof buildTetraView> } {
  const base = chain ?? [buildGenesis(TETRA_DIFFICULTY_BITS)];
  const prev = base[base.length - 1];
  const draft = draftNextBlock(prev, miner);
  const block = mineBlock(draft, 0, maxTries);
  const newChain = [...base, block];
  return { block, chain: newChain, view: buildTetraView(newChain) };
}

/** Try wormhole candidate as starting nonce hint — still mines normally. */
export function mineTetraWithWormholeSeed(
  seed: string,
  chain: TetraBlock[] | null,
  miner = "wormhole-auto-mine",
): ReturnType<typeof mineTetraIteration> {
  const candidate = wormholeBlockCandidate(seed);
  const base = chain ?? [buildGenesis(TETRA_DIFFICULTY_BITS)];
  const prev = base[base.length - 1];
  const draft = draftNextBlock(prev, miner);
  /* Use candidate hash entropy as nonce start — honest search, no shortcut */
  const startNonce = Number.parseInt(candidate.candidateHash.slice(0, 8), 16) >>> 0;
  const block = mineBlock(draft, startNonce, 500_000);
  const newChain = [...base, block];
  return { block, chain: newChain, view: buildTetraView(newChain) };
}

export function runAutoMineDiscovery(deps: {
  walletPresent?: boolean;
  walletAddress?: string | null;
  spendableKeyedEth?: number;
  stxOreShares?: number;
  wormholeSeed?: string;
}): AutoMineDiscovery {
  const stxConfigured = Boolean(process.env.STX_ORE_API && process.env.STACKS_WALLET);
  const targets = buildMineTargets({
    walletPresent: deps.walletPresent,
    walletAddress: deps.walletAddress,
    spendableKeyedEth: deps.spendableKeyedEth,
    stxOreShares: deps.stxOreShares,
    stxConfigured,
  });
  const bestTarget = selectBestTarget(targets);
  const wormholeCandidate = wormholeBlockCandidate(deps.wormholeSeed ?? "auto-mine-discovery");

  return {
    kind: "auto-mine-discovery",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    honesty: AUTO_MINE_HONESTY,
    proofLedger: {
      eth: CANONICAL_BOOTY_ETH,
      spendable: false,
      note: "137.190325 ETH is proof-ledger only — NOT mineable or spendable L1 ETH",
    },
    targets,
    bestTarget,
    wormholeCandidate,
    dustFuel: {
      spendableKeyedEth: deps.spendableKeyedEth ?? 0,
      canPayClaimGas: (deps.spendableKeyedEth ?? 0) > 0.0005,
      note: "Recovered micro-dust can pay gas for airdrop claim txs — merge with dust vacuum flywheel",
    },
    stxOre: {
      configured: stxConfigured,
      sharesAccumulated: deps.stxOreShares ?? 0,
      note: stxConfigured ? "STX ore API configured" : "Set STX_ORE_API + STACKS_WALLET to accumulate ore shares",
    },
  };
}

export type AutoMineIterationResult = {
  discovery: AutoMineDiscovery;
  mined: boolean;
  tetraBlock: TetraBlock | null;
  tetraTipHash: string | null;
  mode: "dry-run" | "live";
  operator: string | null;
};

export function runAutoMineIteration(deps: {
  live?: boolean;
  walletPresent?: boolean;
  walletAddress?: string | null;
  spendableKeyedEth?: number;
  existingChain?: TetraBlock[] | null;
  wormholeSeed?: string;
}): AutoMineIterationResult {
  const discovery = runAutoMineDiscovery(deps);
  const live = deps.live ?? false;
  const best = discovery.bestTarget;

  if (!live || !best || best.verdict === "FAIL_CLOSED") {
    return {
      discovery,
      mined: false,
      tetraBlock: null,
      tetraTipHash: null,
      mode: "dry-run",
      operator: deps.walletAddress ?? OPERATOR_EVM,
    };
  }

  if (best.id === "tetra-pow-local" || best.id === "tetra-wormhole-candidate") {
    const result =
      best.id === "tetra-wormhole-candidate"
        ? mineTetraWithWormholeSeed(deps.wormholeSeed ?? "daemon", deps.existingChain ?? null)
        : mineTetraIteration(deps.existingChain ?? null);
    return {
      discovery,
      mined: true,
      tetraBlock: result.block,
      tetraTipHash: result.block.hash,
      mode: "live",
      operator: deps.walletAddress ?? OPERATOR_EVM,
    };
  }

  return {
    discovery,
    mined: false,
    tetraBlock: null,
    tetraTipHash: null,
    mode: live ? "live" : "dry-run",
    operator: deps.walletAddress ?? OPERATOR_EVM,
  };
}
