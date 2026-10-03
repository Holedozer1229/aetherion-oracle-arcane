/**
 * STX Ore Shares — pirate-ledger share units for Stacks-themed ore mining.
 *
 * HONESTY: Real Stacks (STX) uses Proof of Transfer (PoX) stacking anchored to Bitcoin,
 * NOT CPU PoW. This module mints STX-ORE ledger shares via local CPU ore-deposit work
 * and optional PoX-style stacking simulation. No real STX balance without on-chain tx proof.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { hashStr } from "./aetherionV4";
import { TETRA_POW_PATH, meetsDifficulty, tetraHash } from "./tetraPow";

export const STX_ORE_SHARES_PATH = "/treasure/stx-ore-shares.json";
export const STX_ORE_NETWORK_ID = "stacks-stx-ore" as const;
export const STX_ORE_TICK = "STX-ORE";
export const STX_ORE_VERSION = "1.0.0";

export const STX_ORE_HONESTY =
  "STX Ore Shares are ledger-only STX-ORE units — not spendable Stacks (STX) on mainnet. Real STX yield comes from PoX stacking (BTC-anchored), not CPU mining. CPU ore-deposit work mints local shares; PoX sim is attestation-only. No fake STX balance without tx proof.";

/** Base shares minted per successful ore deposit block. */
export const ORE_SHARES_PER_DEPOSIT = 100;
/** Difficulty bits for local CPU ore-deposit PoW. */
export const ORE_DEPOSIT_DIFFICULTY_BITS = 14;
/** Simulated PoX reward cycle length (blocks) — mirrors ~2100 BTC blocks per cycle metaphor. */
export const POX_CYCLE_BLOCKS = 2100;
/** Stacking bonus multiplier per simulated PoX cycle (ledger math only). */
export const POX_STACKING_BONUS_PER_CYCLE = 0.12;

export const STACKS_MAINNET_API = "https://api.hiro.so";
export const STACKS_TESTNET_API = "https://api.testnet.hiro.so";

export type OreDepositResult = {
  found: boolean;
  hashesTried: number;
  nonce: number;
  depositHash: string;
  bits: number;
  miner: string;
};

export type PoxStackingSim = {
  cycles: number;
  btcAnchor: string;
  stackingWeight: number;
  bonusShares: number;
  simulatedYieldMicroStx: number;
  honesty: string;
};

export type StacksStackerProbe = {
  rpcAvailable: boolean;
  network: "mainnet" | "testnet" | "none";
  endpoint: string | null;
  poxCycleId: number | null;
  minAmountUstx: string | null;
  rewardCycleLength: number | null;
  detail: string;
};

export type StxOreSharesReport = {
  kind: "stx-ore-shares";
  version: typeof STX_ORE_VERSION;
  updatedAt: string;
  mode: "dry-run" | "live";
  networkId: typeof STX_ORE_NETWORK_ID;
  token: typeof STX_ORE_TICK;
  oreDeposit: OreDepositResult;
  sharesMinted: number;
  shareUnitMath: {
    baseShares: number;
    depositWeight: number;
    stackingBonusShares: number;
    totalShares: number;
    formula: string;
  };
  poxStackingSim: PoxStackingSim;
  tetraAttestation: {
    bound: boolean;
    prefix: "tetra-stx-ore-v1";
    tetraArtifact: typeof TETRA_POW_PATH;
    tetraTipHash: string | null;
    attestationHash: string;
  };
  stacksProbe: StacksStackerProbe;
  bootyTheme: {
    rail: "pirate-treasure-ore";
    note: string;
  };
  honesty: {
    ledgerOnly: true;
    notSpendableStx: true;
    cpuOreDeposit: true;
    realPoxIsStacking: true;
    rewardOnlyWithTxProof: true;
    note: typeof STX_ORE_HONESTY;
  };
  artifact: typeof STX_ORE_SHARES_PATH;
};

export type StxOreMineEnv = {
  maxHashes?: number;
  bits?: number;
  poxCycles?: number;
  btcAnchor?: string;
  stacksRpc?: string;
  stacksNetwork?: "mainnet" | "testnet";
  tetraTipHash?: string;
  miner?: string;
  live?: boolean;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

/** Share unit math: base ore deposit + PoX stacking bonus (ledger only). */
export function computeOreShareUnits(
  depositWeight: number,
  stackingCycles: number,
  baseShares = ORE_SHARES_PER_DEPOSIT,
): { baseShares: number; depositWeight: number; stackingBonusShares: number; totalShares: number } {
  const weightedBase = Math.floor(baseShares * Math.max(depositWeight, 0.01));
  const stackingBonusShares = Math.floor(weightedBase * POX_STACKING_BONUS_PER_CYCLE * Math.max(stackingCycles, 0));
  return {
    baseShares,
    depositWeight,
    stackingBonusShares,
    totalShares: weightedBase + stackingBonusShares,
  };
}

/** CPU ore-deposit PoW — tetra-lane hash with STX ore channel salt. */
export function mineOreDeposit(p?: {
  maxHashes?: number;
  bits?: number;
  prevHash?: string;
  miner?: string;
}): OreDepositResult {
  const maxHashes = p?.maxHashes ?? 500_000;
  const bits = p?.bits ?? ORE_DEPOSIT_DIFFICULTY_BITS;
  const prevHash = p?.prevHash ?? "stx-ore-genesis";
  const miner = p?.miner ?? "stx-ore-cpu";
  const channel = utf8("stacks-stx-ore|ore-deposit|aetherion-booty");

  for (let nonce = 0; nonce < maxHashes; nonce++) {
    const preimage = utf8(`${prevHash}|${miner}|${nonce}|${Date.now() >> 10}`);
    const mixed = new Uint8Array(channel.length + preimage.length);
    mixed.set(channel);
    mixed.set(preimage, channel.length);
    const hash = toHex(tetraHash(mixed));
    if (meetsDifficulty(hash, bits)) {
      return { found: true, hashesTried: nonce + 1, nonce, depositHash: hash, bits, miner };
    }
  }
  return { found: false, hashesTried: maxHashes, nonce: maxHashes - 1, depositHash: "", bits, miner };
}

/** PoX-style stacking simulation — NOT real STX stacking. */
export function simulatePoxStacking(cycles: number, btcAnchor = "btc-pox-anchor-sim"): PoxStackingSim {
  const weight = Math.min(Math.max(cycles, 0), 12);
  const bonusShares = Math.floor(ORE_SHARES_PER_DEPOSIT * POX_STACKING_BONUS_PER_CYCLE * weight);
  const simulatedYieldMicroStx = weight * 125_000;
  return {
    cycles: weight,
    btcAnchor,
    stackingWeight: 1 + weight * 0.05,
    bonusShares,
    simulatedYieldMicroStx,
    honesty:
      "PoX sim only — real STX stacking requires locked STX + BTC reward address on Stacks. This does not broadcast stack-stx.",
  };
}

/** Bind Tetra-PoW tip hash into STX ore attestation digest. */
export function bindTetraAttestation(tetraTipHash: string | null, depositHash: string): {
  bound: boolean;
  attestationHash: string;
} {
  const payload = `tetra-stx-ore-v1|${tetraTipHash ?? "none"}|${depositHash}|${STX_ORE_TICK}`;
  const attestationHash = toHex(sha256(utf8(payload)));
  return { bound: Boolean(tetraTipHash), attestationHash };
}

/** Probe Stacks Hiro API for PoX cycle info (honest RPC availability). */
export async function probeStacksStackerInfo(p?: {
  stacksRpc?: string;
  network?: "mainnet" | "testnet";
}): Promise<StacksStackerProbe> {
  const network = p?.network ?? "mainnet";
  const endpoint =
    p?.stacksRpc ??
    (network === "testnet" ? STACKS_TESTNET_API : STACKS_MAINNET_API);
  const base = endpoint.replace(/\/$/, "");
  const urls = [`${base}/v2/pox`, `${base}/extended/v1/pox4/latest`];

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(8_000),
        headers: { accept: "application/json", "user-agent": "aetherion-stx-ore/1" },
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        id?: number;
        min_amount_ustx?: string;
        reward_cycle_length?: number;
        current_cycle?: { id?: number; min_threshold_ustx?: number | string };
        reward_phase_block_length?: number;
        contract_id?: string;
      };
      const cycleId = json.current_cycle?.id ?? json.id ?? null;
      const minUstx =
        json.current_cycle?.min_threshold_ustx != null
          ? String(json.current_cycle.min_threshold_ustx)
          : json.min_amount_ustx ?? null;
      const cycleLen = json.reward_phase_block_length ?? json.reward_cycle_length ?? null;
      return {
        rpcAvailable: true,
        network,
        endpoint: base,
        poxCycleId: cycleId,
        minAmountUstx: minUstx,
        rewardCycleLength: cycleLen,
        detail: json.contract_id
          ? `Live ${json.contract_id} · cycle ${cycleId ?? "?"} — PoX stacking context, not CPU mine yield.`
          : "Live PoX cycle info — use for honest stacking context, not CPU mine yield.",
      };
    } catch {
      /* try next url */
    }
  }

  return {
    rpcAvailable: false,
    network,
    endpoint: base,
    poxCycleId: null,
    minAmountUstx: null,
    rewardCycleLength: null,
    detail: "RPC unavailable — ledger shares mint locally only.",
  };
}

/** Deposit weight from hash quality (more leading difficulty → higher weight). */
export function depositWeightFromHash(depositHash: string, bits: number): number {
  if (!depositHash) return 0;
  const quality = Math.min(bits / ORE_DEPOSIT_DIFFICULTY_BITS, 2);
  const entropy = (hashStr(depositHash) % 1000) / 1000;
  return Math.round((1 + quality * 0.25 + entropy * 0.1) * 100) / 100;
}

/** Run full STX ore shares mine — CPU deposit + PoX sim + optional Stacks probe. */
export async function runStxOreMine(env: StxOreMineEnv = {}): Promise<StxOreSharesReport> {
  const bits = env.bits ?? ORE_DEPOSIT_DIFFICULTY_BITS;
  const oreDeposit = mineOreDeposit({
    maxHashes: env.maxHashes ?? 300_000,
    bits,
    miner: env.miner ?? "stx-ore-cpu",
  });

  const depositWeight = oreDeposit.found ? depositWeightFromHash(oreDeposit.depositHash, bits) : 0;
  const poxCycles = env.poxCycles ?? (oreDeposit.found ? 1 : 0);
  const poxStackingSim = simulatePoxStacking(poxCycles, env.btcAnchor ?? "btc-genesis-pox-sim");
  const shareUnitMath = computeOreShareUnits(depositWeight, poxStackingSim.cycles);
  const sharesMinted = oreDeposit.found ? shareUnitMath.totalShares + poxStackingSim.bonusShares : 0;

  const tetraAttestation = bindTetraAttestation(env.tetraTipHash ?? null, oreDeposit.depositHash || "no-deposit");
  const stacksProbe = await probeStacksStackerInfo({
    stacksRpc: env.stacksRpc,
    network: env.stacksNetwork,
  });

  return {
    kind: "stx-ore-shares",
    version: STX_ORE_VERSION,
    updatedAt: new Date().toISOString(),
    mode: env.live ? "live" : "dry-run",
    networkId: STX_ORE_NETWORK_ID,
    token: STX_ORE_TICK,
    oreDeposit,
    sharesMinted,
    shareUnitMath: {
      ...shareUnitMath,
      formula: "total = floor(baseShares × depositWeight) + floor(base × bonus × cycles)",
    },
    poxStackingSim,
    tetraAttestation: {
      bound: tetraAttestation.bound,
      prefix: "tetra-stx-ore-v1",
      tetraArtifact: TETRA_POW_PATH,
      tetraTipHash: env.tetraTipHash ?? null,
      attestationHash: tetraAttestation.attestationHash,
    },
    stacksProbe,
    bootyTheme: {
      rail: "pirate-treasure-ore",
      note: "Ore shares map to pirate booty ledger — Davy Jones locker metaphor, not Hiro wallet balance.",
    },
    honesty: {
      ledgerOnly: true,
      notSpendableStx: true,
      cpuOreDeposit: true,
      realPoxIsStacking: true,
      rewardOnlyWithTxProof: true,
      note: STX_ORE_HONESTY,
    },
    artifact: STX_ORE_SHARES_PATH,
  };
}

export function stxOreSharesTraceLines(report: StxOreSharesReport): string[] {
  const dep = report.oreDeposit;
  return [
    "╔══════════════════════════════════════════════════════════════╗",
    "║  STX ORE SHARES — CPU ore deposit · PoX sim · ledger only      ║",
    "╚══════════════════════════════════════════════════════════════╝",
    report.honesty.note,
    "",
    `Mode: ${report.mode} · shares minted: ${report.sharesMinted} ${report.token}`,
    `Ore deposit: ${dep.found ? "FOUND" : "NO_FIND"} · ${dep.hashesTried} hashes · bits=${dep.bits}`,
    dep.found ? `Deposit hash: ${dep.depositHash.slice(0, 24)}…` : "",
    `PoX sim: ${report.poxStackingSim.cycles} cycles · bonus=${report.poxStackingSim.bonusShares} shares`,
    `Tetra bind: ${report.tetraAttestation.bound ? "yes" : "no"} · ${report.tetraAttestation.attestationHash.slice(0, 18)}…`,
    `Stacks probe: ${report.stacksProbe.rpcAvailable ? "live PoX4" : "unavailable"} — ${report.stacksProbe.detail}`,
    "",
    "NOT real STX — ledger STX-ORE shares only until on-chain proof.",
  ].filter(Boolean);
}
