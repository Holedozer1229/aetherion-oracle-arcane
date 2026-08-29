/**
 * Fair lattice quotes: two-way constant-product AMM with a disclosed
 * protocol fee. Users can buy and sell. The fee is the only extraction.
 *
 * Ceiling: 1% each way (≈2% round-trip plus impact). Above that is an
 * exit tax. Exclusive relayers and one-way SOL traps are out of scope.
 *
 * This is a presentational model. It does not move funds.
 */

export const BPS_DENOM = 1_000_000;
/** Aesthetic / intended operating fee (the old "ghost" number). */
export const INTENDED_FEE_BPS = 3058;
/** Hard cap: 1.00% of input per swap. */
export const MAX_PROTOCOL_FEE_BPS = 10_000;
/** This page quotes at the cap — maximum allowable extraction. */
export const PROTOCOL_FEE_BPS = MAX_PROTOCOL_FEE_BPS;
export const PROTOCOL_FEE_PERCENT = PROTOCOL_FEE_BPS / (BPS_DENOM / 100);
export const MAX_PROTOCOL_FEE_PERCENT = MAX_PROTOCOL_FEE_BPS / (BPS_DENOM / 100);
export const INTENDED_FEE_PERCENT = INTENDED_FEE_BPS / (BPS_DENOM / 100);

/** Illustrative virtual reserves — not a live pool. */
export const DEFAULT_SOL_RESERVE = 1_000;
export const DEFAULT_WURUU_RESERVE = 10_000_000;

export type Pool = {
  sol: number;
  wuruu: number;
};

export type BuyQuote = {
  side: "buy";
  solIn: number;
  feeSol: number;
  netSol: number;
  wuruuOut: number;
  priceBefore: number;
  priceAfter: number;
  priceImpactPct: number;
  pool: Pool;
};

export type SellQuote = {
  side: "sell";
  wuruuIn: number;
  feeWuruu: number;
  netWuruu: number;
  solOut: number;
  priceBefore: number;
  priceAfter: number;
  priceImpactPct: number;
  pool: Pool;
};

export function midPrice(pool: Pool): number {
  if (pool.wuruu <= 0) return 0;
  return pool.sol / pool.wuruu;
}

export function clampFeeBps(bps: number): number {
  if (!Number.isFinite(bps) || bps < 0) return 0;
  return Math.min(bps, MAX_PROTOCOL_FEE_BPS);
}

export function splitFee(amount: number, feeBps: number = PROTOCOL_FEE_BPS): { fee: number; net: number } {
  if (!Number.isFinite(amount) || amount <= 0) return { fee: 0, net: 0 };
  const bps = clampFeeBps(feeBps);
  const fee = (amount * bps) / BPS_DENOM;
  return { fee, net: amount - fee };
}

function impactPct(before: number, after: number): number {
  if (before <= 0) return 0;
  return ((after - before) / before) * 100;
}

export function quoteBuy(solIn: number, pool: Pool = { sol: DEFAULT_SOL_RESERVE, wuruu: DEFAULT_WURUU_RESERVE }): BuyQuote {
  const priceBefore = midPrice(pool);
  const { fee, net } = splitFee(solIn);
  if (net <= 0 || pool.sol <= 0 || pool.wuruu <= 0) {
    return {
      side: "buy",
      solIn: 0,
      feeSol: 0,
      netSol: 0,
      wuruuOut: 0,
      priceBefore,
      priceAfter: priceBefore,
      priceImpactPct: 0,
      pool,
    };
  }
  const k = pool.sol * pool.wuruu;
  const newSol = pool.sol + net;
  const newWuruu = k / newSol;
  const wuruuOut = pool.wuruu - newWuruu;
  const next = { sol: newSol, wuruu: newWuruu };
  const priceAfter = midPrice(next);
  return {
    side: "buy",
    solIn,
    feeSol: fee,
    netSol: net,
    wuruuOut: Math.max(0, wuruuOut),
    priceBefore,
    priceAfter,
    priceImpactPct: impactPct(priceBefore, priceAfter),
    pool: next,
  };
}

export function quoteSell(wuruuIn: number, pool: Pool = { sol: DEFAULT_SOL_RESERVE, wuruu: DEFAULT_WURUU_RESERVE }): SellQuote {
  const priceBefore = midPrice(pool);
  const { fee, net } = splitFee(wuruuIn);
  if (net <= 0 || pool.sol <= 0 || pool.wuruu <= 0) {
    return {
      side: "sell",
      wuruuIn: 0,
      feeWuruu: 0,
      netWuruu: 0,
      solOut: 0,
      priceBefore,
      priceAfter: priceBefore,
      priceImpactPct: 0,
      pool,
    };
  }
  const k = pool.sol * pool.wuruu;
  const newWuruu = pool.wuruu + net;
  const newSol = k / newWuruu;
  const solOut = pool.sol - newSol;
  const next = { sol: newSol, wuruu: newWuruu };
  const priceAfter = midPrice(next);
  return {
    side: "sell",
    wuruuIn,
    feeWuruu: fee,
    netWuruu: net,
    solOut: Math.max(0, solOut),
    priceBefore,
    priceAfter,
    priceImpactPct: impactPct(priceBefore, priceAfter),
    pool: next,
  };
}

/** Round-trip leakage: buy then immediately sell the proceeds. */
export function roundTrip(solIn: number, pool: Pool = { sol: DEFAULT_SOL_RESERVE, wuruu: DEFAULT_WURUU_RESERVE }) {
  const buy = quoteBuy(solIn, pool);
  const sell = quoteSell(buy.wuruuOut, buy.pool);
  const recovered = sell.solOut;
  const leaked = solIn - recovered;
  const leakedPct = solIn > 0 ? (leaked / solIn) * 100 : 0;
  return { buy, sell, recovered, leaked, leakedPct };
}

export function formatSol(n: number, digits = 6): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function formatWuruu(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}
