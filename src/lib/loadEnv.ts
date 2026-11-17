/**
 * Load `.env` / `.env.local` into process.env (does not override existing vars).
 * Used by deploy/claim scripts so TREASURE_BRIDGE_PRIVATE_KEY in .env is honored.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const loadedRoots = new Set<string>();

function parseEnvFile(content: string): void {
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

export function findProjectRoot(fromDir?: string): string {
  let dir = fromDir ?? dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 8; i++) {
    if (existsSync(join(dir, "package.json"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return fromDir ?? process.cwd();
}

/** @param root Repo root; defaults to package.json ancestor of this file */
export function loadProjectEnv(root?: string): { files: string[] } {
  const r = root ?? findProjectRoot();
  if (loadedRoots.has(r)) return { files: [] };
  const files: string[] = [];
  for (const name of [".env", ".env.local"]) {
    const p = join(r, name);
    if (!existsSync(p)) continue;
    parseEnvFile(readFileSync(p, "utf8"));
    files.push(p);
  }
  loadedRoots.add(r);
  return { files };
}
