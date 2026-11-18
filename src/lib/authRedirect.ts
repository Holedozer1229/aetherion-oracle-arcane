/**
 * Canonical OAuth redirect helpers for Supabase Google (and other providers).
 *
 * LIVE REALITY (verified 2026-09-21 against production):
 *   - The app is served on the apex: https://aetherion-oracle.com
 *   - https://www.aetherion-oracle.com 302-folds DOWN to the apex
 *     (path and query string preserved).
 *   - There is NO apex -> www fold anywhere in production.
 *
 * CONSEQUENCE: the OAuth `redirectTo` MUST be same-origin as the running app.
 * Any cross-host rewrite breaks the flow two ways:
 *   1. PKCE: the code_verifier lives in the originating host's storage, so
 *      exchanging the ?code= on a different host fails.
 *   2. Supabase rejects `redirectTo` values outside its URL allowlist.
 * So: never rewrite the hostname here. Same origin in, same origin out.
 *
 * Dashboard checklist (both must be true or Google sign-in errors):
 *   Supabase -> Authentication -> URL Configuration -> Redirect URLs must
 *     include: https://aetherion-oracle.com/auth/callback
 *     (plus http://localhost:<port>/auth/callback for local dev)
 *   Google Cloud Console -> OAuth client -> Authorized redirect URIs must
 *     include: https://<supabase-project-ref>.supabase.co/auth/v1/callback
 */

import { SITE_HOST, SITE_APEX, SITE_ORIGIN } from "@/lib/site";

const PRODUCTION_HOSTS = new Set([
  SITE_HOST, // aetherion-oracle.com (apex, canonical)
  SITE_APEX,
  `www.${SITE_APEX}`, // folds to apex in production
  "www.excaliburcrypto.com",
  "excaliburcrypto.com",
]);

/** True when we should use native Supabase Google (not Lovable Cloud OAuth). */
export function shouldUseNativeGoogleOAuth(hostname = typeof window !== "undefined" ? window.location.hostname : ""): boolean {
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

/** @deprecated Use shouldUseNativeGoogleOAuth instead */
export const useNativeGoogleOAuth = shouldUseNativeGoogleOAuth;

/**
 * Origin used in OAuth redirectTo.
 * Deliberately a pass-through: same-origin as the running app keeps PKCE
 * code_verifier and Supabase allowlist checks consistent. The old apex->www
 * rewrite was removed on 2026-09-21 because production folds www->apex,
 * so rewriting to www bounced the callback cross-host and broke sign-in.
 */
export function authRedirectOrigin(origin = typeof window !== "undefined" ? window.location.origin : SITE_ORIGIN): string {
  try {
    return new URL(origin).origin;
  } catch {
    return SITE_ORIGIN;
  }
}

/** Dedicated callback path — exchanges ?code= for a session before entering the app. */
export const AUTH_CALLBACK_PATH = "/auth/callback";

export function authCallbackUrl(origin?: string): string {
  return `${authRedirectOrigin(origin)}${AUTH_CALLBACK_PATH}`;
}
