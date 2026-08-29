/**
 * Custom two-way bonding curve for URUU / wURUU.
 *
 * Spot price as a function of tokens sold on the curve:
 *
 *   P(s) = P0 · (1 + s / S)^n
 *
 * Buy pays the integral of P from s to s+Δs. Sell receives the integral
 * from s−Δs to s. That is the inverse of buy — not a one-way vacuum.
 *
 * P0 is an illustrative SKYNT-referenced floor. S is virtual depth.
 * n is curvature: 0 is flat, 1 is linear in supply, >1 steepens.
 *
 * Protocol fee is the same disclosed cap as the fair lattice (1% of input).
 * This is a presentational model. It does not move funds.
 */

import {
  PROTOCOL_FEE_BPS,
  splitFee,
} from "./fairLattice";

export {
  BPS_DENOM,
  PROTOCOL_FEE_BPS,
  PROTOCOL_FEE_PERCENT,
  MAX_PROTOCOL_FEE_BPS,
  MAX_PROTOCOL_FEE_PERCENT,
  INTENDED_FEE_BPS,
  INTENDED_FEE_PERCENT,
  formatSol,
  formatWuruu,
  clampFeeBps,
  splitFee,
} from "./fairLattice";

/** Illustrative SKYNT-referenced floor, SOL per token. Not a live oracle. */
export const DEFAULT_P0 = 0.0001;
/** Virtual depth — same order as the old AMM reserve. */
export const DEFAULT_SCALE = 10_000_000;
/** Default curvature: linear price vs supply. */
export const DEFAULT_N = 1;
/** Tokens already sold onto the curve (starting position). */
export const DEFAULT_SOLD = 1_000_000;

export const MIN_N = 0;
export const MAX_N = 3;

export type Curve = {
  p0: number;
  scale: number;
  n: number;
  sold: number;
};

export const DEFAULT_CURVE: Curve = {
  p0: DEFAULT_P0,
  scale: DEFAULT_SCALE,
  n: DEFAULT_N,
  sold: DEFAULT_SOLD,
};

export type BuyQuote = {
  side: "buy";
  solIn: number;
  feeSol: number;
  netSol: number;
  tokensOut: number;
  priceBefore: number;
  priceAfter: number;
  priceImpactPct: number;
  curve: Curve;
};

export type SellQuote = {
  side: "sell";
  tokensIn: number;
  feeTokens: number;
  netTokens: number;
  solOut: number;
  priceBefore: number;
  priceAfter: number;
  priceImpactPct: number;
  curve: Curve;
};

export function clampN(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_N;
  return Math.min(MAX_N, Math.max(MIN_N, n));
}

export function sanitizeCurve(c: Curve = DEFAULT_CURVE): Curve {
  const p0 = Number.isFinite(c.p0) && c.p0 > 0 ? c.p0 : DEFAULT_P0;
  const scale = Number.isFinite(c.scale) && c.scale > 0 ? c.scale : DEFAULT_SCALE;
  const n = clampN(c.n);
  const sold = Number.isFinite(c.sold) && c.sold > 0 ? c.sold : 0;
  return { p0, scale, n, sold };
}

/** Instantaneous price P(s) at the current sold position. */
export function spotPrice(curve: Curve = DEFAULT_CURVE): number {
  const c = sanitizeCurve(curve);
  return c.p0 * Math.pow(1 + c.sold / c.scale, c.n);
}

/**
 * ∫_{s0}^{s1} P0 (1 + s/S)^n ds
 * = P0 S / (n+1) · [(1 + s1/S)^{n+1} − (1 + s0/S)^{n+1}]
 * n = 0 collapses to P0 · (s1 − s0).
 */
export function integralSol(s0: number, s1: number, curve: Curve): number {
  const c = sanitizeCurve(curve);
  if (!Number.isFinite(s0) || !Number.isFinite(s1) || s1 <= s0) return 0;
  if (c.n < 1e-12) return c.p0 * (s1 - s0);
  const coeff = (c.p0 * c.scale) / (c.n + 1);
  return coeff * (Math.pow(1 + s1 / c.scale, c.n + 1) - Math.pow(1 + s0 / c.scale, c.n + 1));
}

/** Invert the integral: how many tokens does `sol` buy starting at `sold`. */
export function tokensForSol(sol: number, curve: Curve): number {
  const c = sanitizeCurve(curve);
  if (!Number.isFinite(sol) || sol <= 0) return 0;
  if (c.n < 1e-12) return sol / c.p0;
  const raised = Math.pow(1 + c.sold / c.scale, c.n + 1) + (sol * (c.n + 1)) / (c.p0 * c.scale);
  if (!(raised > 0)) return 0;
  const s1 = c.scale * (Math.pow(raised, 1 / (c.n + 1)) - 1);
  return Math.max(0, s1 - c.sold);
}

function impactPct(before: number, after: number): number {
  if (before <= 0) return 0;
  return ((after - before) / before) * 100;
}

export function quoteBuy(
  solIn: number,
  curve: Curve = DEFAULT_CURVE,
  feeBps: number = PROTOCOL_FEE_BPS,
): BuyQuote {
  const c = sanitizeCurve(curve);
  const priceBefore = spotPrice(c);
  const empty: BuyQuote = {
    side: "buy",
    solIn: 0,
    feeSol: 0,
    netSol: 0,
    tokensOut: 0,
    priceBefore,
    priceAfter: priceBefore,
    priceImpactPct: 0,
    curve: c,
  };
  if (!Number.isFinite(solIn) || solIn <= 0) return empty;
  const { fee, net } = splitFee(solIn, feeBps);
  if (net <= 0) return empty;
  const tokensOut = tokensForSol(net, c);
  const next = { ...c, sold: c.sold + tokensOut };
  const priceAfter = spotPrice(next);
  return {
    side: "buy",
    solIn,
    feeSol: fee,
    netSol: net,
    tokensOut,
    priceBefore,
    priceAfter,
    priceImpactPct: impactPct(priceBefore, priceAfter),
    curve: next,
  };
}

export function quoteSell(
  tokensIn: number,
  curve: Curve = DEFAULT_CURVE,
  feeBps: number = PROTOCOL_FEE_BPS,
): SellQuote {
  const c = sanitizeCurve(curve);
  const priceBefore = spotPrice(c);
  const empty: SellQuote = {
    side: "sell",
    tokensIn: 0,
    feeTokens: 0,
    netTokens: 0,
    solOut: 0,
    priceBefore,
    priceAfter: priceBefore,
    priceImpactPct: 0,
    curve: c,
  };
  if (!Number.isFinite(tokensIn) || tokensIn <= 0 || c.sold <= 0) return empty;
  const { fee, net } = splitFee(tokensIn, feeBps);
  const sellable = Math.min(net, c.sold);
  if (sellable <= 0) return empty;
  const solOut = integralSol(c.sold - sellable, c.sold, c);
  const next = { ...c, sold: c.sold - sellable };
  const priceAfter = spotPrice(next);
  return {
    side: "sell",
    tokensIn,
    feeTokens: fee,
    netTokens: sellable,
    solOut: Math.max(0, solOut),
    priceBefore,
    priceAfter,
    priceImpactPct: impactPct(priceBefore, priceAfter),
    curve: next,
  };
}

/** Round-trip leakage: buy then immediately sell the proceeds. */
export function roundTrip(
  solIn: number,
  curve: Curve = DEFAULT_CURVE,
  feeBps: number = PROTOCOL_FEE_BPS,
) {
  const buy = quoteBuy(solIn, curve, feeBps);
  const sell = quoteSell(buy.tokensOut, buy.curve, feeBps);
  const recovered = sell.solOut;
  const leaked = solIn - recovered;
  const leakedPct = solIn > 0 ? (leaked / solIn) * 100 : 0;
  return { buy, sell, recovered, leaked, leakedPct };
}

/** Average execution price for a buy (SOL per token). */
export function effectiveBuyPrice(solIn: number, tokensOut: number): number {
  if (!Number.isFinite(solIn) || !Number.isFinite(tokensOut) || tokensOut <= 0) return 0;
  return solIn / tokensOut;
}

/** Average execution price for a sell (SOL per token). */
export function effectiveSellPrice(solOut: number, tokensIn: number): number {
  if (!Number.isFinite(solOut) || !Number.isFinite(tokensIn) || tokensIn <= 0) return 0;
  return solOut / tokensIn;
}

export const CURVE_PRESETS = [
  { id: "flat", label: "Flat", n: 0, hint: "P₀ constant" },
  { id: "linear", label: "Linear", n: 1, hint: "gentle ramp" },
  { id: "steep", label: "Steep", n: 2.5, hint: "late squeeze" },
] as const;

/** Evenly spaced samples of P(s) for plotting. */
export function sampleCurve(curve: Curve = DEFAULT_CURVE, points = 64, sMax?: number): Array<{ s: number; p: number }> {
  const c = sanitizeCurve(curve);
  const maxS = sMax && sMax > 0 ? sMax : c.scale * 2;
  const n = Math.max(2, Math.min(256, Math.floor(points)));
  const out: Array<{ s: number; p: number }> = [];
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * maxS;
    out.push({ s, p: spotPrice({ ...c, sold: s }) });
  }
  return out;
}
