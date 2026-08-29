/**
 * Combined illustrative profit model across live rails.
 * Hypothetical only — not financial advice or a forecast.
 */

import { bountySignupProjection, founderMrrProjection } from "./overnightVelocity";
import { projectMoonshot, type MoonshotInputs } from "./volumeMoonshot";

export type PotentialProfitInputs = {
  /** Founder seats sold (recurring MRR). */
  founderSeats: number;
  /** Bounty referral clicks tonight. */
  bountyClicks: number;
  /** Bounty click → paid founder conversion (0–1). */
  bountyConvertRate?: number;
  /** Lattice / bonding-curve volume assumptions. */
  moonshot?: MoonshotInputs;
};

export type PotentialProfitBreakdown = {
  founderMrrMonthly: number;
  bountyMrrMonthly: number;
  latticeFeesYearlySol: number;
  latticeFeesYearlyUsd: number;
  /** founder + bounty MRR (monthly). */
  recurringMonthly: number;
  /** recurring × 12 + lattice USD fees (year-one illustrative). */
  yearOneUsdIllustrative: number;
};

export function calculatePotentialProfit({
  founderSeats,
  bountyClicks,
  bountyConvertRate = 0.08,
  moonshot,
}: PotentialProfitInputs): PotentialProfitBreakdown {
  const founderMrrMonthly = founderMrrProjection(founderSeats);
  const bountyMrrMonthly = bountySignupProjection(bountyClicks, bountyConvertRate);

  const lattice = moonshot
    ? projectMoonshot(moonshot)
    : { yearlySol: 0, yearlyUsd: 0 };

  const recurringMonthly = Math.round((founderMrrMonthly + bountyMrrMonthly) * 100) / 100;

  return {
    founderMrrMonthly,
    bountyMrrMonthly,
    latticeFeesYearlySol: lattice.yearlySol,
    latticeFeesYearlyUsd: lattice.yearlyUsd,
    recurringMonthly,
    yearOneUsdIllustrative:
      Math.round((recurringMonthly * 12 + lattice.yearlyUsd) * 100) / 100,
  };
}

/** Default “moon” preset on /token/lattice — matches VolumeMoonshotPanel initial state. */
export const LATTICE_MOON_PRESET: MoonshotInputs = {
  dailySolVolume: 50_000,
  roundTripShare: 0.5,
  solUsd: 150,
};

/** Overnight page card defaults (10 / 50 founders + 100 bounty clicks). */
export const OVERNIGHT_CARD_DEFAULTS = {
  foundersTen: 10,
  foundersFifty: 50,
  bountyClicks: 100,
} as const;
