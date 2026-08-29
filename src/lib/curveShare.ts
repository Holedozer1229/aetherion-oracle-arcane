const STORAGE_KEY = "aetherion_curve_ref";

/** Read ?curve_ref= or ?ref= and persist for hypothetical attribution. */
export function captureCurveRef(search: string): string | null {
  const params = new URLSearchParams(search);
  const code = (params.get("curve_ref") ?? params.get("ref") ?? "").trim().toUpperCase();
  if (!code || code.length > 32) return readStoredCurveRef();
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* ignore */
  }
  return code;
}

export function readStoredCurveRef(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function curveShareUrl(origin: string, ref?: string | null): string {
  const base = `${origin.replace(/\/$/, "")}/token/lattice`;
  if (!ref) return base;
  return `${base}?curve_ref=${encodeURIComponent(ref)}`;
}

/** Stable anonymous code for sharing the lattice page. */
export function ensureCurveShareCode(): string {
  const stored = readStoredCurveRef();
  if (stored) return stored;
  const code = `L${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* ignore */
  }
  return code;
}
