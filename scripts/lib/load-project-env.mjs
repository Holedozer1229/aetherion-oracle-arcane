/**
 * Load project .env into process.env (fail-closed: never overwrites existing vars).
 * Used by mainnet deploy scripts for TREASURE_BRIDGE_PRIVATE_KEY resolution.
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");

function parseEnvLine(line) {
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

/**
 * @param {{ root?: string; files?: string[]; force?: boolean }} [opts]
 * @returns {{ loaded: string[]; root: string }}
 */
export function loadProjectEnv(opts = {}) {
  const root = opts.root ?? ROOT;
  const files = opts.files ?? [".env", ".env.local", ".env.production"];
  const loaded = [];

  for (const file of files) {
    const path = join(root, file);
    if (!existsSync(path)) continue;
    const text = readFileSync(path, "utf8");
    for (const line of text.split("\n")) {
      const parsed = parseEnvLine(line);
      if (!parsed) continue;
      if (opts.force || process.env[parsed.key] === undefined) {
        process.env[parsed.key] = parsed.value;
        if (!loaded.includes(parsed.key)) loaded.push(parsed.key);
      }
    }
  }

  return { loaded, root };
}

/** Load .env then resolve whether TREASURE_BRIDGE_PRIVATE_KEY is present (value not returned). */
export function projectEnvKeyPresent(key = "TREASURE_BRIDGE_PRIVATE_KEY") {
  loadProjectEnv();
  const val = process.env[key] ?? process.env.PRIVATE_KEY;
  return Boolean(val && val.trim().length > 0);
}
