/**
 * Maximum allowable protocol extraction under the fair lattice rules.
 * Profit is the disclosed fee only — capped at 1% each way. No hidden take.
 */

import { PROTOCOL_FEE_BPS, BPS_DENOM, PROTOCOL_FEE_PERCENT, MAX_PROTOCOL_FEE_PERCENT } from "./fairLattice";

/** Protocol revenue from one-way flow at the fee cap (SOL in). */
export function protocolTakeSol(solVolume: number): number {
  if (!Number.isFinite(solVolume) || solVolume <= 0) return 0;
  return (solVolume * PROTOCOL_FEE_BPS) / BPS_DENOM;
}

/** Protocol revenue from one-way token flow at the fee cap (wURUU in, valued at spot). */
export function protocolTakeTokens(tokenVolume: number, spotSol = 0): number {
  if (!Number.isFinite(tokenVolume) || tokenVolume <= 0 || spotSol <= 0) return 0;
  return protocolTakeSol(tokenVolume * spotSol);
}

/** Buy + sell the same notional at cap — two fees, no hidden skim. */
export function roundTripProtocolTake(solVolume: number): number {
  return protocolTakeSol(solVolume) * 2;
}

/** Minimum round-trip fee leakage from two capped swaps (before price impact). */
export function minRoundTripFeePct(): number {
  const one = PROTOCOL_FEE_BPS / BPS_DENOM;
  return (1 - (1 - one) ** 2) * 100;
}

export const MAX_EXTRACTION = {
  feeBps: PROTOCOL_FEE_BPS,
  feePercent: PROTOCOL_FEE_PERCENT,
  maxPercent: MAX_PROTOCOL_FEE_PERCENT,
  minRoundTripFeePct: minRoundTripFeePct(),
} as const;
