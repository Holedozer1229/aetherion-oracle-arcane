/**
 * Canonical public origin for SEO, deep links, and JSON-LD.
 * Hosted on Vercel at www.excaliburcrypto.com (Excalibur-EXS / Aetherion lattice).
 */
export const SITE_ORIGIN =
  (typeof import.meta !== "undefined" &&
    (import.meta as ImportMeta & { env?: { VITE_SITE_URL?: string } }).env?.VITE_SITE_URL) ||
  "https://www.excaliburcrypto.com";

export const SITE_HOST = "www.excaliburcrypto.com";
export const SITE_APEX = "excaliburcrypto.com";

/** Absolute URL for a site path (leading slash optional). */
export function siteUrl(path = "/"): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_ORIGIN.replace(/\/$/, "")}${p}`;
}
