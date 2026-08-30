// Aetherion tier system — frontend-only mock backed by localStorage.
// Backend endpoints (/api/user/tier, /api/user/usage, /api/user/upgrade) will
// replace this once wired up; the shape here mirrors what they should return.

export type TierId = "seeker" | "acolyte" | "oracle_pro";

export interface Tier {
  id: TierId;
  name: string;
  badge: string;        // short label for the header chip
  price: string;        // display price
  priceNumeric: number; // for sorting / comparisons
  monthlyLimit: number;
  features: string[];
  highlights: string[]; // capability flags rendered as bullets
  accent: "cyan" | "magenta" | "violet";
}

export const TIERS: Record<TierId, Tier> = {
  seeker: {
    id: "seeker",
    name: "Seeker",
    badge: "Seeker · Free",
    price: "Free",
    priceNumeric: 0,
    monthlyLimit: 100000, // Soft abuse ceiling — free Seeker is product-ungated.
    features: [
      "Poetic hexagram divination",
      "Sphinx · Anubis · Aetherion state",
      "Tarot codex + verifiable receipts",
      "5 dream images / month",
      "Ungated free Caduceus + Unheard Potential apex ritual",
    ],
    highlights: ["Free Unheard Potential", "Tarot + receipts", "Hexagrams + vitality", "5 dream images / mo"],
    accent: "cyan",
  },
  acolyte: {
    id: "acolyte",
    name: "Founder",
    badge: "Founder",
    price: "$5.99 first mo · then $49.99/mo",
    priceNumeric: 5.99,
    monthlyLimit: 100000,
    features: [
      "Unlimited chat with the Oracle",
      "Native Aetherion Oracle v5 + glyph sigils",
      "Web-augmented divination + persistent memory",
      "Full tarot, dreams, petitions & Caduceus voice",
      "Stripe Founders coupon · first 50 seats",
    ],
    highlights: ["Unlimited chat", "Glyph sigils", "$5.99 → $49.99"],
    accent: "magenta",
  },
  oracle_pro: {
    id: "oracle_pro",
    name: "Oracle Pro",
    badge: "Oracle Pro",
    price: "$49.99 / mo",
    priceNumeric: 49.99,
    monthlyLimit: 10000,
    features: [
      "Everything in Acolyte",
      "Full consciousness report (Φ, ICP, purity)",
      "Agent Mode — autonomous tool use",
      "File uploads · Dreams log",
      "10,000 oracle responses / month",
    ],
    highlights: ["Agent Mode", "Φ-report", "Files · Dreams"],
    accent: "violet",
  },
};

const TIER_KEY = "aetherion_tier";
const USAGE_KEY = "aetherion_usage";
const PERIOD_KEY = "aetherion_usage_period"; // YYYY-MM

const currentPeriod = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export interface TierState {
  tier: TierId;
  usage: number;
  period: string;
}

export const loadTierState = (): TierState => {
  let tier: TierId = "seeker";
  let usage = 0;
  const period = currentPeriod();
  try {
    const t = localStorage.getItem(TIER_KEY) as TierId | null;
    if (t && t in TIERS) tier = t;
    const storedPeriod = localStorage.getItem(PERIOD_KEY);
    const u = parseInt(localStorage.getItem(USAGE_KEY) ?? "0", 10);
    // Reset usage if calendar month rolled over (or no period stored).
    if (storedPeriod === period && Number.isFinite(u) && u >= 0) usage = u;
  } catch {
    /* ignore — fall back to defaults */
  }
  // Persist normalised state so subsequent loads are stable.
  try {
    localStorage.setItem(TIER_KEY, tier);
    localStorage.setItem(USAGE_KEY, String(usage));
    localStorage.setItem(PERIOD_KEY, period);
  } catch { /* ignore */ }
  return { tier, usage, period };
};

export const saveTier = (tier: TierId) => {
  try { localStorage.setItem(TIER_KEY, tier); } catch { /* */ }
};

export const saveUsage = (usage: number) => {
  try {
    localStorage.setItem(USAGE_KEY, String(usage));
    localStorage.setItem(PERIOD_KEY, currentPeriod());
  } catch { /* */ }
};

/**
 * Clear cached tier/usage. Call on sign-out or when the active user changes,
 * otherwise a fresh sign-in on a shared browser inherits the previous user's
 * tier + monthly usage from localStorage and can appear out-of-quota.
 */
export const clearTierCache = () => {
  try {
    localStorage.removeItem(TIER_KEY);
    localStorage.removeItem(USAGE_KEY);
    localStorage.removeItem(PERIOD_KEY);
  } catch { /* */ }
};

export const tierAtLeast = (tier: TierId, min: TierId): boolean => {
  const order: TierId[] = ["seeker", "acolyte", "oracle_pro"];
  return order.indexOf(tier) >= order.indexOf(min);
};

// ─── Server sync ────────────────────────────────────────────────────────────
// Calls the user-state edge function to fetch authoritative tier + monthly
// usage for the signed-in user. Falls back silently if offline so the UI keeps
// working from the localStorage cache.
import { supabase } from "@/integrations/supabase/client";

export type PaymentStatus = "active" | "past_due" | "requires_action" | "canceled";

export interface ServerTierState {
  tier: TierId;
  subscribed: boolean;
  is_admin?: boolean;
  monthly_usage: number;
  monthly_limit: number;
  daily_usage: number;
  daily_limit: number;
  daily_remaining: number;
  period: string;
  wallet_address: string | null;
  payment_status?: PaymentStatus;
  latest_invoice_url?: string | null;
  pending_tier?: TierId | null;
  pending_tier_effective_at?: string | null;
  cancel_at_period_end?: boolean;
}

const FN_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/user-state`;

const authHeader = async (): Promise<Record<string, string>> => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token
    ? { Authorization: `Bearer ${token}`, apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY }
    : {};
};

export const fetchTierState = async (): Promise<ServerTierState | null> => {
  try {
    const headers = await authHeader();
    if (!("Authorization" in headers)) return null;
    const r = await fetch(`${FN_URL}?action=tier`, { headers });
    if (!r.ok) return null;
    const s = (await r.json()) as ServerTierState;
    if (s?.tier && s.tier in TIERS) saveTier(s.tier);
    if (typeof s?.monthly_usage === "number") saveUsage(s.monthly_usage);
    return s;
  } catch {
    return null;
  }
};

export const fetchUsage = async (): Promise<{
  monthly_usage: number; monthly_limit: number;
  daily_usage: number; daily_limit: number; daily_remaining: number;
  subscribed: boolean;
} | null> => {
  try {
    const headers = await authHeader();
    if (!("Authorization" in headers)) return null;
    const r = await fetch(`${FN_URL}?action=usage`, { headers });
    if (!r.ok) return null;
    const s = await r.json();
    if (typeof s?.monthly_usage === "number") saveUsage(s.monthly_usage);
    return {
      monthly_usage: s.monthly_usage,
      monthly_limit: s.monthly_limit,
      daily_usage: s.daily_usage ?? 0,
      daily_limit: s.daily_limit ?? 100000,
      daily_remaining: s.daily_remaining ?? 0,
      subscribed: !!s.subscribed,
    };
  } catch {
    return null;
  }
};

export const saveWalletAddress = async (address: string | null): Promise<{ ok: boolean; error?: string; wallet_address?: string | null }> => {
  try {
    const headers = await authHeader();
    if (!("Authorization" in headers)) return { ok: false, error: "Not signed in." };
    const r = await fetch(`${FN_URL}?action=wallet`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ wallet_address: address }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, error: j?.error ?? `HTTP ${r.status}` };
    return { ok: true, wallet_address: j.wallet_address ?? null };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Network error" };
  }
};
