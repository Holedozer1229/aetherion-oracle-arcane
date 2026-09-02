#!/usr/bin/env npx tsx
/**
 * Integration checklist: local ER=EPR experiment → dust balance scan → attestation → broadcast or FAIL_CLOSED.
 *
 *   npm run test:experiment-dust              (dry-run default)
 *   PHYSICS_CLAIM_LIVE=1 npm run test:experiment-dust   (live if keyed wallet has dust)
 *
 * Writes public/treasure/dust-experiment-report.json
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DUST_EXPERIMENT_REPORT_PATH,
  runDustExperimentChecklist,
  serializeDustExperimentReport,
} from "../src/lib/qai/dustExperiment.ts";
import { serializePhysicsClaimArtifact } from "../src/lib/qai/mainnetPhysicsClaim.ts";
import { erEprExperimentTraceLines } from "../src/lib/qai/erEprP2pExperiment.ts";
import { isPhysicsClaimLive } from "../src/lib/qai/mainnetPhysicsClaim.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPORT_OUT = join(ROOT, "public", DUST_EXPERIMENT_REPORT_PATH.replace(/^\//, ""));
const EVIDENCE_OUT = join(ROOT, "public/treasure/er-epr-p2p-evidence.json");
const CLAIM_OUT = join(ROOT, "public/treasure/mainnet-physics-claim.json");
const LIVE = isPhysicsClaimLive();
const seed = process.env.SEED ?? "caduceus-er-epr-p2p";

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  DUST EXPERIMENT CHECKLIST — ER=EPR lab + attestation probe      ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode:  ${LIVE ? "LIVE" : "dry-run"}`);
  console.log(`Seed:  ${seed}`);
  console.log("");

  console.log("── Step 1: local ER=EPR experiment ($0) ──");
  for (const line of erEprExperimentTraceLines(seed)) console.log(line);
  console.log("");

  const { report, evidence, l1Artifact, zkArtifact } = await runDustExperimentChecklist({
    seed,
    live: LIVE,
  });

  writeFileSync(EVIDENCE_OUT, `${JSON.stringify(evidence, null, 2)}\n`);
  writeFileSync(CLAIM_OUT, serializePhysicsClaimArtifact(l1Artifact));
  writeFileSync(REPORT_OUT, serializeDustExperimentReport(report));

  console.log("── Step 2: dust balance scan ──");
  for (const b of report.balances) {
    console.log(
      `  ${b.id.padEnd(14)} ${b.address}  L1=${b.l1Wei} wei  zk=${b.zkWei} wei  keyed=${b.keyed}`,
    );
  }
  console.log(`  min L1 self-tx: ${report.minGas.l1MinSelfTxWei} wei`);
  console.log(`  min zk self-tx: ${report.minGas.zkMinSelfTxWei} wei`);
  console.log(`  total dust:     ${report.totalRecoverableWei} wei`);
  console.log("");

  console.log("── Step 3: attestation build ──");
  console.log(`  solved: ${report.localExperiment.solved}`);
  console.log(`  root:   ${report.localExperiment.attestationRoot.slice(0, 22)}…`);
  console.log(`  signer: ${report.signer.address ?? "(none)"} source=${report.signer.source ?? "n/a"}`);
  console.log("");

  console.log("── Step 4: broadcast attempt ──");
  console.log(`  L1 status:     ${report.broadcast.l1.status}`);
  if (report.broadcast.zksync) {
    console.log(`  zkSync status: ${report.broadcast.zksync.status}`);
  }
  console.log(`  verdict:       ${report.verdict}`);
  if (report.broadcast.txHash) {
    console.log(`  tx hash:       ${report.broadcast.txHash}`);
  }
  for (const b of report.blockers) console.log(`  ⊘ ${b}`);
  console.log("");
  console.log(report.honestSummary);
  console.log("");
  console.log(`Wrote ${REPORT_OUT.replace(ROOT, ".")}`);
  console.log(`Wrote ${EVIDENCE_OUT.replace(ROOT, ".")}`);
  console.log(`Wrote ${CLAIM_OUT.replace(ROOT, ".")}`);

  if (LIVE && report.verdict === "FAIL_CLOSED") {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("dust-experiment crashed:", err?.message ?? err);
  process.exit(1);
});
