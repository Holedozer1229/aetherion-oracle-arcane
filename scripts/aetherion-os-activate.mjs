#!/usr/bin/env node
/**
 * AetherionOS activation ceremony — local labs + evidence JSON + helm dry-runs.
 * Live broadcast only when AETHERION_OS_LIVE=1 + operator L1 gas + vault key.
 * Never fakes txs. 137 ETH = proof-ledger only.
 *
 *   npm run aetherion:activate
 *   AETHERION_OS_LIVE=1 npm run aetherion:activate
 */
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";
import {
  AETHERION_OS_ACTIVATION_PATH,
  buildAetherionOsActivation,
  runChipsetLabs,
  runErEprLab,
  runUnityFieldLab,
  runWormholeLab,
  probeKmsFrontier,
  serializeAetherionOsActivation,
} from "../src/lib/aetherionOS/activation.ts";
import { SOLANA_DERIVED_EVM } from "../src/lib/liveMainnetLedger.ts";
import { resolveBridgeKey } from "../src/lib/bridgeKeyResolver.ts";
import { BRIDGE_DEPLOY_ARTIFACT_PATH } from "../src/lib/bridgeAutoDeploy.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", AETHERION_OS_ACTIVATION_PATH.replace(/^\//, ""));
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";
const LIVE = process.env.AETHERION_OS_LIVE === "1" || process.env.AETHERION_OS_LIVE === "true";

const PIPELINE_SCRIPTS = [
  { id: "pos-evidence", label: "PoS evidence attestation", cmd: "npm run pos:evidence", artifact: "/treasure/pos-evidence.json" },
  { id: "genesis-loan", label: "Genesis loan / chronoloan attestation", cmd: "npm run self-fund:genesis-loan", artifact: "/treasure/genesis-loan-status.json" },
  { id: "eip-conformance", label: "EIP conformance + commitment chain", cmd: "npm run eip:console", artifact: "/treasure/eip-conformance.json" },
  { id: "ledger-live", label: "Live mainnet ledger snapshot", cmd: "npm run ledger:live", artifact: "/treasure/live-mainnet-ledger.json" },
  { id: "bootstrap-auto", label: "Auto-bootstrap / founder-bootstrap", cmd: "npm run bootstrap:auto", artifact: "/treasure/auto-bootstrap.json" },
  { id: "mainnet-operator", label: "Mainnet operator dry-run", cmd: "npm run mainnet", artifact: "/treasure/mainnet-operator-status.json" },
  { id: "wormhole-horizon", label: "Wormhole event horizon scan", cmd: "npm run wormhole:horizon", artifact: "/treasure/wormhole-event-horizon.json" },
  { id: "l1-sail", label: "L1 CREATE2 sail preflight", cmd: "npm run sail:l1", artifact: "/treasure/l1-sail-status.json" },
];

function runScript(entry) {
  const env = { ...process.env };
  if (LIVE) {
    env.BOOTSTRAP_LIVE = "1";
    env.POS_EVIDENCE_LIVE = "1";
    env.L1_SAIL_LIVE = "1";
    env.BROADCAST = "1";
  }
  try {
    execSync(entry.cmd, { cwd: ROOT, stdio: "pipe", env, encoding: "utf8" });
    return { ok: true, detail: "Completed" };
  } catch (err) {
    const stderr = err?.stderr?.slice?.(0, 240) ?? err?.message?.slice?.(0, 240) ?? "failed";
    return { ok: false, detail: "Script error", stderr };
  }
}

function loadBridgeProbe() {
  const path = join(ROOT, "public", BRIDGE_DEPLOY_ARTIFACT_PATH.replace(/^\//, ""));
  if (!existsSync(path)) {
    return { status: "UNKNOWN", bridgeAddress: null, blockers: ["bridge-deploy.json missing"] };
  }
  try {
    const j = JSON.parse(readFileSync(path, "utf8"));
    return {
      status: j.status ?? "UNKNOWN",
      bridgeAddress: j.bridgeAddress ?? null,
      blockers: Array.isArray(j.blockers) ? j.blockers : [],
    };
  } catch {
    return { status: "UNKNOWN", bridgeAddress: null, blockers: ["bridge-deploy.json unreadable"] };
  }
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  AETHERION OS ACTIVATION  ·  HONEST CEREMONY                  ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(`Mode: ${LIVE ? "live attempt" : "dry-run (default)"}`);
  console.log("");

  const client = createPublicClient({
    chain: mainnet,
    transport: http(RPC, { fetchOptions: { headers: { "user-agent": "aetherion-os-activate/1" } } }),
  });

  let operatorWei = 0n;
  let operatorAddress = SOLANA_DERIVED_EVM;
  try {
    operatorWei = await client.getBalance({ address: SOLANA_DERIVED_EVM });
  } catch {
    operatorWei = 0n;
  }
  try {
    const key = resolveBridgeKey();
    if (key) operatorAddress = key.address;
  } catch {
    /* keep default */
  }

  console.log("==> [1/3] Local labs ($0)…");
  const unityField = runUnityFieldLab();
  const wormhole = runWormholeLab("aetherion-os-activate");
  const erEpr = runErEprLab("aetherion-os-activate");
  const chipset = runChipsetLabs();
  const kms = probeKmsFrontier();
  console.log(`    unity field · ${unityField.activated ? "ACTIVATED" : "FAIL"}`);
  console.log(`    wormhole    · ${wormhole.activated ? "ACTIVATED" : "FAIL"}`);
  console.log(`    ER=EPR      · ${erEpr.activated ? "ACTIVATED" : "FAIL"}`);
  console.log(`    chipset     · ${chipset.passed ? "ACTIVATED" : "FAIL"} (${chipset.checks.length} checks)`);
  console.log(`    KMS frontier· ${kms.frontierOpen ? "open" : kms.signerPresent ? "signer only" : "closed"}`);
  console.log(`    operator L1 · ${Number(operatorWei) / 1e18} ETH`);
  console.log("");

  console.log("==> [2/3] Helm pipeline dry-runs…");
  const scriptSteps = [];
  for (const entry of PIPELINE_SCRIPTS) {
    process.stdout.write(`    ${entry.id}… `);
    const result = runScript(entry);
    scriptSteps.push({
      id: entry.id,
      label: entry.label,
      ok: result.ok,
      artifact: entry.artifact,
      command: entry.cmd,
      detail: result.detail,
      stderr: result.stderr,
    });
    console.log(result.ok ? "ok" : "FAIL");
  }
  console.log("");

  const bridge = loadBridgeProbe();
  console.log("==> [3/3] Building activation report…");
  const report = buildAetherionOsActivation({
    live: LIVE,
    operatorWei,
    operatorAddress,
    unityField,
    wormhole,
    erEpr,
    chipset,
    kms,
    bridge,
    scriptSteps,
  });

  writeFileSync(OUT, serializeAetherionOsActivation(report));

  console.log("");
  console.log(`Verdict:     ${report.verdict}`);
  console.log(`Checklist:   unity=${report.checklist.unityField} wormhole=${report.checklist.wormhole} erEpr=${report.checklist.erEpr} kms=${report.checklist.kmsFrontier} chipset=${report.checklist.chipsetLabs} bridge=${report.checklist.bridgeDeploy}`);
  console.log(`Attestation: ${report.attestationRoot.slice(0, 22)}…`);
  console.log(`Ceremony:    ${report.ceremony.route}`);
  console.log(`Wrote ${OUT}`);

  if (report.blockers.length) {
    console.log("");
    console.log("Blockers:");
    for (const b of report.blockers) console.log(`  · ${b}`);
  }
  if (report.unlock.length) {
    console.log("");
    console.log("Unlock:");
    for (const u of report.unlock) console.log(`  → ${u}`);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
