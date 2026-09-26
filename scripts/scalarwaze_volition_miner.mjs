#!/usr/bin/env node
/**
 * ScalarWaze Volition Miner CLI — TypeScript PoV router with profit gate + extradimensional lanes.
 *
 *   node scripts/scalarwaze_volition_miner.mjs --intent auto
 *   node scripts/scalarwaze_volition_miner.mjs --intent pool --apply
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import {
  assessMiningProfitGate,
  loadMiningProfitGateConfig,
} from "../src/lib/mining/miningProfitGate.ts";
import { buildVolitionMinerStatus, type VolitionIntent } from "../src/lib/mining/volitionMiner.ts";
import { computePoc } from "../src/lib/mining/pocBridge.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ARTIFACT = join(ROOT, "public/treasure/scalarwaze-volition-miner.json");
const PRINCIPLE = join(ROOT, "public/treasure/scalarwaze-volition-principle.json");
const MERGE = join(ROOT, "public/treasure/scalarwaze-merge.json");
const EXTRA = join(ROOT, "public/treasure/extradimensional-mining.json");
const GATE = join(ROOT, "public/treasure/mining-profit-gate.json");
const ENV_MINING = join(ROOT, ".env.mining");

const args = new Set(process.argv.slice(2));
const intentArg = process.argv.find((a, i) => process.argv[i - 1] === "--intent") ?? "auto";
const intent = intentArg as VolitionIntent;
const apply = args.has("--apply");
const refreshGate = args.has("--refresh-gate");
const jsonOut = args.has("--json");

function loadEnv() {
  if (!existsSync(ENV_MINING)) return;
  for (const line of readFileSync(ENV_MINING, "utf8").split("\n")) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

async function fetchHashrate() {
  try {
    const res = await fetch("http://127.0.0.1:18080/1/summary");
    if (!res.ok) return null;
    const d = (await res.json()) as { hashrate?: { total?: number[] } };
    const t = d.hashrate?.total;
    return t ? Number(t[1] ?? t[0] ?? 0) : null;
  } catch {
    return null;
  }
}

function demoTelemetry(hr: number | null) {
  const base = hr ?? 1950;
  return Array.from({ length: 7 }, (_, i) => ({
    hashrate: base * (0.95 + 0.1 * ((i % 3) / 3)),
  }));
}

function readExtra() {
  if (!existsSync(EXTRA)) return { lanes: [], foldDigestHex: null };
  try {
    const j = JSON.parse(readFileSync(EXTRA, "utf8"));
    return {
      lanes: j.mergedLanePriorities ?? [],
      foldDigestHex: j.foldDigestHex ?? null,
    };
  } catch {
    return { lanes: [], foldDigestHex: null };
  }
}

async function main() {
  loadEnv();

  if (refreshGate) {
    spawnSync("node", ["scripts/mining-profit-orchestrator.mjs"], {
      cwd: ROOT,
      stdio: "inherit",
    });
  }

  let profitGate = null;
  if (existsSync(GATE)) {
    try {
      profitGate = JSON.parse(readFileSync(GATE, "utf8"));
    } catch {
      /* ignore */
    }
  }
  if (!profitGate) {
    const config = loadMiningProfitGateConfig();
    profitGate = await assessMiningProfitGate({ config });
    writeFileSync(GATE, `${JSON.stringify(profitGate, null, 2)}\n`);
  }

  const hr = await fetchHashrate();
  const poc = computePoc(demoTelemetry(hr));
  const extra = readExtra();

  const status = buildVolitionMinerStatus({
    intent,
    poc,
    hashrateHps: hr,
    profitGate,
    foldDigestHex: extra.foldDigestHex,
    lanes: extra.lanes,
  });

  mkdirSync(dirname(ARTIFACT), { recursive: true });
  writeFileSync(ARTIFACT, `${JSON.stringify(status, null, 2)}\n`);
  writeFileSync(
    PRINCIPLE,
    `${JSON.stringify(
      {
        kind: "scalarwaze-volition-principle",
        version: "1.0.0",
        updatedAt: new Date().toISOString(),
        principle: status.insight,
        mantra: status.mantra,
        formula: "PoV = 0.35·E + 0.25·C + 0.20·L + 0.20·I",
        tensor: status.decision.tensor,
        selectedMode: status.decision.mode,
        honesty: status.honesty,
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(
    MERGE,
    `${JSON.stringify(
      {
        kind: "scalarwaze-merge",
        version: "1.0.0",
        updatedAt: new Date().toISOString(),
        honesty:
          "Multi-algo merge status from volition router. RandomX Monero stratum; Keccak/Blake2b placeholders.",
        volitionMode: status.decision.mode,
        poc: status.telemetry.poc,
        hashrateHps: status.telemetry.hashrateHps,
        algos: ["randomx", "keccak", "blake2b"],
        pools: [
          { algo: "randomx", protocol: "monero", status: "routed" },
          { algo: "keccak", protocol: "bitcoin", status: "placeholder" },
          { algo: "blake2b", protocol: "bitcoin", status: "placeholder" },
        ],
        sharesFound: { randomx: 0, keccak: 0, blake2b: 0 },
        consciousness: status.telemetry.poc,
      },
      null,
      2,
    )}\n`,
  );

  if (apply) {
    spawnSync(
      "python3",
      ["./scripts/scalarwaze_volition_miner.py", "--intent", intent, "--apply"],
      { cwd: ROOT, stdio: "inherit" },
    );
  }

  if (jsonOut) {
    console.log(JSON.stringify(status, null, 2));
  } else {
    const d = status.decision;
    console.log("╔══════════════════════════════════════════════════════════════╗");
    console.log("║  SCALAR WAZE VOLITION MINER — Proof of Volition (PoV)          ║");
    console.log("╚══════════════════════════════════════════════════════════════╝");
    console.log(`Intent:   ${intent}`);
    console.log(`Mode:     ${d.mode}`);
    console.log(
      `PoV:      E=${d.tensor.economics.toFixed(3)} C=${d.tensor.consciousness.toFixed(3)} ` +
        `L=${d.tensor.lanes.toFixed(3)} I=${d.tensor.intent.toFixed(3)} → ${d.tensor.pov.toFixed(3)}`,
    );
    console.log(`POC:      ${status.telemetry.poc.toFixed(4)}`);
    console.log(`Wrote:    ${ARTIFACT}`);
    if (apply) console.log("Applied via Python volition subprocess launcher.");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
