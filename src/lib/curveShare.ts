/**
 * Curve / URUU referral links, embed snippets, and Supabase code lookup.
 * Uses the shared aetherion_ref key so signups on /auth attribute correctly.
 */

import { supabase } from "@/integrations/supabase/client";
import {
  AETHERION_REF_KEY,
  getStoredReferralCode,
  storeReferralCode,
} from "./funnel";

export { AETHERION_REF_KEY };

const SITE = "https://www.excaliburcrypto.com";

/** Capture ?ref= or ?curve_ref= into shared localStorage. */
export function captureReferralFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const code = (params.get("ref") ?? params.get("curve_ref") ?? "").trim().toUpperCase();
  if (!code || code.length > 32) return getStoredReferralCode();
  storeReferralCode(code, true);
  return code;
}

export function latticeShareUrl(origin: string, ref?: string | null): string {
  const base = `${origin.replace(/\/$/, "")}/token/lattice`;
  if (!ref) return base;
  return `${base}?ref=${encodeURIComponent(ref)}`;
}

export function buyUruuShareUrl(origin: string, ref?: string | null): string {
  const base = `${origin.replace(/\/$/, "")}/buy/uruu`;
  if (!ref) return base;
  return `${base}?ref=${encodeURIComponent(ref)}`;
}

export function embedLatticeUrl(origin: string, ref?: string | null): string {
  const base = `${origin.replace(/\/$/, "")}/embed/lattice`;
  if (!ref) return base;
  return `${base}?ref=${encodeURIComponent(ref)}`;
}

export function buildEmbedSnippet(embedUrl: string, height = 560): string {
  return `<iframe src="${embedUrl}" width="100%" height="${height}" style="border:0;border-radius:12px;max-width:480px" title="URUU bonding curve calculator" loading="lazy"></iframe>`;
}

/** Idempotent referral code for signed-in users. */
export async function ensureUserReferralCode(): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.rpc("ensure_referral_code", { _user_id: user.id });
  return typeof data === "string" ? data : null;
}

/** Validate a code exists in Supabase (for incoming attribution display). */
export async function lookupReferralCode(code: string): Promise<{ sharePct: number } | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  const { data, error } = await supabase.rpc("lookup_referral_code", { _code: normalized });
  if (error || !data?.length) return null;
  const row = data[0] as { share_pct?: number };
  return { sharePct: Number(row.share_pct ?? 20) };
}

export function defaultOrigin(): string {
  return typeof window !== "undefined" ? window.location.origin : SITE;
}

// Back-compat aliases used by VolumeMoonshotPanel
export const captureCurveRef = captureReferralFromSearch;
export const readStoredCurveRef = getStoredReferralCode;
export const curveShareUrl = latticeShareUrl;
