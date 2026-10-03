// ATEX payment rail — pay for Aetherion tiers with ATEX (BRC-20 on Bitcoin).
// Mirrors pricing in supabase/functions/atex-payment.

import type { TierId } from "./tiers";

export const ATEX_TICK = "ATEX";
export const ATEX_DECIMALS = 18;

/**
 * Feature flag. ATEX does not exist on Bitcoin mainnet yet (the deploy +
 * full-supply mint inscriptions are built but not inscribed), and the edge
 * function still verifies transfers with a raw-witness heuristic rather
 * than a real BRC-20 indexer. Keep false — UI shows "coming soon" —
 * until the token is live AND verification is indexer-authoritative.
 */
export const ATEX_PAYMENTS_ENABLED = false;

/** Operator treasury — receives ATEX subscription payments (BRC-20 transfers). */
export const ATEX_TREASURY_BTC =
  (import.meta.env.VITE_ATEX_TREASURY_BTC as string | undefined) ??
  "bc1ptcu60aumtle04h5lhpsxvap9cxnx03qrxae9gdmu6yevyj295jkqhrq022";

/**
 * Operator-set prices, whole ATEX per 30-day period. No ATEX market exists
 * yet, so these are set by the operator (Lux) and adjusted as the token
 * bootstraps — not derived from a USD peg.
 */
export const ATEX_PRICES: Record<Exclude<TierId, "seeker">, string> = {
  acolyte: "6",
  oracle_pro: "50",
};

export const ATEX_PAYMENT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/atex-payment`;

/** A pasted Bitcoin txid: 64 hex chars, no 0x prefix. */
export const isBtcTxid = (s: string) => /^[0-9a-fA-F]{64}$/.test(s.trim());
