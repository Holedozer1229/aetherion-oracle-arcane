/**
 * Static secret scanner — detect private keys / seeds in tracked files.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
  FORBIDDEN_FILENAME_PATTERNS,
  FORBIDDEN_SECRET_FIELDS,
  WALLET_SECRET_POLICY_KIND,
  WALLET_SECRET_POLICY_VERSION,
  WALLET_SECRET_RAILS,
} from "./walletSecretPolicy";

export type SecretFinding = {
  path: string;
  rule: string;
  detail: string;
  severity: "critical" | "warn";
};

export type SecretScanResult = {
  kind: typeof WALLET_SECRET_POLICY_KIND;
  version: typeof WALLET_SECRET_POLICY_VERSION;
  scannedAt: string;
  root: string;
  filesScanned: number;
  findings: SecretFinding[];
  passed: boolean;
  rails: readonly string[];
};

const SCAN_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".mjs",
  ".json",
  ".env",
  ".sh",
  ".yaml",
  ".yml",
]);

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "dist-ssr",
  "vendor",
  "target",
  ".anchor",
  "test-results",
  "test-ledger",
]);

/** 64-char hex private key in JSON secret field context. */
const PRIVKEY_JSON = /"(priv|privateKey|private_key|secretKey|seed_hex)"\s*:\s*"(0x)?[0-9a-fA-F]{64}"/i;

function shouldScanFile(absPath: string, root: string): boolean {
  const rel = relative(root, absPath).replace(/\\/g, "/");
  if (SKIP_DIRS.has(rel.split("/")[0] ?? "")) return false;
  if (FORBIDDEN_FILENAME_PATTERNS.some((p) => rel.includes(p))) return true;
  const ext = rel.slice(rel.lastIndexOf("."));
  return SCAN_EXTENSIONS.has(ext);
}

function walkDir(dir: string, root: string, out: string[]) {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    if (SKIP_DIRS.has(name)) continue;
    const abs = join(dir, name);
    let st;
    try {
      st = statSync(abs);
    } catch {
      continue;
    }
    if (st.isDirectory()) walkDir(abs, root, out);
    else if (shouldScanFile(abs, root)) out.push(abs);
  }
}

function scanFileContent(relPath: string, content: string): SecretFinding[] {
  const findings: SecretFinding[] = [];

  for (const field of FORBIDDEN_SECRET_FIELDS) {
    const re = new RegExp(`"${field}"\\s*:\\s*"[^"]{8,}"`, "i");
    if (re.test(content)) {
      findings.push({
        path: relPath,
        rule: "forbidden-json-field",
        detail: `JSON field "${field}" with value`,
        severity: "critical",
      });
    }
  }

  if (PRIVKEY_JSON.test(content)) {
    findings.push({
      path: relPath,
      rule: "privkey-json-field",
      detail: "Private key or seed in JSON field",
      severity: "critical",
    });
  }

  if (FORBIDDEN_FILENAME_PATTERNS.some((p) => relPath.includes(p))) {
    findings.push({
      path: relPath,
      rule: "forbidden-filename",
      detail: "Wallet/key upload filename should be gitignored, not tracked",
      severity: "critical",
    });
  }

  return findings;
}

/** Scan workspace tree for secret leaks. */
export function scanForSecrets(root: string): SecretScanResult {
  const files: string[] = [];
  walkDir(root, root, files);

  const findings: SecretFinding[] = [];
  for (const abs of files) {
    const rel = relative(root, abs).replace(/\\/g, "/");
    let content: string;
    try {
      content = readFileSync(abs, "utf8");
    } catch {
      continue;
    }
    findings.push(...scanFileContent(rel, content));
  }

  const critical = findings.filter((f) => f.severity === "critical");

  return {
    kind: WALLET_SECRET_POLICY_KIND,
    version: WALLET_SECRET_POLICY_VERSION,
    scannedAt: new Date().toISOString(),
    root,
    filesScanned: files.length,
    findings,
    passed: critical.length === 0,
    rails: WALLET_SECRET_RAILS,
  };
}
