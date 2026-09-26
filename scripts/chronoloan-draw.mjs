#!/usr/bin/env node
/**
 * Chronoloan draw — record daily proof-ledger draws against 137 ETH collateral.
 *
 *   npm run chronoloan:draw              # dry-run full draw
 *   npm run chronoloan:draw -- --apply   # record draw
 *   npm run chronoloan:draw -- --apply --mode micro
 *   npm run chronoloan:daemon            # 24/7 regal court-hour scheduler
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  assessChronoloanDraw,
  chronoloanDailyLimitsLines,
  CHRONOLOAN_LEDGER_PATH,
  executeChronoloanDraw,
} from "../src/lib/qai/chronoloanDraw.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LEDGER_FILE = join(ROOT, "public", CHRONOLOAN_LEDGER_PATH.replace(/^\//, ""));

function loadReceipts() {
  try {
    const raw = JSON.parse(readFileSync(LEDGER_FILE, "utf8"));
    return Array.isArray(raw.receipts) ? raw.receipts : [];
  } catch {
    return [];
  }
}

function saveLedger(status) {
  mkdirSync(dirname(LEDGER_FILE), { recursive: true });
  writeFileSync(
    LEDGER_FILE,
    `${JSON.stringify(
      {
        kind: status.kind,
        version: status.version,
        updatedAt: status.updatedAt,
        wallet: status.wallet,
        receipts: status.receipts,
        lastPolicy: status.policy,
        disclaimer: status.disclaimer,
      },
      null,
      2,
    )}\n`,
  );
}

function parseArgs(argv) {
  return {
    apply: argv.includes("--apply"),
    mode: (argv.find((a) => a.startsWith("--mode="))?.split("=")[1] ??
      (argv.includes("--mode") ? argv[argv.indexOf("--mode") + 1] : "full")),
    limits: argv.includes("--limits"),
  };
}

function main() {
  const args = parseArgs(process.argv.slice(2));

  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  CHRONOLOAN DRAW · 137 ETH proof-ledger collateral             ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");

  if (args.limits) {
    for (const line of chronoloanDailyLimitsLines()) console.log(line);
    return;
  }

  const receipts = loadReceipts();
  const result = executeChronoloanDraw(receipts, {
    mode: args.mode,
    apply: args.apply,
  });

  for (const line of chronoloanDailyLimitsLines()) console.log(line);
  console.log("");
  console.log(`mode · ${args.mode}`);
  console.log(`apply · ${args.apply}`);
  console.log(`canDrawNow · ${result.status.canDrawNow}`);
  console.log(`drawsToday · ${result.status.drawsToday}/${result.status.policy.maxDrawsPerDay}`);
  console.log(`drawnTodayEth · ${result.status.drawnTodayEth}`);
  console.log(`remainingDrawsToday · ${result.status.remainingDrawsToday}`);
  console.log("");

  if (result.receipt) {
    console.log("── Receipt preview ──");
    console.log(`  id · ${result.receipt.id}`);
    console.log(`  amount · ${result.receipt.amountEth} ETH (${result.receipt.unit})`);
    console.log(`  foldDigestHex · ${result.receipt.foldDigestHex}`);
    console.log(`  note · ${result.receipt.note}`);
  }

  console.log("");
  console.log(result.message);

  if (result.applied) {
    saveLedger(result.status);
    console.log(`Ledger → ${LEDGER_FILE}`);
  } else if (args.apply) {
    console.log(`Blocked: ${result.message}`);
    process.exitCode = 1;
  }
}

main();
