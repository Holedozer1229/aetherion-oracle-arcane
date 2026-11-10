/**
 * Load project .env files into process.env (Node scripts only).
 * Later files do not override keys already set in the environment.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ENV_FILES = [".env", ".env.local", ".env.development", ".env.production"] as const;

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

/** Parse .env text into a key/value record (quotes stripped, comments skipped). */
export function parseProjectEnvText(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const parsed = parseEnvLine(line);
    if (parsed) out[parsed.key] = parsed.value;
  }
  return out;
}

/** True when a wallet/private-key env var is present in process.env. */
export function projectEnvKeyPresent(
  keys: readonly string[] = ["TREASURE_BRIDGE_PRIVATE_KEY", "PRIVATE_KEY"],
): boolean {
  return keys.some((k) => {
    const v = process.env[k];
    return v != null && v !== "";
  });
}

/** Merge .env* from project root into process.env; returns keys loaded from disk. */
export function loadProjectEnv(root: string): Record<string, string> {
  const loaded: Record<string, string> = {};
  for (const name of ENV_FILES) {
    const path = join(root, name);
    if (!existsSync(path)) continue;
    const text = readFileSync(path, "utf8");
    for (const line of text.split("\n")) {
      const parsed = parseEnvLine(line);
      if (!parsed) continue;
      loaded[parsed.key] = parsed.value;
      if (process.env[parsed.key] == null || process.env[parsed.key] === "") {
        process.env[parsed.key] = parsed.value;
      }
    }
  }
  return loaded;
}

export function isLiveFlag(
  env: NodeJS.Dict<string> | Record<string, string | undefined>,
  key: string,
): boolean {
  const v = env[key];
  return v === "1" || v === "true";
}
