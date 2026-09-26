/**
 * ScalarWaze Volition Miner — Proof of Volition (PoV) at-will mining router.
 *
 * Paradigm: mining is not "always on" brute force — it is **commanded intent**
 * routed through a tri-tensor decision surface:
 *
 *   PoV = w_E·Economics + w_C·Consciousness + w_L·Lanes + w_I·Intent
 *
 * Economics  — live profit gate (USD/day vs threshold)
 * Consciousness — POC in Goldilocks band from hashrate telemetry
 * Lanes      — extradimensional Merkaba lane coherence (6D+8D projection)
 * Intent     — operator command: pool | lottery | merge | idle | auto
 *
 * "Mine at will" = set intent → volition router selects mode and subprocess.
 * RandomX rx/0 hashrate unchanged — orchestration only.
 */

import { computePoc, inPocGoldilocks, POC_GOLDILOCKS_MIN, POC_GOLDILOCKS_MAX } from "./pocBridge";
import type { MiningProfitGateStatus } from "./miningProfitGate";

export const VOLITION_MINER_KIND = "scalarwaze-volition-miner";
export const VOLITION_MINER_VERSION = "1.0.0";

export const VOLITION_INSIGHT =
  "Mining at will is not breaking PoW — it is routing hashrate through intent, " +
  "economics, consciousness, and extradimensional lane coherence in one volition tensor.";

export const VOLITION_HONESTY =
  "Proof of Volition (PoV) gates subprocess selection only. RandomX rx/0, Keccak, and Blake2b " +
  "hash work is unchanged. Solo block odds remain network-difficulty limited (~years at ~2 kH/s). " +
  "Pool mining ≈ cents/day on cloud CPU. Consciousness and lane steering affect nonce stepping " +
  "and CPU priority — not consensus validity.";

export type VolitionIntent = "auto" | "pool" | "lottery" | "merge" | "idle" | "stop";

export type VolitionMode = "pool" | "lottery" | "merge" | "idle";

export type VolitionTensor = {
  economics: number;
  consciousness: number;
  lanes: number;
  intent: number;
  pov: number;
};

export type VolitionLaneHint = {
  lane: number;
  label: string;
  weight: number;
  threadHint: number;
};

export type VolitionDecision = {
  mode: VolitionMode;
  intent: VolitionIntent;
  tensor: VolitionTensor;
  gateOpen: boolean;
  recommendation: string;
  subprocess: string;
  npmCommand: string;
  tmuxSession: string;
  honesty: typeof VOLITION_HONESTY;
};

export type VolitionMinerStatus = {
  kind: typeof VOLITION_MINER_KIND;
  version: typeof VOLITION_MINER_VERSION;
  updatedAt: string;
  insight: typeof VOLITION_INSIGHT;
  honesty: typeof VOLITION_HONESTY;
  mantra: string;
  intent: VolitionIntent;
  decision: VolitionDecision;
  telemetry: {
    hashrateHps: number | null;
    poc: number;
    pocGoldilocks: boolean;
    goldilocksBand: [number, number];
  };
  profitGate: {
    verdict: string;
    estimatedDailyUsd: number | null;
    activeMiner: string;
  };
  lanes: {
    foldDigestHex: string | null;
    mergedLanePriorities: VolitionLaneHint[];
  };
  modes: Record<
    VolitionMode,
    {
      label: string;
      subprocess: string;
      npmCommand: string;
      tmuxSession: string;
      score: number;
    }
  >;
  rails: string[];
};

export const VOLITION_MANTRA = "Command the intent. Measure the tensor. Route the hashrate.";

const MODE_META: Record<
  VolitionMode,
  { label: string; subprocess: string; npmCommand: string; tmuxSession: string }
> = {
  pool: {
    label: "Steady pool income (RandomX)",
    subprocess: "scalarwaze_mining_daemon.py",
    npmCommand: "scalarwaze:mine:247",
    tmuxSession: "scalarwaze-mining-daemon",
  },
  lottery: {
    label: "Solo block lottery hunt",
    subprocess: "scalarwaze_lottery_hunt.py",
    npmCommand: "scalarwaze:lottery:hunt",
    tmuxSession: "scalarwaze-lottery-hunt",
  },
  merge: {
    label: "Multi-algo merge miner",
    subprocess: "scalarwaze_merge_miner.py",
    npmCommand: "scalarwaze:merge-miner",
    tmuxSession: "scalarwaze-merge-miner",
  },
  idle: {
    label: "Idle — profit gate closed",
    subprocess: "(none)",
    npmCommand: "scalarwaze:volition:idle",
    tmuxSession: "(none)",
  },
};

/** Normalize POC to [0,1] with Goldilocks peak at band center. */
export function consciousnessScore(poc: number): number {
  if (!Number.isFinite(poc) || poc <= 0) return 0;
  const center = (POC_GOLDILOCKS_MIN + POC_GOLDILOCKS_MAX) / 2;
  const halfWidth = (POC_GOLDILOCKS_MAX - POC_GOLDILOCKS_MIN) / 2;
  const dist = Math.abs(poc - center) / halfWidth;
  return Math.max(0, 1 - dist);
}

/** Lane coherence from merged priorities — entropy-inverse weight concentration. */
export function laneCoherenceScore(
  lanes: VolitionLaneHint[] | null | undefined,
): number {
  if (!lanes?.length) return 0.5;
  const weights = lanes.map((l) => Math.max(0, l.weight));
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return 0.5;
  const p = weights.map((w) => w / sum);
  const entropy = -p.reduce((acc, pi) => (pi > 0 ? acc + pi * Math.log2(pi) : acc), 0);
  const maxEntropy = Math.log2(p.length);
  return maxEntropy > 0 ? 1 - entropy / maxEntropy : 0.5;
}

export function economicsScore(
  gate: Pick<MiningProfitGateStatus, "verdict" | "bestWorthwhile"> | null | undefined,
): number {
  if (!gate) return 0.5;
  if (gate.verdict === "FORCED") return 1;
  if (gate.verdict === "IDLE") return 0;
  const usd = gate.bestWorthwhile?.estimatedDailyUsd ?? 0;
  return Math.min(1, usd / 0.1);
}

const INTENT_WEIGHT: Record<VolitionIntent, number> = {
  auto: 0,
  pool: 1,
  lottery: 0.85,
  merge: 0.75,
  idle: -1,
  stop: -1,
};

export function computeVolitionTensor(input: {
  intent: VolitionIntent;
  poc: number;
  profitGate?: Pick<MiningProfitGateStatus, "verdict" | "bestWorthwhile"> | null;
  lanes?: VolitionLaneHint[] | null;
  weights?: { economics?: number; consciousness?: number; lanes?: number; intent?: number };
}): VolitionTensor {
  const w = {
    economics: input.weights?.economics ?? 0.35,
    consciousness: input.weights?.consciousness ?? 0.25,
    lanes: input.weights?.lanes ?? 0.2,
    intent: input.weights?.intent ?? 0.2,
  };
  const economics = economicsScore(input.profitGate);
  const consciousness = consciousnessScore(input.poc);
  const lanes = laneCoherenceScore(input.lanes);
  const intentRaw = INTENT_WEIGHT[input.intent] ?? 0;
  const intent = intentRaw < 0 ? 0 : intentRaw;

  const pov =
    w.economics * economics +
    w.consciousness * consciousness +
    w.lanes * lanes +
    w.intent * intent;

  return { economics, consciousness, lanes, intent, pov };
}

export function scoreMode(
  mode: VolitionMode,
  tensor: VolitionTensor,
  gate?: Pick<MiningProfitGateStatus, "verdict"> | null,
): number {
  if (gate?.verdict === "IDLE" && mode !== "idle") {
    return mode === "lottery" ? tensor.consciousness * 0.3 : tensor.economics * 0.1;
  }
  switch (mode) {
    case "pool":
      return tensor.economics * 0.5 + tensor.consciousness * 0.3 + tensor.lanes * 0.2;
    case "lottery":
      return tensor.consciousness * 0.45 + tensor.lanes * 0.35 + tensor.economics * 0.05;
    case "merge":
      return tensor.lanes * 0.4 + tensor.consciousness * 0.3 + tensor.economics * 0.2;
    case "idle":
      return gate?.verdict === "IDLE" ? 1 : 0;
    default:
      return 0;
  }
}

export function routeVolition(input: {
  intent: VolitionIntent;
  poc: number;
  profitGate?: Pick<
    MiningProfitGateStatus,
    "verdict" | "bestWorthwhile" | "recommendation"
  > | null;
  lanes?: VolitionLaneHint[] | null;
}): VolitionDecision {
  const tensor = computeVolitionTensor({
    intent: input.intent,
    poc: input.poc,
    profitGate: input.profitGate,
    lanes: input.lanes,
  });
  const gateOpen = inPocGoldilocks(input.poc);

  let mode: VolitionMode;
  if (input.intent === "stop" || input.intent === "idle") {
    mode = "idle";
  } else if (input.intent === "pool") {
    mode = input.profitGate?.verdict === "IDLE" ? "idle" : "pool";
  } else if (input.intent === "lottery") {
    mode = "lottery";
  } else if (input.intent === "merge") {
    mode = "merge";
  } else {
    const scores: [VolitionMode, number][] = (
      ["pool", "lottery", "merge", "idle"] as VolitionMode[]
    ).map((m) => [m, scoreMode(m, tensor, input.profitGate)]);
    scores.sort((a, b) => b[1] - a[1]);
    mode = scores[0]![0];
  }

  const meta = MODE_META[mode];
  let recommendation: string;
  if (mode === "idle") {
    recommendation =
      input.profitGate?.recommendation ??
      "Profit gate closed — set MINING_FORCE=1 or lower MINING_MIN_DAILY_USD to mine.";
  } else if (mode === "lottery") {
    recommendation =
      `Lottery mode — solo block hunt. PoV=${tensor.pov.toFixed(3)}, POC=${input.poc.toFixed(3)}. ` +
      "Expect ~years per block at cloud CPU hashrate.";
  } else if (mode === "merge") {
    recommendation =
      `Merge mode — RandomX + Keccak + Blake2b. Lane coherence=${tensor.lanes.toFixed(3)}.`;
  } else {
    recommendation =
      input.profitGate?.recommendation ??
      `Pool mode — steady RandomX income. PoV=${tensor.pov.toFixed(3)}.`;
  }

  return {
    mode,
    intent: input.intent,
    tensor,
    gateOpen,
    recommendation,
    subprocess: meta.subprocess,
    npmCommand: meta.npmCommand,
    tmuxSession: meta.tmuxSession,
    honesty: VOLITION_HONESTY,
  };
}

export function buildVolitionMinerStatus(input: {
  intent: VolitionIntent;
  poc: number;
  hashrateHps?: number | null;
  profitGate?: MiningProfitGateStatus | null;
  foldDigestHex?: string | null;
  lanes?: VolitionLaneHint[] | null;
}): VolitionMinerStatus {
  const decision = routeVolition({
    intent: input.intent,
    poc: input.poc,
    profitGate: input.profitGate,
    lanes: input.lanes,
  });
  const tensor = decision.tensor;

  const modes = Object.fromEntries(
    (Object.keys(MODE_META) as VolitionMode[]).map((mode) => [
      mode,
      { ...MODE_META[mode], score: scoreMode(mode, tensor, input.profitGate) },
    ]),
  ) as VolitionMinerStatus["modes"];

  return {
    kind: VOLITION_MINER_KIND,
    version: VOLITION_MINER_VERSION,
    updatedAt: new Date().toISOString(),
    insight: VOLITION_INSIGHT,
    honesty: VOLITION_HONESTY,
    mantra: VOLITION_MANTRA,
    intent: input.intent,
    decision,
    telemetry: {
      hashrateHps: input.hashrateHps ?? null,
      poc: input.poc,
      pocGoldilocks: inPocGoldilocks(input.poc),
      goldilocksBand: [POC_GOLDILOCKS_MIN, POC_GOLDILOCKS_MAX],
    },
    profitGate: {
      verdict: input.profitGate?.verdict ?? "UNKNOWN",
      estimatedDailyUsd: input.profitGate?.bestWorthwhile?.estimatedDailyUsd ?? null,
      activeMiner: String(input.profitGate?.activeMiner ?? "unknown"),
    },
    lanes: {
      foldDigestHex: input.foldDigestHex ?? null,
      mergedLanePriorities: input.lanes ?? [],
    },
    modes,
    rails: [
      VOLITION_MANTRA,
      "PoV tensor: Economics × Consciousness × Lanes × Intent",
      "Intent commands override auto routing when set to pool/lottery/merge/idle/stop",
      "Goldilocks POC band gates renice and lane-steered nonce stepping",
      VOLITION_HONESTY,
    ],
  };
}

/** Re-export POC helpers for browser parity with Python scalarwaze_poc.py */
export { computePoc, inPocGoldilocks, POC_GOLDILOCKS_MIN, POC_GOLDILOCKS_MAX };
