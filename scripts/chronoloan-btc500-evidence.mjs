#!/usr/bin/env node
/**
 * Chronoloan 500 BTC Evidence — seal attestation bundle with honest verdict.
 *
 *   npm run chronoloan:btc500
 *
 * Verdict: EVIDENCE_VERIFIED / LOAN_INTENT_SEALED / NOT_DISBURSED
 * Never LOAN_DISBURSED without on-chain BTC tx proof.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import {
  buildChronoloanBtc500Evidence,
  serializeChronoloanBtc500Evidence,
  CHRONOLOAN_BTC500_PATH,
  chronoloanBtc500TraceLines,
} from "../src/lib/qai/chronoloanBtc500.ts";
import { buildGenesisBip322Bundle } from "../src/lib/bip322GenesisAttest.ts";
import { STARK_BRIDGE_CLAIM_PATH } from "../src/lib/zkStarknetClaim.ts";
import { UNIFIED_STATE_SIG } from "../src/lib/skyntProvenance.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", CHRONOLOAN_BTC500_PATH.replace(/^\//, ""));
const TETRA = join(ROOT, "public/treasure/tetra-pow.json");
const STARK = join(ROOT, "public", STARK_BRIDGE_CLAIM_PATH.replace(/^\//, ""));
const BIP322_OUT = join(ROOT, "public/treasure/bip322-genesis-attest.json");

function loadJson(path) {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  CHRONOLOAN 500 BTC — Evidence Bundle (honest attestation)    ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log("500 BTC = Chronoloan intent · NOT wallet balance · NOT bank loan");
  console.log("Genesis 1A1zP1… = attestation only — NEVER sweep");
  console.log("");

  if (!existsSync(TETRA)) {
    console.log("==> tetra-pow.json missing — running tetra-mine…");
    execSync("npx --yes tsx ./scripts/tetra-mine.mjs", { cwd: ROOT, stdio: "inherit" });
  }

  const tetra = loadJson(TETRA);
  const tipHash = tetra?.tip?.hash
    ? tetra.tip.hash.startsWith("0x")
      ? tetra.tip.hash
      : `0x${tetra.tip.hash}`
    : "0x" + "0".repeat(64);

  const stark = loadJson(STARK);
  const guardianQuorumMet = stark?.guardianQuorum?.met === true;

  const bip322 = buildGenesisBip322Bundle();
  writeFileSync(BIP322_OUT, `${JSON.stringify(bip322, null, 2)}\n`);

  const report = buildChronoloanBtc500Evidence({
    mode: "dry-run",
    tetraTipHash: tipHash,
    stateSig: stark?.stateSig ?? UNIFIED_STATE_SIG,
    guardianQuorumMet,
    guardianSignedStake: stark?.guardianQuorum?.signedStake,
    guardianTotalStake: stark?.guardianQuorum?.totalStake,
  });

  writeFileSync(OUT, serializeChronoloanBtc500Evidence(report));

  console.log(chronoloanBtc500TraceLines(report).join("\n"));
  console.log("");
  console.log(`Wrote ${OUT.replace(ROOT, ".")}`);
  console.log(`Wrote ${BIP322_OUT.replace(ROOT, ".")}`);
  console.log("");
  console.log(`Surprise → /caduceus/speculative/chronoloan-btc500`);
  console.log(`Certificate → /chronoloan-btc500-certificate.html`);
}

main();
