#!/usr/bin/env node
/**
 * Batch chronoloan micro-draws + bridge ledger evidence.
 *
 *   npm run chronoloan:micro-batch -- --count 137 --dest 0x0a8Fc6… --apply
 *
 * Records up to N micro-draws today (policy-capped at 137), then writes
 * Merkle-rooted bridge ledger evidence. Proof-ledger only; no L1 wei.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";
import {
  assessChronoloanDraw,
  executeChronoloanDraw,
  CHRONOLOAN_LEDGER_PATH,
} from "../src/lib/qai/chronoloanDraw.ts";
import { buildBridgeLedgerEvidence } from "../src/lib/qai/bridgeLedgerEvidence.ts";
import { EXCAL_CREATE2_PREDICTED } from "../src/lib/eip7949Excal.ts";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LEDGER_FILE = join(ROOT, "public", CHRONOLOAN_LEDGER_PATH.replace(/^\//, ""));
const EVIDENCE_OUT = join(ROOT, "public/treasure/bridge-ledger-evidence.json");
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";

function parseArgs(argv) {
  const get = (flag, fallback) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : fallback;
  };
  return {
    apply: argv.includes("--apply"),
    count: Number(get("--count", "137")),
    dest: get("--dest", TREASURE_VAULT),
    as: get("--as", "chronoloan"),
  };
}

function loadLedger() {
  try {
    return JSON.parse(readFileSync(LEDGER_FILE, "utf8"));
  } catch {
    return { receipts: [] };
  }
}

function saveLedger(prev, status) {
  mkdirSync(dirname(LEDGER_FILE), { recursive: true });
  writeFileSync(
    LEDGER_FILE,
    `${JSON.stringify(
      {
        ...prev,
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

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const ledger = loadLedger();
  let receipts = Array.isArray(ledger.receipts) ? ledger.receipts : [];

  console.log("CHRONOLOAN MICRO BATCH + BRIDGE LEDGER EVIDENCE");
  console.log(`requested · ${args.count} micro-draws`);
  console.log(`destination · ${args.dest}`);
  console.log(`apply · ${args.apply}`);
  console.log("");

  const before = assessChronoloanDraw(receipts, "micro");
  console.log(`today · ${before.todayUtc} · drawsToday ${before.drawsToday}/${before.policy.maxDrawsPerDay}`);
  console.log(`per-draw · ${before.policy.amountPerDrawEth} ETH proof-ledger`);
  console.log(`ceiling · ${before.policy.dailyCeilingEth} ETH`);
  console.log("");

  let recorded = 0;
  let blocked = null;
  let lastStatus = before;
  const base = Date.now();

  for (let i = 0; i < args.count; i++) {
    const now = new Date(base + i);
    const res = executeChronoloanDraw(receipts, {
      mode: "micro",
      apply: args.apply,
      now,
      intent: `chronoloan-micro-batch-${before.todayUtc}-${i + 1}`,
    });
    if (!res.applied) {
      if (args.apply) {
        blocked = res.message;
        break;
      }
      recorded++;
      continue;
    }
    receipts = res.status.receipts;
    lastStatus = res.status;
    recorded++;
    if (recorded % 25 === 0 || recorded === args.count) {
      console.log(`  ${recorded} recorded · drawnToday ${res.status.drawnTodayEth.toFixed(6)} ETH`);
    }
  }

  if (args.apply && recorded > 0) saveLedger(ledger, lastStatus);

  const client = createPublicClient({ chain: mainnet, transport: http(RPC) });
  const excalCode = await client.getCode({ address: EXCAL_CREATE2_PREDICTED });

  const evidence = buildBridgeLedgerEvidence({
    receipts,
    utcDay: before.todayUtc,
    as: args.as,
    destination: args.dest,
    excalHasCode: !!excalCode && excalCode !== "0x",
    dailyCeilingEth: before.policy.dailyCeilingEth,
  });

  if (args.apply) writeFileSync(EVIDENCE_OUT, `${JSON.stringify(evidence, null, 2)}\n`);

  console.log("");
  console.log(`recorded · ${recorded}${blocked ? ` (stopped: ${blocked})` : ""}`);
  console.log(`micro-draws today · ${evidence.drawCount}`);
  console.log(`total drawn · ${evidence.totalDrawnEth.toFixed(9)} ETH proof-ledger`);
  console.log(`LTV · ${evidence.ltvBps} bps of ${evidence.collateralEth} ETH`);
  console.log(`merkleRoot · ${evidence.merkleRoot}`);
  console.log(`evidenceHash · ${evidence.evidenceHash}`);
  console.log(`EXCAL code · ${evidence.binding.excalHasCode}`);
  console.log("");
  console.log(evidence.honesty.note);
  if (args.apply) {
    console.log(`ledger · ${LEDGER_FILE}`);
    console.log(`evidence · ${EVIDENCE_OUT}`);
  } else {
    console.log("Dry-run — pass --apply to record");
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
