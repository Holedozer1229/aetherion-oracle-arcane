#!/usr/bin/env npx tsx
/**
 * Exhaustive dust discovery — multi-chain RPC scan, ranked recoverability.
 *
 *   npm run find:dust
 *   FIND_DUST_LIVE=1 npm run find:dust   (same — always live RPC)
 */
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ALL_DUST_SCAN_PATH, runAllDustScan } from "../src/lib/findAllDust.ts";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public/treasure/all-dust-scan.json");

type ScriptRun = { script: string; ok: boolean; summary: string };

function runScript(label: string, cmd: string, env: Record<string, string> = {}): ScriptRun {
  try {
    const stdout = execSync(cmd, {
      cwd: ROOT,
      encoding: "utf8",
      env: { ...process.env, ...env },
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 120_000,
    });
    const line = stdout.split("\n").find((l) => l.trim().length > 0) ?? "completed";
    return { script: label, ok: true, summary: line.slice(0, 200) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { script: label, ok: false, summary: msg.slice(0, 200) };
  }
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  FIND ALL DUST — exhaustive multi-chain discovery (live RPC)   ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");

  const scriptRuns: ScriptRun[] = [];

  scriptRuns.push(runScript("vacuum:dust:once", "npm run vacuum:dust:once"));
  scriptRuns.push(runScript("ledger:live", "npm run ledger:live"));
  scriptRuns.push(runScript("spendability:audit", "npm run spendability:audit"));
  scriptRuns.push(runScript("dust:flywheel", "npm run dust:flywheel"));
  scriptRuns.push(runScript("skynt:chains", "npm run skynt:chains"));

  let signer: ReturnType<typeof resolveBridgeKey> = null;
  try {
    signer = resolveBridgeKey();
  } catch {
    signer = null;
  }

  console.log("Running multi-chain balance scan…");
  const report = await runAllDustScan({
    treasureDir: join(ROOT, "public/treasure"),
    keyedAddress: signer?.address ?? null,
    signerPresent: !!signer,
    signerSource: signer?.source ?? null,
  });
  report.scriptRuns = scriptRuns;

  writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);

  console.log("");
  console.log(`ETH/USD:     $${report.ethUsd} (${report.ethUsdSource})`);
  console.log(`Proof ledger: ${report.proofLedger.canonicalEth} ETH — NOT spendable`);
  console.log(`Keyed spend:  ${report.totals.spendableKeyedEth.toFixed(8)} ETH (~$${report.totals.spendableKeyedUsd})`);
  console.log(`Unkeyed dust: ${report.totals.unkeyedRecoverableEth.toFixed(8)} ETH (~$${report.totals.unkeyedRecoverableUsd})`);
  console.log(`Grand micro:  ~$${report.totals.grandTotalMicroDustUsd}`);
  console.log(`New finds:    ${report.newFinds.length}`);
  console.log("");
  console.log("Top holdings:");
  for (const h of report.ranked.slice(0, 8)) {
    console.log(
      `  [${h.recoverability}] ${h.chain} ${h.role} ${h.amountDisplay} ${h.symbol} (~$${h.usd})`,
    );
  }
  console.log("");
  console.log("Actionable:");
  for (const a of report.actionable) {
    console.log(`  ${a.priority}. ${a.action}${a.blocker ? ` — ${a.blocker}` : ""}`);
  }
  console.log("");
  console.log("Script runs:");
  for (const s of scriptRuns) {
    console.log(`  ${s.ok ? "✓" : "✗"} ${s.script}: ${s.summary.slice(0, 80)}`);
  }
  console.log("");
  console.log(report.honestSummary);
  console.log("");
  console.log(`Wrote ${ALL_DUST_SCAN_PATH}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
