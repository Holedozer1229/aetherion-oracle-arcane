#!/usr/bin/env node
/**
 * Security audit — scan repo for wallet secrets; verify gitignore coverage.
 *
 *   npm run security:audit
 *   SECURITY_FAIL_ON_FINDINGS=1 npm run security:audit
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { scanForSecrets } from "../src/lib/security/secretScan.ts";
import { SECURITY_AUDIT_ARTIFACT_PATH, WALLET_SECRET_RAILS } from "../src/lib/security/walletSecretPolicy.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", SECURITY_AUDIT_ARTIFACT_PATH.replace(/^\//, ""));

function gitignoreCoversSecrets() {
  const giPath = join(ROOT, ".gitignore");
  if (!existsSync(giPath)) return { ok: false, missing: ["*.gitignore file"] };
  const gi = readFileSync(giPath, "utf8");
  const required = ["wallet-keypair", "aetherion_wallet_state", ".env.mining", "uploads/"];
  const missing = required.filter((p) => !gi.includes(p));
  return { ok: missing.length === 0, missing };
}

function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  SECURITY AUDIT · wallet secret policy                         ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");

  const scan = scanForSecrets(ROOT);
  const gitignore = gitignoreCoversSecrets();

  const artifact = {
    ...scan,
    gitignore,
    rotationRecommended: true,
    rotationNote:
      "If wallet JSON or keypairs were pasted into chat/uploads/agent context, rotate those keys — even if not committed to git.",
    rails: WALLET_SECRET_RAILS,
  };

  writeFileSync(OUT, `${JSON.stringify(artifact, null, 2)}\n`);

  console.log(`filesScanned · ${scan.filesScanned}`);
  console.log(`findings · ${scan.findings.length} (${scan.findings.filter((f) => f.severity === "critical").length} critical)`);
  console.log(`gitignore · ${gitignore.ok ? "ok" : `missing: ${gitignore.missing.join(", ")}`}`);
  console.log(`passed · ${scan.passed && gitignore.ok}`);
  console.log("");

  for (const rail of WALLET_SECRET_RAILS) console.log(`rail · ${rail}`);

  if (scan.findings.length) {
    console.log("");
    for (const f of scan.findings) console.log(`  [${f.severity}] ${f.path} · ${f.rule} · ${f.detail}`);
  }

  console.log("");
  console.log(`Artifact → ${OUT}`);

  if (process.env.SECURITY_FAIL_ON_FINDINGS === "1" && (!scan.passed || !gitignore.ok)) {
    process.exitCode = 1;
  }
}

main();
