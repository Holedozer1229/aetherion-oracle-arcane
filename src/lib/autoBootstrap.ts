/**
 * Auto-bootstrap + autoscale — prepare every helm rail.
 *
 * Does not mint $1M. $17.81 leftover × 72 hours is still $17.81 once.
 * Extra replicas do not multiply the same well. After one sweep: $0/day.
 */

import { CANONICAL_BOOTY_ETH, ETH_USD_ORACLE } from "./pirateTreasureFunding";
import { LAST_VACUUM_NET_WEI, ethToUsd, parseWei, roundUsd, weiToEth } from "./engineSelfFund";
import { EXCAL_CREATE2_PREDICTED } from "./eip7949Excal";
import { HELM_PIPELINES } from "./helmPipelines";

export const AUTO_BOOTSTRAP_PATH = "/treasure/auto-bootstrap.json";
export const AUTO_BOOTSTRAP_API = "/api/auto-bootstrap";
export const MILLIONAIRE_TARGET_USD = 1_000_000;
export const WINDOW_HOURS = 72;
export const MILLIONAIRE_WINDOW_ANCHOR = "2026-08-29T21:00:00.000Z";
export const MAX_REPLICAS = 8;
export const MIN_REPLICAS = 1;
export const PRODUCTION_ORIGIN = "https://www.excaliburcrypto.com";
/** Vercel Hobby allows one run per day. GitHub Actions keeps the 6h watch. */
export const BOOTSTRAP_CRON = "17 3 * * *";
export const BOOTSTRAP_WATCH_CRON = "17 */6 * * *";

export type ScaleReason =
  | "operator_empty"
  | "same_well_no_new_leftover"
  | "new_leftover_above_fee"
  | "already_swept";

export type AutoscalePlan = {
  replicas: number;
  intervalMs: number;
  reason: ScaleReason;
  scalesYield: false;
  note: string;
};

export type MillionaireWindow = {
  anchorAt: typeof MILLIONAIRE_WINDOW_ANCHOR;
  endsAt: string;
  remainingMs: number;
  remainingHours: number;
  remainingLabel: string;
  expired: boolean;
};

export type MillionaireGap = {
  targetUsd: typeof MILLIONAIRE_TARGET_USD;
  windowHours: typeof WINDOW_HOURS;
  stockUsd: number;
  usdPerHourNeeded: number;
  usdPerHourHonest: 0;
  multipleNeeded: number;
  reachableIn72h: false;
  window: MillionaireWindow;
  note: string;
};

export type AutoBootstrap = {
  kind: "auto-bootstrap";
  version: "1.1.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  stockUsd: number;
  stockEth: number;
  millionaire: MillionaireGap;
  autoscale: AutoscalePlan;
  steps: Array<{ id: string; ok: boolean; detail: string }>;
  pipelines: string[];
  excalPredicted: typeof EXCAL_CREATE2_PREDICTED;
  broadcast: "FAIL_CLOSED" | "ready";
  blockers: string[];
  deploy: {
    production: typeof PRODUCTION_ORIGIN;
    api: typeof AUTO_BOOTSTRAP_API;
    cron: typeof BOOTSTRAP_CRON;
    watchCron: typeof BOOTSTRAP_WATCH_CRON;
    scalesYield: false;
  };
  honesty: {
    doesNotMintMillion: true;
    doesNotMultiplySameWell: true;
    ghostGalleonNotSpendable: true;
    ghostGalleonEth: number;
    note: string;
  };
  note: string;
};

export function formatRemaining(ms: number): string {
  if (ms <= 0) return "0h 0m";
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h ${minutes}m`;
  return `${hours}h ${minutes}m`;
}

export function millionaireWindow(
  now = new Date(),
  anchorIso = MILLIONAIRE_WINDOW_ANCHOR,
): MillionaireWindow {
  const start = Date.parse(anchorIso);
  const ends = start + WINDOW_HOURS * 3_600_000;
  const remainingMs = Math.max(0, ends - now.getTime());
  return {
    anchorAt: MILLIONAIRE_WINDOW_ANCHOR,
    endsAt: new Date(ends).toISOString(),
    remainingMs,
    remainingHours: remainingMs / 3_600_000,
    remainingLabel: formatRemaining(remainingMs),
    expired: remainingMs === 0,
  };
}

export function millionaireGap(
  stockUsd: number,
  ethUsd = ETH_USD_ORACLE,
  now = new Date(),
): MillionaireGap {
  const stock = roundUsd(stockUsd);
  const usdPerHourNeeded = roundUsd(MILLIONAIRE_TARGET_USD / WINDOW_HOURS);
  const multipleNeeded = stock > 0 ? Math.ceil(MILLIONAIRE_TARGET_USD / stock) : Number.POSITIVE_INFINITY;
  const window = millionaireWindow(now);
  return {
    targetUsd: MILLIONAIRE_TARGET_USD,
    windowHours: WINDOW_HOURS,
    stockUsd: stock,
    usdPerHourNeeded,
    usdPerHourHonest: 0,
    multipleNeeded,
    reachableIn72h: false,
    window,
    note: `$${stock.toFixed(2)} leftover is a one-shot stock. Need ~$${usdPerHourNeeded}/hr of NEW leftover to hit $1M in ${WINDOW_HOURS}h. Extra workers re-read the same well.`,
  };
}

export function autoscalePlan(input: {
  operatorWei?: bigint;
  newLeftoverUsd?: number;
  alreadySwept?: boolean;
}): AutoscalePlan {
  const op = input.operatorWei ?? 0n;
  if (op <= 0n) {
    return {
      replicas: MIN_REPLICAS,
      intervalMs: 300_000,
      reason: "operator_empty",
      scalesYield: false,
      note: "Operator 0 L1 ETH — one dry-run replica. Scaling does not create gas or leftover.",
    };
  }
  if (input.alreadySwept) {
    return {
      replicas: MIN_REPLICAS,
      intervalMs: 600_000,
      reason: "already_swept",
      scalesYield: false,
      note: "Well swept — $0/day until new own leftover arrives.",
    };
  }
  const fresh = input.newLeftoverUsd ?? 0;
  if (fresh > 0.01) {
    const replicas = Math.min(MAX_REPLICAS, MIN_REPLICAS + Math.ceil(fresh / 5));
    return {
      replicas,
      intervalMs: 60_000,
      reason: "new_leftover_above_fee",
      scalesYield: false,
      note: `${replicas} watchers on NEW leftover only. They do not multiply $${fresh.toFixed(2)}.`,
    };
  }
  return {
    replicas: MIN_REPLICAS,
    intervalMs: 300_000,
    reason: "same_well_no_new_leftover",
    scalesYield: false,
    note: "Same well — stay at 1 replica. N cycles ≠ N × $17.81.",
  };
}

export function buildAutoBootstrap(input: {
  updatedAt?: string;
  live?: boolean;
  operatorWei?: bigint;
  newLeftoverUsd?: number;
  alreadySwept?: boolean;
  stockWei?: bigint;
  ethUsd?: number;
  stepResults?: Array<{ id: string; ok: boolean; detail: string }>;
} = {}): AutoBootstrap {
  const ethUsd = input.ethUsd ?? ETH_USD_ORACLE;
  const stockWei = input.stockWei ?? parseWei(LAST_VACUUM_NET_WEI);
  const stockEth = weiToEth(stockWei);
  const stockUsd = roundUsd(ethToUsd(stockEth, ethUsd));
  const millionaire = millionaireGap(stockUsd, ethUsd);
  const autoscale = autoscalePlan({
    operatorWei: input.operatorWei,
    newLeftoverUsd: input.newLeftoverUsd,
    alreadySwept: input.alreadySwept,
  });
  const blockers: string[] = [];
  if ((input.operatorWei ?? 0n) <= 0n) blockers.push("operator_l1_empty");
  if (!input.live) blockers.push("dry_run_default");

  const steps = input.stepResults ?? [
    { id: "helm", ok: true, detail: "Dashboard + Rainbow + burner hooked" },
    { id: "excal", ok: true, detail: `CREATE2 predicted ${EXCAL_CREATE2_PREDICTED} — no code yet` },
    { id: "gas", ok: (input.operatorWei ?? 0n) > 0n, detail: "Operator L1 ETH required to broadcast" },
  ];

  return {
    kind: "auto-bootstrap",
    version: "1.1.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode: input.live ? "live" : "dry-run",
    stockUsd,
    stockEth,
    millionaire,
    autoscale,
    steps,
    pipelines: HELM_PIPELINES.map((p) => p.id),
    excalPredicted: EXCAL_CREATE2_PREDICTED,
    broadcast: blockers.length ? "FAIL_CLOSED" : "ready",
    blockers,
    deploy: {
      production: PRODUCTION_ORIGIN,
      api: AUTO_BOOTSTRAP_API,
      cron: BOOTSTRAP_CRON,
      watchCron: BOOTSTRAP_WATCH_CRON,
      scalesYield: false,
    },
    honesty: {
      doesNotMintMillion: true,
      doesNotMultiplySameWell: true,
      ghostGalleonNotSpendable: true,
      ghostGalleonEth: CANONICAL_BOOTY_ETH,
      note: "137 ETH is ledger-only. Autoscale is watch-replica count, not APY.",
    },
    note: millionaire.note,
  };
}

export function serializeAutoBootstrap(report: AutoBootstrap): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}
