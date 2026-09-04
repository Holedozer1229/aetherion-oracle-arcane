/**
 * Instant Monero mine — zero-friction xmrig start with honest timing rails.
 *
 * "Instant" = mining begins immediately after RandomX dataset init (not instant XMR).
 * Real mainnet XMR requires RandomX shares + pool payout threshold.
 */

import { cpus } from "node:os";
import {
  buildUnityMoneroBoost,
  buildUnityThreadPlan,
  buildUnityXmrigConfig,
  computeUnityMiningLanes,
  DEFAULT_MONERO_POOL,
  estimateDailyXmr,
  unityMiningSeal,
  xmrigConfigForDisk,
  type UnityXmrigConfig,
} from "./unityMoneroMining";

export const INSTANT_MINE_KIND = "instant-mine-xmr";
export const INSTANT_MINE_VERSION = "1.0.0";
export const INSTANT_MINE_ARTIFACT_PATH = "/treasure/instant-mine-xmr.json";

/** Monero mainnet address — standard 95-char 4… prefix. */
export const MONERO_ADDRESS_RE = /^4[0-9AB][1-9A-HJ-NP-Za-km-z]{93}$/;

export const PLACEHOLDER_WALLETS = new Set([
  "4YourMoneroPrimaryAddressHere",
  "4YourMoneroPrimaryAddress",
]);

export type InstantMineHonesty = {
  instantMeans: string;
  notInstant: string[];
  randomXDatasetNote: string;
  payoutNote: string;
};

export const INSTANT_MINE_HONESTY: InstantMineHonesty = {
  instantMeans:
    "xmrig connects and hashes within seconds after RandomX dataset init (cached after first run).",
  notInstant: [
    "XMR balance in wallet — requires valid shares + pool payout threshold (MoneroOcean min ~0.003 XMR)",
    "Bypassing RandomX PoW — impossible on mainnet; pools re-verify every share",
    "Unity field / Merkaba / Grover — orchestration only, not hash shortcuts",
  ],
  randomXDatasetNote:
    "First cold start builds ~2 GB RandomX dataset (often 30–120 s). Subsequent runs reuse cache.",
  payoutNote:
    "At ~500 H/s, first pool share may take 30+ minutes; 0.003 XMR payout takes days on a cloud VM.",
};

export type InstantMinePlan = {
  wallet: string;
  poolUrl: string;
  cpuCores: number;
  reserveCores: number;
  configPath: string;
  xmrigPath: string;
  apiPort: number;
  threadCount: number;
  estimatedHashrateHps: number;
  estimatedFirstShareMinutes: number | null;
  estimatedDailyXmr: number | null;
};

export function isValidMoneroWallet(address: string): boolean {
  return MONERO_ADDRESS_RE.test(address.trim()) && !PLACEHOLDER_WALLETS.has(address.trim());
}

export function validateInstantMineWallet(address: string | undefined): {
  ok: boolean;
  wallet: string;
  error: string | null;
} {
  const wallet = (address ?? "").trim();
  if (!wallet) {
    return { ok: false, wallet, error: "Set MONERO_WALLET in .env.mining (95-char address starting with 4)" };
  }
  if (PLACEHOLDER_WALLETS.has(wallet)) {
    return {
      ok: false,
      wallet,
      error: "MONERO_WALLET is still the placeholder — paste a real Monero address from Cake Wallet / monero-wallet-cli",
    };
  }
  if (!MONERO_ADDRESS_RE.test(wallet)) {
    return { ok: false, wallet, error: "MONERO_WALLET format invalid — expect 95-char mainnet address starting with 4" };
  }
  return { ok: true, wallet, error: null };
}

/** Rough first-share ETA — pools tune diff so low hashrate still gets shares periodically. */
export function estimateFirstShareMinutes(hashrateHps: number): number | null {
  if (hashrateHps <= 0) return null;
  const baselineHps = 500;
  const baselineMinutes = 30;
  return Math.max(5, Math.round(baselineMinutes * (baselineHps / hashrateHps)));
}

export function buildInstantMineXmrigConfig(input: {
  wallet: string;
  poolUrl?: string;
  cpuCores?: number;
  reserveCores?: number;
  apiPort?: number;
}): UnityXmrigConfig & {
  randomx: { init: number; mode: string; "1gb-pages": boolean };
  api: { "port": number; "access-token": null; "worker-id": null; id: null };
} {
  const cpuCores = input.cpuCores ?? cpus().length;
  const reserveCores = input.reserveCores ?? 1;
  const lanes = computeUnityMiningLanes(1, 0, 0);
  const threadPlan = buildUnityThreadPlan({ lanes, cpuCores, reserveCores });
  const seal = unityMiningSeal(lanes, 1);
  const base = buildUnityXmrigConfig({
    wallet: input.wallet,
    poolUrl: input.poolUrl ?? DEFAULT_MONERO_POOL,
    lanes,
    threadPlan,
    seal,
    cpuPriority: 2,
  });

  return {
    ...base,
    autosave: true,
    api: {
      id: null,
      "worker-id": null,
      port: input.apiPort ?? 3344,
      "access-token": null,
    },
    randomx: {
      init: -1,
      mode: "auto",
      "1gb-pages": false,
    },
    "print-time": 5,
  };
}

export function buildInstantMinePlan(input: {
  wallet: string;
  poolUrl?: string;
  cpuCores?: number;
  reserveCores?: number;
  hashrateHps?: number;
  networkHashRate?: number;
  xmrigPath?: string;
  configRelPath?: string;
}): InstantMinePlan {
  const cpuCores = input.cpuCores ?? cpus().length;
  const reserveCores = input.reserveCores ?? 1;
  const lanes = computeUnityMiningLanes();
  const threadPlan = buildUnityThreadPlan({ lanes, cpuCores, reserveCores });
  const hashrate = input.hashrateHps ?? 500;
  const netHr = input.networkHashRate ?? 5_668_345_969;

  return {
    wallet: input.wallet,
    poolUrl: input.poolUrl ?? DEFAULT_MONERO_POOL,
    cpuCores,
    reserveCores,
    configPath: input.configRelPath ?? "public/treasure/instant-xmrig-config.json",
    xmrigPath: input.xmrigPath ?? "vendor/xmrig-6.26.0/xmrig",
    apiPort: 3344,
    threadCount: threadPlan.length,
    estimatedHashrateHps: hashrate,
    estimatedFirstShareMinutes: estimateFirstShareMinutes(hashrate),
    estimatedDailyXmr: estimateDailyXmr(hashrate, netHr),
  };
}

export type InstantMineArtifact = {
  kind: typeof INSTANT_MINE_KIND;
  version: typeof INSTANT_MINE_VERSION;
  updatedAt: string;
  plan: InstantMinePlan;
  honesty: InstantMineHonesty;
  commands: {
    start: string;
    status: string;
    stop: string;
    dashboard: string;
  };
  l1: {
    mining: boolean;
    pid: number | null;
    connected: boolean | null;
    hashrateHps: number | null;
    sharesAccepted: number | null;
    startedAt: string | null;
  };
};

export function buildInstantMineArtifact(input: {
  wallet: string;
  poolUrl?: string;
  hashrateHps?: number;
  networkHashRate?: number;
  l1?: Partial<InstantMineArtifact["l1"]>;
  now?: string;
}): InstantMineArtifact {
  const plan = buildInstantMinePlan({
    wallet: input.wallet,
    poolUrl: input.poolUrl,
    hashrateHps: input.hashrateHps,
    networkHashRate: input.networkHashRate,
  });

  return {
    kind: INSTANT_MINE_KIND,
    version: INSTANT_MINE_VERSION,
    updatedAt: input.now ?? new Date().toISOString(),
    plan,
    honesty: INSTANT_MINE_HONESTY,
    commands: {
      start: "npm run mining:instant-xmr -- --apply",
      status: "npm run mining:instant-xmr -- --status",
      stop: "npm run mining:instant-xmr -- --stop",
      dashboard: `https://moneroocean.stream/#/dashboard?addr=${input.wallet}`,
    },
    l1: {
      mining: false,
      pid: null,
      connected: null,
      hashrateHps: null,
      sharesAccepted: null,
      startedAt: null,
      ...input.l1,
    },
  };
}

export function instantMineTraceLines(a: InstantMineArtifact): string[] {
  return [
    "INSTANT MINE XMR — honest rails",
    "═".repeat(60),
    `wallet · ${a.plan.wallet.slice(0, 12)}…${a.plan.wallet.slice(-6)}`,
    `pool   · ${a.plan.poolUrl}`,
    `threads · ${a.plan.threadCount} (reserve ${a.plan.reserveCores} core)`,
    "",
    "── what is instant ──",
    `  ✓ ${a.honesty.instantMeans}`,
    `  ✓ RandomX: ${a.honesty.randomXDatasetNote}`,
    "",
    "── what is NOT instant ──",
    ...a.honesty.notInstant.map((n) => `  ✗ ${n}`),
    "",
    `first share ETA · ~${a.plan.estimatedFirstShareMinutes ?? "?"} min at ${a.plan.estimatedHashrateHps} H/s`,
    `daily XMR est  · ~${a.plan.estimatedDailyXmr?.toFixed(8) ?? "?"} XMR`,
    `payout note    · ${a.honesty.payoutNote}`,
    "",
    a.l1.mining ? `mining · yes (pid ${a.l1.pid})` : "mining · not running",
    a.l1.hashrateHps != null ? `hashrate · ${a.l1.hashrateHps.toFixed(1)} H/s` : "",
    a.l1.sharesAccepted != null ? `shares accepted · ${a.l1.sharesAccepted}` : "",
    "",
    `dashboard · ${a.commands.dashboard}`,
  ].filter(Boolean);
}
