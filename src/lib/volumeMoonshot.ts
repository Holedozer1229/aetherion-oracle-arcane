/**
 * Hypothetical protocol revenue if swap volume routed through the lattice at
 * the disclosed 1% cap. Not a forecast — a what-if for operators and LPs.
 */

import { PROTOCOL_FEE_BPS, BPS_DENOM } from "./fairLattice";

const ONE_WAY_RATE = PROTOCOL_FEE_BPS / BPS_DENOM;

export type MoonshotInputs = {
  /** SOL notional swapped per day through the curve. */
  dailySolVolume: number;
  /** Share of daily volume that round-trips (buy then sell same notional). */
  roundTripShare: number;
  /** Spot SOL/USD for USD display only. */
  solUsd: number;
};

export type MoonshotProjection = {
  dailySol: number;
  monthlySol: number;
  yearlySol: number;
  dailyUsd: number;
  monthlyUsd: number;
  yearlyUsd: number;
  effectiveFeePct: number;
};

/** Effective take when some flow round-trips (two capped fees on same notional). */
export function effectiveFeePct(roundTripShare: number): number {
  const r = clamp01(roundTripShare);
  return (ONE_WAY_RATE * (1 + r)) * 100;
}

export function projectMoonshot({
  dailySolVolume,
  roundTripShare,
  solUsd,
}: MoonshotInputs): MoonshotProjection {
  const vol = Math.max(0, dailySolVolume);
  const r = clamp01(roundTripShare);
  const rate = ONE_WAY_RATE * (1 + r);
  const dailySol = vol * rate;
  const monthlySol = dailySol * 30;
  const yearlySol = dailySol * 365;
  const usd = Math.max(0, solUsd);
  return {
    dailySol,
    monthlySol,
    yearlySol,
    dailyUsd: dailySol * usd,
    monthlyUsd: monthlySol * usd,
    yearlyUsd: yearlySol * usd,
    effectiveFeePct: rate * 100,
  };
}

export const MOONSHOT_PRESETS = [
  { id: "quiet", label: "Quiet day", dailySolVolume: 250, roundTripShare: 0.2 },
  { id: "pulse", label: "Pulse", dailySolVolume: 5_000, roundTripShare: 0.35 },
  { id: "moon", label: "Moon", dailySolVolume: 50_000, roundTripShare: 0.5 },
] as const;

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}
