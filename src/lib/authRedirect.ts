/**
 * Canonical OAuth redirect helpers for Supabase Google (and other providers).
 * Always land on www in production so PKCE code_verifier survives apex→www redirects.
 */

import { SITE_APEX, SITE_HOST, SITE_ORIGIN } from "@/lib/site";

const PRODUCTION_HOSTS = new Set([SITE_HOST, SITE_APEX, `www.${SITE_APEX}`]);

/** True when we should use native Supabase Google (not Lovable Cloud OAuth). */
export function useNativeGoogleOAuth(hostname = typeof window !== "undefined" ? window.location.hostname : ""): boolean {
  if (!hostname) return true;
  if (PRODUCTION_HOSTS.has(hostname)) return true;
  if (hostname === "localhost" || hostname === "127.0.0.1") return true;
  // Lovable preview / editor surfaces can use Lovable Cloud OAuth.
  return !(
    hostname.endsWith(".lovable.app") ||
    hostname.endsWith(".lovableproject.com") ||
    hostname.endsWith(".lovableproject-dev.com") ||
    hostname.endsWith(".gpt-eng.com") ||
    hostname.endsWith(".gptengineer.run")
  );
}

/** Origin used in OAuth redirectTo — force www on production apex. */
export function authRedirectOrigin(origin = typeof window !== "undefined" ? window.location.origin : SITE_ORIGIN): string {
  try {
    const u = new URL(origin);
    if (u.hostname === SITE_APEX) {
      u.hostname = SITE_HOST;
      u.protocol = "https:";
    }
    return u.origin;
  } catch {
    return SITE_ORIGIN;
  }
}

/** Dedicated callback path — exchanges ?code= for a session before entering the app. */
export const AUTH_CALLBACK_PATH = "/auth/callback";

export function authCallbackUrl(origin?: string): string {
  return `${authRedirectOrigin(origin)}${AUTH_CALLBACK_PATH}`;
}
