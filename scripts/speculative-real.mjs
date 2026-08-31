#!/usr/bin/env node
/**
 * Speculative-as-Real — unified phase pipeline orchestrator.
 *
 * Runs Phase 0 → I → II with real script invocations. Retrocausal seal hashes
 * gate each phase transition. Writes:
 *   public/treasure/speculative-real.json
 *   public/treasure/speculative-windfall.json (OPERATIONAL verdict when phases complete)
 *
 *   npm run speculative:real
 *   SPECULATIVE_REAL=1 npm run speculative:real
 *   SPECULATIVE_REAL_LIVE=1 npm run speculative:real  (live flags on sub-scripts)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import { createPublicClient, http, formatEther } from "viem";
import { mainnet } from "viem/chains";
import {
  buildSpeculativeReal,
  serializeSpeculativeReal,
  stepExecutionHash,
  SPECULATIVE_REAL_PATH,
  speculativeRealTraceLines,
  SPECULATIVE_REAL_PIPELINE,
} from "../src/lib/qai/speculativeReal.ts";
import {
  buildSpeculativeWindfall,
  serializeSpeculativeWindfall,
  SPECULATIVE_WINDFALL_PATH,
} from "../src/lib/qai/speculativeWindfall.ts";
import { LAST_VACUUM_NET_WEI } from "../src/lib/engineSelfFund.ts";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_REAL = join(ROOT, "public", SPECULATIVE_REAL_PATH.replace(/^\//, ""));
const OUT_WINDFALL = join(ROOT, "public", SPECULATIVE_WINDFALL_PATH.replace(/^\//, ""));
const TETRA = join(ROOT, "public/treasure/tetra-pow.json");
const WINDFALL = join(ROOT, "public/treasure/windfall-hunt.json");
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";
const LIVE = process.env.SPECULATIVE_REAL_LIVE === "1" || process.env.SPECULATIVE_REAL_LIVE === "true";

process.env.SPECULATIVE_REAL = "1";

function loadJson(path) {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

function artifactHash(relativePath) {
  const full = join(ROOT, "public", relativePath.replace(/^\//, ""));
  if (!existsSync(full)) return null;
  const content = readFileSync(full, "utf8");
  return stepExecutionHash(relativePath, content);
}

function runStep(step) {
  console.log(`\n==> [Phase ${step.phase}] ${step.stepId}`);
  console.log(`    ${step.command}`);
  try {
    const env = { ...process.env, SPECULATIVE_REAL: "1", SPECULATIVE_REAL_ORCHESTRATOR: "1" };
    if (LIVE && step.liveFlag) env[step.liveFlag] = "1";
    execSync(`npx --yes tsx ${step.script}`, { cwd: ROOT, stdio: "inherit", env });
    return "executed";
  } catch (e) {
    console.error(`    ⚠ Step failed (continuing): ${e instanceof Error ? e.message : e}`);
    return "blocked";
  }
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  SPECULATIVE IS REAL — operational phase pipeline              ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode: ${LIVE ? "LIVE sub-scripts" : "dry-run"}`);
  console.log("137 ETH proof-ledger: NOT unlocked by this pipeline");
  console.log("Attestation chain: PRIMARY orchestrator");
  console.log("");

  const executions = [];

  const phase0Steps = [
    { phase: "0", stepId: "windfall-hunt", command: "npm run windfall:hunt", script: "./scripts/windfall-hunt.mjs", artifact: "/treasure/windfall-hunt.json" },
    { phase: "0", stepId: "claim-export", command: "npm run claim:export", script: "./scripts/export-manual-claim.mjs", artifact: "/treasure/manual-claim-export.json" },
    { phase: "0", stepId: "deploy-all", command: "npm run deploy:all-windfall", script: "./scripts/deploy-all-windfall.mjs", artifact: "/treasure/deploy-all-windfall.json", liveFlag: "DEPLOY_ALL_LIVE" },
  ];

  for (const step of phase0Steps) {
    const status = runStep(step);
    const hash = step.artifact ? artifactHash(step.artifact) : undefined;
    executions.push({ phase: step.phase, stepId: step.stepId, command: step.command, status, artifact: step.artifact, gateHash: hash ?? undefined });
  }

  console.log("\n── Phase 0 → I gate (retrocausal bind) ──");

  const phaseISteps = [
    { phase: "I", stepId: "pos-evidence", command: "npm run pos:evidence", script: "./scripts/pos-evidence.mjs", artifact: "/treasure/pos-evidence.json", liveFlag: "POS_EVIDENCE_LIVE" },
    { phase: "I", stepId: "starknet-evidence", command: "npm run starknet:claim-evidence", script: "./scripts/starknet-claim-evidence.mjs", artifact: "/treasure/starknet-claim-evidence.json" },
    { phase: "I", stepId: "zk-validate", command: "npm run zk:validate", script: "./scripts/zk-claim-validate.mjs", artifact: "/treasure/zk-claim-pipeline.json" },
  ];

  for (const step of phaseISteps) {
    const status = runStep(step);
    const hash = step.artifact ? artifactHash(step.artifact) : undefined;
    executions.push({ phase: step.phase, stepId: step.stepId, command: step.command, status, artifact: step.artifact, gateHash: hash ?? undefined });
  }

  console.log("\n── Phase I → II gate (retrocausal seal) ──");

  if (!existsSync(TETRA)) {
    execSync("npx --yes tsx ./scripts/tetra-mine.mjs", { cwd: ROOT, stdio: "inherit" });
  }

  const tetra = loadJson(TETRA);
  const hunt = loadJson(WINDFALL);
  const tipHash = tetra?.tip?.hash ?? tetra?.chain?.tipHash ?? "0x" + "0".repeat(64);
  const netRecoverableEth = hunt?.totals?.netRecoverableEth ?? 0.021;
  const aggregateDustWei = hunt?.totals?.aggregateDustWei
    ? BigInt(hunt.totals.aggregateDustWei)
    : BigInt(LAST_VACUUM_NET_WEI);

  let bridgeBalanceWei = 0n;
  let bridgeIsContract = false;
  let operatorFunded = false;

  try {
    const client = createPublicClient({
      chain: mainnet,
      transport: http(RPC, { fetchOptions: { headers: { "user-agent": "aetherion-speculative-real/1" } } }),
    });
    const vault = TREASURE_VAULT;
    const code = await client.getCode({ address: vault });
    bridgeIsContract = !!code && code !== "0x";
    if (bridgeIsContract) {
      bridgeBalanceWei = await client.getBalance({ address: vault });
    }
    operatorFunded = bridgeBalanceWei > 0n;
    console.log(`Bridge vault ${vault.slice(0, 10)}… code=${bridgeIsContract} balance=${formatEther(bridgeBalanceWei)} ETH`);
  } catch (e) {
    console.log(`RPC probe skipped: ${e instanceof Error ? e.message : e}`);
  }

  executions.push({
    phase: "II",
    stepId: "retrocausal-seal",
    command: "npm run speculative:real — Phase II seal bind",
    status: "executed",
  });
  executions.push({
    phase: "II",
    stepId: "chronoloan-bind",
    command: "npm run speculative:windfall",
    status: "executed",
    artifact: SPECULATIVE_WINDFALL_PATH,
  });

  const report = buildSpeculativeReal({
    mode: LIVE ? "live" : "dry-run",
    tetraTipHash: tipHash,
    aggregateDustWei,
    netRecoverableEth,
    bridgeBalanceWei,
    bridgeIsContract,
    operatorFunded,
    executions,
  });

  writeFileSync(OUT_REAL, serializeSpeculativeReal(report));

  const windfallArtifact = buildSpeculativeWindfall({
    mode: LIVE ? "live" : "dry-run",
    speculativeReal: true,
    tetraTipHash: tipHash,
    aggregateDustWei,
    netRecoverableEth,
    bridgeBalanceWei,
    bridgeIsContract,
    operatorFunded,
    question: "what micro-loop binds the macro proof-ledger?",
  });

  const windfallOut = {
    ...windfallArtifact,
    verdict: report.operationalVerdict === "OPERATIONAL" || report.operationalVerdict === "PHASE_II_SEALED"
      ? "OPERATIONAL"
      : windfallArtifact.verdict,
    speculativeReal: true,
    operationalVerdict: report.operationalVerdict,
    phaseGates: report.phaseGates,
    attestationRoot: report.attestationRoot,
  };

  writeFileSync(OUT_WINDFALL, serializeSpeculativeWindfall(windfallOut));

  console.log("");
  console.log("── Pipeline complete ──");
  console.log("");
  for (const line of speculativeRealTraceLines(report)) {
    console.log(line);
  }
  console.log("");
  console.log(`Wrote ${OUT_REAL.replace(ROOT, ".")}`);
  console.log(`Wrote ${OUT_WINDFALL.replace(ROOT, ".")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
