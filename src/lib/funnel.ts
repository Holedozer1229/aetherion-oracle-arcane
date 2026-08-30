// First-party funnel tracking — no GA4, no Meta Pixel, no cookie banner.
// Stores UTM + referral context once per session and posts events to the
// track-funnel-event edge function. All inserts go through service-role
// in the edge function; client cannot write to funnel_events directly.

import { supabase } from "@/integrations/supabase/client";
import { pixelTrack } from "./pixels";

const SESSION_KEY = "ae_funnel_session";
const UTM_KEY = "ae_funnel_utm";
/** Shared with Auth.tsx, UpgradeModal, and curve referral links. */
export const AETHERION_REF_KEY = "aetherion_ref";
const REF_KEY = AETHERION_REF_KEY;

export interface UtmContext {
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_term?: string | null;
  utm_content?: string | null;
  ref_code?: string | null;
  referrer?: string | null;
}

function safeStorage(): Storage | null {
  try { return window.sessionStorage; } catch { return null; }
}

function sessionId(): string {
  const s = safeStorage();
  if (!s) return crypto.randomUUID();
  let id = s.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    s.setItem(SESSION_KEY, id);
  }
  return id;
}

/**
 * Capture UTM + ref params on first paint and stash them in sessionStorage
 * (so later events on /tarot, /auth, etc. can be stitched back to the source).
 * Safe to call on every page mount.
 */
export function captureUtmFromUrl(): UtmContext {
  const s = safeStorage();
  if (typeof window === "undefined") return {};

  // Read existing stash first — UTM persists for the whole session.
  let existing: UtmContext = {};
  try { existing = JSON.parse(s?.getItem(UTM_KEY) ?? "{}"); } catch { /* noop */ }

  const url = new URL(window.location.href);
  const incoming: UtmContext = {
    utm_source:   url.searchParams.get("utm_source"),
    utm_medium:   url.searchParams.get("utm_medium"),
    utm_campaign: url.searchParams.get("utm_campaign"),
    utm_term:     url.searchParams.get("utm_term"),
    utm_content:  url.searchParams.get("utm_content"),
    ref_code:
      url.searchParams.get("ref")?.toUpperCase()
      ?? url.searchParams.get("curve_ref")?.toUpperCase()
      ?? null,
    referrer:     document.referrer || null,
  };

  // Merge: prefer existing (first-touch wins), fill blanks from incoming.
  const merged: UtmContext = { ...incoming, ...existing };
  // But if THIS visit has fresh UTMs and the session had none, overwrite.
  if (!existing.utm_source && incoming.utm_source) {
    Object.assign(merged, incoming);
  }

  if (s) s.setItem(UTM_KEY, JSON.stringify(merged));
  if (incoming.ref_code) {
    try { localStorage.setItem(REF_KEY, incoming.ref_code); } catch { /* noop */ }
  }
  return merged;
}

export function getUtm(): UtmContext {
  const s = safeStorage();
  try { return JSON.parse(s?.getItem(UTM_KEY) ?? "{}"); } catch { return {}; }
}

export type FunnelEvent =
  | "lp_visit"
  | "lp_cast_started"
  | "lp_cast_completed"
  | "home_visit"
  | "home_cast_started"
  | "home_cast_completed"
  | "tarot_cast_completed"
  | "post_reading_signup_shown"
  | "post_reading_signup_clicked"
  | "founder_modal_shown"
  | "founder_modal_dismissed"
  | "founder_checkout_started"
  | "founder_purchase_success"
  | "founder_strip_click"
  | "founder_card_click"
  | "waitlist_modal_shown"
  | "waitlist_submitted"
  | "auth_started"
  | "auth_completed"
  | "signup_completed_post_reading"
  | "aetx_claim_started"
  | "aetx_claim_completed"
  | "premium_seal_burned"
  | "referral_link_copied"
  | "referral_signup_attributed"
  | "curve_visit"
  | "curve_embed_view"
  | "buy_uruu_visit"
  | "curve_referral_link_copied"
  | "curve_embed_copied"
  | "first_paid_conversion"
  | "deliberation_seal_started"
  | "deliberation_seal_completed"
  | "rollup_strip_click"
  | "rollup_visit"
  | "overnight_rail_click"
  | "black_pearl_plunder";

/**
 * Fire-and-forget event. Never throws — funnel tracking must not block UX.
 */
export async function trackEvent(
  event: FunnelEvent,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  // Mirror to ad pixels first (synchronous, in-page) so conversions fire
  // even if the network call below is slow or blocked.
  try { pixelTrack(event, metadata); } catch { /* noop */ }

  try {
    const utm = getUtm();
    await supabase.functions.invoke("track-funnel-event", {
      body: {
        event_name: event,
        session_id: sessionId(),
        path: typeof window !== "undefined" ? window.location.pathname : null,
        user_agent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 280) : null,
        ...utm,
        metadata,
      },
    });
  } catch {
    /* swallow — analytics must never break the funnel */
  }
}

export function getSessionId(): string {
  return sessionId();
}

/** Persist a referral code (first-touch wins unless forced). */
export function storeReferralCode(code: string, force = false): void {
  const normalized = code.trim().toUpperCase();
  if (!normalized || normalized.length > 32) return;
  try {
    if (force || !localStorage.getItem(REF_KEY)) {
      localStorage.setItem(REF_KEY, normalized);
    }
  } catch { /* noop */ }
}

export function getStoredReferralCode(): string | null {
  try {
    return localStorage.getItem(REF_KEY);
  } catch {
    return null;
  }
}
