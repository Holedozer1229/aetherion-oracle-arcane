/**
 * Captain's cut — retrologarithmic profit drips every 15 minutes.
 * Pure protocol profit is split across the UTC day using retro-log weights
 * (larger drips early, tapering logarithmically toward midnight).
 */

export const CAPTAINS_CUT_INTERVAL_MIN = 15;
export const DRIPS_PER_UTC_DAY = (24 * 60) / CAPTAINS_CUT_INTERVAL_MIN; // 96
export const CAPTAINS_CUT_SHARE_BPS = 333; // 3.33% of pure profit to captain
export const CAPTAINS_CUT_WORD_COUNT = 13;
export const DEFAULT_EXTERNAL_VAULT = "0xc5a47c9adab637d1caa791cce193079d22c8cb20";

export type RetrologDripPlan = {
  dripIndex: number;
  dripsRemaining: number;
  weight: number;
  amountWei: bigint;
  amountEth: number;
};

/** Retro-log weight: drips farther from midnight weigh more (captain eats first). */
export function retrologWeight(dripIndex: number, totalDrips = DRIPS_PER_UTC_DAY): number {
  const remaining = Math.max(1, totalDrips - dripIndex);
  return Math.log1p(remaining);
}

export function retrologWeightSum(totalDrips = DRIPS_PER_UTC_DAY): number {
  let sum = 0;
  for (let i = 0; i < totalDrips; i++) sum += retrologWeight(i, totalDrips);
  return sum;
}

/** Captain's share of pure profit for one 15-minute drip slot. */
export function computeRetrologDripWei(
  pureProfitWei: bigint,
  dripIndex: number,
  shareBps = CAPTAINS_CUT_SHARE_BPS,
  totalDrips = DRIPS_PER_UTC_DAY,
): bigint {
  if (pureProfitWei <= 0n || dripIndex < 0 || dripIndex >= totalDrips) return 0n;
  const captainPool = (pureProfitWei * BigInt(shareBps)) / 10_000n;
  const weight = retrologWeight(dripIndex, totalDrips);
  const sum = retrologWeightSum(totalDrips);
  const drip = (captainPool * BigInt(Math.floor(weight * 1_000_000))) / BigInt(Math.floor(sum * 1_000_000));
  return drip > 0n ? drip : 0n;
}

export function planRetrologDrips(
  pureProfitWei: bigint,
  shareBps = CAPTAINS_CUT_SHARE_BPS,
): RetrologDripPlan[] {
  const sum = retrologWeightSum();
  return Array.from({ length: DRIPS_PER_UTC_DAY }, (_, dripIndex) => {
    const weight = retrologWeight(dripIndex);
    const amountWei = computeRetrologDripWei(pureProfitWei, dripIndex, shareBps);
    return {
      dripIndex,
      dripsRemaining: DRIPS_PER_UTC_DAY - dripIndex,
      weight,
      amountWei,
      amountEth: Number(amountWei) / 1e18,
    };
  }).filter((d) => d.amountWei > 0n);
}

/** Current UTC drip index for 15-minute windows (0–95). */
export function currentUtcDripIndex(now = new Date()): number {
  const mins = now.getUTCHours() * 60 + now.getUTCMinutes();
  return Math.min(DRIPS_PER_UTC_DAY - 1, Math.floor(mins / CAPTAINS_CUT_INTERVAL_MIN));
}

/** Start of current UTC day (for idempotency keys). */
export function utcDayStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/** Validate captain's 13-word key format (never log or persist the phrase). */
export function validateCaptainsKeyWords(phrase: string): { ok: boolean; wordCount: number } {
  const words = phrase.trim().split(/\s+/).filter(Boolean);
  return { ok: words.length === CAPTAINS_CUT_WORD_COUNT, wordCount: words.length };
}

export function weiToEthString(wei: bigint): string {
  const whole = wei / 10n ** 18n;
  const frac = wei % 10n ** 18n;
  const fracStr = frac.toString().padStart(18, "0").replace(/0+$/, "") || "0";
  return frac > 0n ? `${whole}.${fracStr}` : `${whole}`;
}
