/**
 * Quantum Monero Boost — Grover-inspired nonce lane orchestration for RandomX.
 *
 * Applies the Tetra Grover amplitude model to prioritize Merkaba six-fold lanes
 * and binds Tetra-PoW quantumRoot into job seals. Does NOT replace RandomX (rx/0).
 *
 * Honesty: Grover √N speedup applies to lane *ordering* simulation only — real
 * Monero profit = RandomX hashrate × uptime × pool luck. No quantum break of rx/0.
 */

import { readFileSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";
import { sha256 } from "@noble/hashes/sha2.js";
import {
  groverDiffusion,
  groverOracle,
  groverStep,
  initQubitRegister,
  measurementProbabilities,
  optimalGroverIterations,
  groverHonestyRails,
  TETRA_GROVER_SPEC,
} from "../qai/tetraGrover";
import { TETRA_POW_PATH, quantumRoot, buildQuantumNodes } from "../tetraPow";
import type { MerkabaNonceLane } from "./merkabaMoneroMine";

export const QUANTUM_MONERO_BOOST_HONESTY =
  "Grover-inspired lane prioritization + Tetra quantumRoot seal binding. RandomX hashrate unchanged — orchestration may improve share timing variance. Lab Grover √N ≠ Monero mainnet PoW break.";

export type QuantumLanePriority = {
  lane: number;
  label: string;
  amplitude: number;
  weight: number;
  threadHint: number;
  marked: boolean;
  merkabaLaneSeed: string;
  nonceStart: number;
  nonceEnd: number;
};

export type QuantumMoneroBinding = {
  tetraTipHash: string;
  quantumRoot: string;
  groverTipHash: string;
  merkabaSeal: string;
  sealPayload: string;
  groverRounds: number;
  lanePriorities: QuantumLanePriority[];
  honesty: typeof QUANTUM_MONERO_BOOST_HONESTY;
  groverHonestyRails: string[];
};

export type MoneroPoolCandidate = {
  id: string;
  url: string;
  feePct: number;
  tls: boolean;
  note: string;
  score: number;
};

const POOL_CATALOG: Omit<MoneroPoolCandidate, "score">[] = [
  {
    id: "moneroocean",
    url: "gulf.moneroocean.stream:443",
    feePct: 0,
    tls: true,
    note: "Auto-profit algo switch; 0% XMR fee",
  },
  {
    id: "supportxmr",
    url: "pool.supportxmr.com:443",
    feePct: 0.6,
    tls: true,
    note: "Stable PPLNS, low orphan rate",
  },
  {
    id: "2miners",
    url: "xmr.2miners.com:443",
    feePct: 1,
    tls: true,
    note: "Global nodes, transparent dashboard",
  },
  {
    id: "hashvault",
    url: "pool.hashvault.pro:443",
    feePct: 0.9,
    tls: true,
    note: "EU-friendly, transparent stats",
  },
];

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

export function loadTetraQuantumRoot(): { tipHash: string; quantumRoot: string } {
  try {
    const raw = readFileSync(join(process.cwd(), "public", TETRA_POW_PATH.replace(/^\//, "")), "utf8");
    const j = JSON.parse(raw) as { tip?: { hash?: string; quantumRoot?: string } };
    return {
      tipHash: j.tip?.hash ?? "0".repeat(64),
      quantumRoot: j.tip?.quantumRoot ?? quantumRoot(buildQuantumNodes()),
    };
  } catch {
    const root = quantumRoot(buildQuantumNodes());
    return { tipHash: "0".repeat(64), quantumRoot: root };
  }
}

/** Oracle marks lane when quantum-bound digest has low nibble (Grover target predicate). */
export function laneMarkedByQuantumRoot(
  quantumRootHex: string,
  merkabaDigestHex: string,
  lane: number,
  networkHeight: number,
): boolean {
  const payload = `${quantumRootHex}|${merkabaDigestHex}|lane=${lane}|h${networkHeight}`;
  const h = sha256(utf8(payload));
  return (h[0]! & 0x0f) <= 5;
}

/**
 * Grover-inspired amplitude on six Merkaba lanes using 3-qubit register (8 Hilbert dim).
 * Lanes 0–5 map to indices 0–5; indices 6–7 are padding (never marked).
 */
export function groverPrioritizeLanes(
  lanes: MerkabaNonceLane[],
  quantumRootHex: string,
  merkabaDigestHex: string,
  networkHeight: number,
  groverRounds?: number,
): QuantumLanePriority[] {
  const qubits = 3;
  const reg = initQubitRegister(qubits);
  const dimension = reg.dimension;

  const laneByIndex = new Map<number, MerkabaNonceLane>();
  for (const lane of lanes) {
    if (lane.lane < 6) laneByIndex.set(lane.lane, lane);
  }

  const predicate = (candidate: bigint): boolean => {
    const idx = Number(candidate & BigInt(dimension - 1));
    if (idx >= 6) return false;
    return laneMarkedByQuantumRoot(quantumRootHex, merkabaDigestHex, idx, networkHeight);
  };

  const optimal = optimalGroverIterations(dimension);
  const rounds = groverRounds ?? Math.min(optimal, 3);
  for (let r = 0; r < rounds; r++) groverStep(reg, predicate);

  const probs = measurementProbabilities(reg);
  const raw: { lane: MerkabaNonceLane; amplitude: number; marked: boolean }[] = [];

  for (let i = 0; i < 6; i++) {
    const lane = laneByIndex.get(i) ?? lanes[i]!;
    raw.push({
      lane,
      amplitude: probs[i] ?? 0,
      marked: predicate(BigInt(i)),
    });
  }

  const totalAmp = raw.reduce((s, r) => s + r.amplitude, 0) || 1;
  const withWeight = raw.map((r) => ({
    ...r,
    weight: r.amplitude / totalAmp,
  }));

  withWeight.sort((a, b) => b.weight - a.weight);

  return withWeight.map((r) => ({
    lane: r.lane.lane,
    label: r.lane.label,
    amplitude: r.amplitude,
    weight: r.weight,
    threadHint: 0,
    marked: r.marked,
    merkabaLaneSeed: r.lane.merkabaLaneSeed,
    nonceStart: r.lane.nonceStart,
    nonceEnd: r.lane.nonceEnd,
  }));
}

/** Allocate integer thread counts proportional to Grover weights. */
export function allocateThreadsByGroverWeights(
  priorities: QuantumLanePriority[],
  totalThreads: number,
): QuantumLanePriority[] {
  const n = Math.max(1, totalThreads);
  const sorted = [...priorities].sort((a, b) => b.weight - a.weight);

  if (n < sorted.length) {
    const top = sorted.slice(0, n).map((p, i) => ({ ...p, threadHint: 1 }));
    const rest = sorted.slice(n).map((p) => ({ ...p, threadHint: 0 }));
    return [...top, ...rest].sort((a, b) => a.lane - b.lane);
  }

  const floors = sorted.map((p) => ({
    ...p,
    threadHint: Math.max(1, Math.floor(p.weight * n)),
  }));
  let assigned = floors.reduce((s, p) => s + p.threadHint, 0);

  while (assigned > n) {
    let idx = -1;
    let maxHint = 1;
    for (let i = 0; i < floors.length; i++) {
      if (floors[i]!.threadHint > maxHint) {
        maxHint = floors[i]!.threadHint;
        idx = i;
      }
    }
    if (idx < 0) break;
    floors[idx]!.threadHint -= 1;
    assigned -= 1;
  }
  while (assigned < n) {
    floors[0]!.threadHint += 1;
    assigned += 1;
  }

  return floors.sort((a, b) => a.lane - b.lane);
}

export function bindQuantumMerkabaSeal(input: {
  tetraTipHash: string;
  quantumRootHex: string;
  merkabaDigestHex: string;
  geometryDigestHex: string;
  networkHeight: number;
  lanes: MerkabaNonceLane[];
  groverRounds?: number;
}): QuantumMoneroBinding {
  const groverTipHash = toHex(
    sha256(utf8(`quantum-monero|${input.tetraTipHash}|${input.quantumRootHex}|h${input.networkHeight}`)),
  );
  const lanePriorities = groverPrioritizeLanes(
    input.lanes,
    input.quantumRootHex,
    input.merkabaDigestHex,
    input.networkHeight,
    input.groverRounds,
  );
  const rounds =
    input.groverRounds ??
    Math.min(optimalGroverIterations(8), 3);

  const sealPayload = [
    input.merkabaDigestHex,
    input.geometryDigestHex,
    input.quantumRootHex,
    groverTipHash,
    input.networkHeight,
    lanePriorities.map((p) => `${p.lane}:${p.weight.toFixed(4)}`).join(","),
  ].join("|");

  return {
    tetraTipHash: input.tetraTipHash,
    quantumRoot: input.quantumRootHex,
    groverTipHash,
    merkabaSeal: toHex(sha256(utf8(sealPayload))),
    sealPayload,
    groverRounds: rounds,
    lanePriorities,
    honesty: QUANTUM_MONERO_BOOST_HONESTY,
    groverHonestyRails: groverHonestyRails(),
  };
}

/** Score pools — lower fee + env override wins; MoneroOcean bonus when network hash high. */
export function selectProfitablePool(input?: {
  networkHashRate?: number;
  override?: string;
}): MoneroPoolCandidate {
  const override = input?.override ?? process.env.MONERO_POOL;
  if (override) {
    const known = POOL_CATALOG.find((p) => p.url === override);
    return {
      ...(known ?? {
        id: "custom",
        url: override,
        feePct: 1,
        tls: override.includes(":443"),
        note: "MONERO_POOL override",
      }),
      score: 100,
    };
  }

  const netHash = input?.networkHashRate ?? 0;
  const scored = POOL_CATALOG.map((p) => {
    let score = 100 - p.feePct * 10;
    if (p.id === "moneroocean" && netHash > 500_000_000) score += 5;
    if (p.id === "supportxmr") score += 3;
    return { ...p, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0]!;
}

export function detectCpuThreadBudget(): number {
  const env = process.env.XMRIG_THREADS;
  if (env) {
    const n = Number(env);
    if (Number.isFinite(n) && n > 0) return Math.floor(n);
  }
  return Math.max(1, cpus().length);
}

/** xmrig cpu.rx entries — Grover-weighted thread groups + MSR when available. */
export function buildQuantumRxProfiles(
  priorities: QuantumLanePriority[],
  totalThreads?: number,
): { intensity: number; threads: number; affinity: number }[] {
  const budget = totalThreads ?? detectCpuThreadBudget();
  const allocated = allocateThreadsByGroverWeights(priorities, budget);
  const active = allocated.filter((p) => p.threadHint > 0).sort((a, b) => b.weight - a.weight);

  if (active.length === 0) {
    return [{ intensity: 1, threads: budget, affinity: -1 }];
  }

  return active.map((p, i) => ({
    intensity: 1,
    threads: p.threadHint,
    affinity: i === 0 ? -1 : p.lane,
  }));
}

export function estimateDailyXmr(input: {
  hashrateHps: number;
  networkHashRate: number;
  blockReward?: number;
  blockTimeSec?: number;
}): number {
  const { hashrateHps, networkHashRate } = input;
  if (!hashrateHps || !networkHashRate || networkHashRate <= 0) return 0;
  const blockReward = input.blockReward ?? 0.6;
  const blockTimeSec = input.blockTimeSec ?? 120;
  const blocksPerDay = (86400 / blockTimeSec);
  const networkShare = hashrateHps / networkHashRate;
  return networkShare * blocksPerDay * blockReward;
}

export function quantumMoneroTraceLines(binding: QuantumMoneroBinding): string[] {
  return [
    "QUANTUM MONERO BOOST — Grover lane orchestration + quantumRoot seal",
    TETRA_GROVER_SPEC,
    binding.honesty,
    "",
    `tetra tip · ${binding.tetraTipHash.slice(0, 16)}…`,
    `quantumRoot · ${binding.quantumRoot.slice(0, 16)}…`,
    `grover tip · ${binding.groverTipHash.slice(0, 16)}…`,
    `quantum seal · ${binding.merkabaSeal}`,
    `grover rounds · ${binding.groverRounds}`,
    "",
    "Grover-prioritized lanes (high → low):",
    ...binding.lanePriorities
      .slice()
      .sort((a, b) => b.weight - a.weight)
      .map(
        (p) =>
          `  [${p.lane}] ${p.label} · amp ${(p.amplitude * 100).toFixed(2)}% · weight ${(p.weight * 100).toFixed(1)}% · marked ${p.marked ? "✓" : "·"}`,
      ),
    "",
    "── honesty ──",
    ...binding.groverHonestyRails.slice(0, 3).map((r) => `· ${r}`),
    "· RandomX rx/0 unchanged — xmrig still does all hash work",
  ];
}
