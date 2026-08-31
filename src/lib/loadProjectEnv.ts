/**
 * Browser-safe project env loader for tests and isomorphic checks.
 * Node deploy scripts use scripts/lib/load-project-env.mjs.
 */

export type LoadProjectEnvResult = {
  loaded: string[];
  root: string;
};

function parseEnvLine(line: string): { key: string; value: string } | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;
  const eq = trimmed.indexOf("=");
  if (eq <= 0) return null;
  const key = trimmed.slice(0, eq).trim();
  let value = trimmed.slice(eq + 1).trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }
  return { key, value };
}

/** Parse .env text into key/value pairs (does not mutate process.env in browser). */
export function parseProjectEnvText(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const parsed = parseEnvLine(line);
    if (parsed) out[parsed.key] = parsed.value;
  }
  return out;
}

/** Node-only: load .env files into process.env when available. */
export function loadProjectEnv(opts?: { root?: string; files?: string[] }): LoadProjectEnvResult {
  const root = opts?.root ?? process.cwd();
  const files = opts?.files ?? [".env", ".env.local"];
  const loaded: string[] = [];

  if (typeof process === "undefined" || !process.env) {
    return { loaded, root };
  }

  try {
    // Dynamic require for Node fs — skipped in browser bundles
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require("node:fs") as typeof import("node:fs");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require("node:path") as typeof import("node:path");

    for (const file of files) {
      const filePath = path.join(root, file);
      if (!fs.existsSync(filePath)) continue;
      const text = fs.readFileSync(filePath, "utf8");
      for (const line of text.split("\n")) {
        const parsed = parseEnvLine(line);
        if (!parsed) continue;
        if (process.env[parsed.key] === undefined) {
          process.env[parsed.key] = parsed.value;
          if (!loaded.includes(parsed.key)) loaded.push(parsed.key);
        }
      }
    }
  } catch {
    /* browser or missing fs */
  }

  return { loaded, root };
}

export function projectEnvKeyPresent(key = "TREASURE_BRIDGE_PRIVATE_KEY"): boolean {
  loadProjectEnv();
  const val = process.env?.[key] ?? process.env?.PRIVATE_KEY;
  return Boolean(val && val.trim().length > 0);
}
