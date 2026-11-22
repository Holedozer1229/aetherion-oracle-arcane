/**
 * Resolves an asset path to work in both web (absolute path)
 * and Electron / Capacitor / file:// (relative path).
 */
export function toAssetUrl(path?: string): string {
  if (!path) return "";
  if (
    path.startsWith("data:") ||
    path.startsWith("blob:") ||
    path.startsWith("http:") ||
    path.startsWith("https:") ||
    path.startsWith("file:")
  ) {
    return path;
  }
  const base = import.meta.env.BASE_URL || "./";
  const clean = path.startsWith("/") ? path.slice(1) : path;
  return `${base}${clean}`;
}
