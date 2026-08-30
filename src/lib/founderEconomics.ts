/**
 * Single source of truth for the only $0-capital real cash path:
 * Stripe Founders coupon → Oracle Pro.
 *
 * Honesty: this is SaaS USD via Stripe. It is NOT L1 ETH, NOT BTC genesis,
 * NOT EXCAL mining, NOT vacuum dust. Those rails stay dry-run / ledger-only.
 */

import { supabase } from "@/integrations/supabase/client";
import { getStripeEnvironment, isPaymentsConfigured } from "@/lib/stripe";

export const FOUNDER_ECONOMICS = {
  /** Stripe coupon max_redemptions — must match founder-offer edge function. */
  seatCap: 50,
  /** First-month coupon price (cents). */
  firstMonthCents: 599,
  /** Recurring Oracle Pro price after coupon (cents). */
  renewCents: 4999,
  couponId: "founder_first_50_oracle_pro",
  priceLookup: "oracle_pro_monthly",
  labelFirst: "$5.99",
  labelRenew: "$49.99",
  labelInterval: "first month",
  renewInterval: "/ mo after",
} as const;

const CHECKOUT_INTENT_KEY = "ae_founder_checkout";

export type FounderSeatStatus = {
  remaining: number;
  max: number;
  sold_out: boolean;
  price_cents: number;
  full_price_cents: number;
};

export function founderAuthHref(from: string): string {
  const q = new URLSearchParams({ from, checkout: "1" });
  return `/auth?${q.toString()}`;
}

export function founderOpenHref(): string {
  return "/?open=founder";
}

export function wantsFounderCheckout(search: string): boolean {
  try {
    const p = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    const from = (p.get("from") ?? "").toLowerCase();
    return (
      p.get("checkout") === "1" ||
      from.startsWith("founder") ||
      from.includes("overnight_founder") ||
      from === "war_chest"
    );
  } catch {
    return false;
  }
}

/** Persist checkout intent across Google OAuth round-trips (redirect drops query). */
export function rememberFounderCheckoutIntent(search?: string): void {
  try {
    const q = search ?? (typeof window !== "undefined" ? window.location.search : "");
    if (wantsFounderCheckout(q)) {
      sessionStorage.setItem(CHECKOUT_INTENT_KEY, "1");
    }
  } catch {
    /* noop */
  }
}

export function hasFounderCheckoutIntent(): boolean {
  try {
    if (sessionStorage.getItem(CHECKOUT_INTENT_KEY) === "1") return true;
  } catch {
    /* noop */
  }
  return typeof window !== "undefined" && wantsFounderCheckout(window.location.search);
}

export function clearFounderCheckoutIntent(): void {
  try {
    sessionStorage.removeItem(CHECKOUT_INTENT_KEY);
  } catch {
    /* noop */
  }
}

export function postAuthDestination(): string {
  return hasFounderCheckoutIntent() ? founderOpenHref() : "/";
}

export function founderPitch(): string {
  const e = FOUNDER_ECONOMICS;
  return `${e.labelFirst} ${e.labelInterval}, then ${e.labelRenew}${e.renewInterval}. First ${e.seatCap} only — Stripe. Not L1 ETH, not BTC.`;
}

/** Live seat remaining from Stripe coupon (not subscriber row count). */
export async function fetchFounderSeatStatus(): Promise<FounderSeatStatus | null> {
  try {
    const env = isPaymentsConfigured() ? getStripeEnvironment() : "sandbox";
    const { data, error } = await supabase.functions.invoke(
      `founder-offer?environment=${env}`,
      { method: "GET" } as never,
    );
    if (error || !data) return null;
    const s = data as FounderSeatStatus;
    if (typeof s.remaining !== "number" || typeof s.max !== "number") return null;
    return s;
  } catch {
    return null;
  }
}
