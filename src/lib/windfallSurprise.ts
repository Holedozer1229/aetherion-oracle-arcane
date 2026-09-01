/**
 * Windfall Surprise v2 — Roulette, streak tracker, micro-dust certificate.
 * All odds derived from honest windfall-hunt path weights — never fake 137 ETH.
 */

import { hashStr } from "./aetherionV4";
import type { WindfallHunt, WindfallPath, WindfallPathId } from "./windfallHunt";

export type RouletteSegment = {
  pathId: WindfallPathId;
  title: string;
  netUsd: number;
  netEth: number;
  weight: number;
  oddsPercent: number;
  recoverableToday: boolean;
  color: string;
};

export type RouletteSpin = {
  seed: string;
  segmentIndex: number;
  path: WindfallPath;
  oddsPercent: number;
  landedAt: string;
};

export type WindfallStreak = {
  currentStreak: number;
  longestStreak: number;
  lastPassDate: string | null;
  totalPasses: number;
  compoundProjectionEth: number;
  compoundProjectionUsd: number;
};

const ROULETTE_COLORS = ["#f0b429", "#3ecfcf", "#9b6dff", "#f472b6", "#34d399", "#fb923c", "#60a5fa", "#e879f9"];

const STREAK_KEY = "aetherion-windfall-streak-v1";

/** Build roulette segments with honest weights from netUsd (137 excluded). */
export function buildRouletteSegments(paths: WindfallPath[]): RouletteSegment[] {
  const eligible = paths.filter((p) => p.id !== "proof-ledger-137");
  const rawWeights = eligible.map((p) => {
    const base = Math.max(p.netUsd, 0.01);
    const todayBoost = p.recoverableToday ? 3 : 1;
    const grantBoost = p.category === "grant_potential" ? 0.5 : 1;
    return base * todayBoost * grantBoost;
  });
  const total = rawWeights.reduce((s, w) => s + w, 0);
  return eligible.map((p, i) => ({
    pathId: p.id,
    title: p.title,
    netUsd: p.netUsd,
    netEth: p.netEth,
    weight: rawWeights[i]!,
    oddsPercent: Math.round((rawWeights[i]! / total) * 1000) / 10,
    recoverableToday: p.recoverableToday,
    color: ROULETTE_COLORS[i % ROULETTE_COLORS.length]!,
  }));
}

/** Deterministic spin from seed — weighted by honest path odds. */
export function spinWindfallRoulette(hunt: WindfallHunt, spinSeed?: string): RouletteSpin {
  const segments = buildRouletteSegments(hunt.paths);
  const seed = spinSeed ?? `spin-${Date.now()}-${hashStr(hunt.updatedAt)}`;
  const roll = hashStr(seed) % 10000;
  let cumulative = 0;
  let segmentIndex = 0;
  for (let i = 0; i < segments.length; i++) {
    cumulative += segments[i]!.oddsPercent * 10;
    if (roll < cumulative) {
      segmentIndex = i;
      break;
    }
  }
  const seg = segments[segmentIndex]!;
  const path = hunt.paths.find((p) => p.id === seg.pathId)!;
  return {
    seed,
    segmentIndex,
    path,
    oddsPercent: seg.oddsPercent,
    landedAt: new Date().toISOString(),
  };
}

/** Read streak from localStorage (browser only). */
export function readWindfallStreak(): WindfallStreak {
  if (typeof localStorage === "undefined") {
    return { currentStreak: 0, longestStreak: 0, lastPassDate: null, totalPasses: 0, compoundProjectionEth: 0, compoundProjectionUsd: 0 };
  }
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    if (!raw) return { currentStreak: 0, longestStreak: 0, lastPassDate: null, totalPasses: 0, compoundProjectionEth: 0, compoundProjectionUsd: 0 };
    return JSON.parse(raw) as WindfallStreak;
  } catch {
    return { currentStreak: 0, longestStreak: 0, lastPassDate: null, totalPasses: 0, compoundProjectionEth: 0, compoundProjectionUsd: 0 };
  }
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayKey(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Record a windfall hunt pass — one per calendar day extends streak. */
export function recordWindfallPass(hunt: WindfallHunt): WindfallStreak {
  const prev = readWindfallStreak();
  const today = todayKey();
  if (prev.lastPassDate === today) {
    return { ...prev, compoundProjectionEth: projectCompoundEth(hunt, prev.currentStreak), compoundProjectionUsd: projectCompoundUsd(hunt, prev.currentStreak) };
  }
  const continued = prev.lastPassDate === yesterdayKey();
  const currentStreak = continued ? prev.currentStreak + 1 : 1;
  const longestStreak = Math.max(prev.longestStreak, currentStreak);
  const totalPasses = prev.totalPasses + 1;
  const next: WindfallStreak = {
    currentStreak,
    longestStreak,
    lastPassDate: today,
    totalPasses,
    compoundProjectionEth: projectCompoundEth(hunt, currentStreak),
    compoundProjectionUsd: projectCompoundUsd(hunt, currentStreak),
  };
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(STREAK_KEY, JSON.stringify(next));
  }
  return next;
}

/** Compound projection: daily micro-dust pass × streak days (honest net, not 137). */
export function projectCompoundEth(hunt: WindfallHunt, streakDays: number): number {
  const dailyNet = hunt.totals.recoverableTodayEth > 0 ? hunt.totals.recoverableTodayEth : hunt.totals.netRecoverableEth * 0.1;
  return Math.round(dailyNet * streakDays * 1e6) / 1e6;
}

export function projectCompoundUsd(hunt: WindfallHunt, streakDays: number): number {
  const dailyNet = hunt.totals.recoverableTodayUsd > 0 ? hunt.totals.recoverableTodayUsd : hunt.totals.netRecoverableUsd * 0.1;
  return Math.round(dailyNet * streakDays * 100) / 100;
}

/** Honest micro-dust recovery certificate (HTML download). */
export function buildMicroDustCertificate(hunt: WindfallHunt, path: WindfallPath): string {
  const seal = hunt.oracle.seal.slice(0, 16);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>Micro-Dust Recovery Certificate · ${path.title}</title>
<style>
  body { font-family: Georgia, serif; background: #0a0a12; color: #e8e4dc; margin: 0; padding: 2rem; }
  .cert { max-width: 640px; margin: 0 auto; border: 2px solid #f0b429; padding: 2.5rem; background: linear-gradient(135deg,#12121f,#1a1028); }
  h1 { font-size: 1.5rem; color: #f0b429; letter-spacing: 0.15em; text-transform: uppercase; }
  .amount { font-size: 2.5rem; font-family: monospace; color: #34d399; margin: 1rem 0; }
  .honest { font-size: 0.85rem; color: #9ca3af; border-top: 1px solid #333; padding-top: 1rem; margin-top: 1.5rem; }
  .seal { font-family: monospace; font-size: 0.7rem; color: #9b6dff; word-break: break-all; }
</style>
</head>
<body>
<div class="cert">
  <h1>Micro-Dust Recovery Certificate</h1>
  <p>AETHERION Windfall Oracle · honest attestation</p>
  <p><strong>Path:</strong> ${path.title}</p>
  <div class="amount">${path.netEth.toFixed(6)} ETH</div>
  <p>Net USD: $${path.netUsd.toFixed(2)} · Recoverable today: ${path.recoverableToday ? "yes" : "no"}</p>
  <p class="honest">${path.honesty.note}</p>
  <p class="honest">137 ETH proof-ledger EXCLUDED. This certificate attests documented micro-recovery potential only — not a bank deposit or NFT mint.</p>
  <p class="seal">Caduceus seal · ${seal}… · ${hunt.updatedAt}</p>
</div>
</body>
</html>`;
}

/** Play a short celebratory chime via Web Audio (optional delight). */
export function playWindfallChime(): void {
  if (typeof window === "undefined") return;
  try {
    const ctx = new AudioContext();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.12);
      osc.stop(ctx.currentTime + i * 0.12 + 0.5);
    });
  } catch {
    /* audio optional */
  }
}
