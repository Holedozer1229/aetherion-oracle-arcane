#!/usr/bin/env node
/**
 * Speculative Windfall Path — Chronoloan Attestation Loop artifact generator.
 *
 * Default: dry-run — writes public/treasure/speculative-windfall.json
 * Never claims 137 ETH unlocked or broadcasts fake txs.
 *
 *   npm run speculative:windfall
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import { createPublicClient, http, formatEther } from "viem";
import { mainnet } from "viem/chains";
import {
  buildSpeculativeWindfall,
  serializeSpeculativeWindfall,
  SPECULATIVE_WINDFALL_PATH,
} from "../src/lib/qai/speculativeWindfall.ts";
import { LAST_VACUUM_NET_WEI } from "../src/lib/engineSelfFund.ts";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", SPECULATIVE_WINDFALL_PATH.replace(/^\//, ""));
const TETRA = join(ROOT, "public/treasure/tetra-pow.json");
const WINDFALL = join(ROOT, "public/treasure/windfall-hunt.json");
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";

function loadJson(path) {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  SPECULATIVE WINDFALL — Chronoloan Attestation Loop (CAL)       ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log("Mode: dry-run (honest phase labels)");
  console.log("137 ETH proof-ledger: NOT unlocked by this script");
  console.log("");

  if (!existsSync(TETRA)) {
    console.log("==> tetra-pow.json missing — running tetra-mine…");
    execSync("npx --yes tsx ./scripts/tetra-mine.mjs", { cwd: ROOT, stdio: "inherit" });
    console.log("");
  }

  if (!existsSync(WINDFALL)) {
    console.log("==> windfall-hunt.json missing — running windfall:hunt…");
    execSync("npx --yes tsx ./scripts/windfall-hunt.mjs", { cwd: ROOT, stdio: "inherit" });
    console.log("");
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
      transport: http(RPC, { fetchOptions: { headers: { "user-agent": "aetherion-speculative-windfall/1" } } }),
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

  const report = buildSpeculativeWindfall({
    mode: "dry-run",
    tetraTipHash: tipHash,
    aggregateDustWei,
    netRecoverableEth,
    bridgeBalanceWei,
    bridgeIsContract,
    operatorFunded,
  });

  writeFileSync(OUT, serializeSpeculativeWindfall(report));

  console.log("");
  console.log(`Verdict:       ${report.verdict}`);
  console.log(`Current phase: ${report.currentPhase} — ${report.phases.find((p) => p.phase === report.currentPhase)?.name}`);
  console.log(`MCL passes:    ${report.microCausalityLoop.passCount}`);
  console.log(`Attest root:   ${report.chronoloan.attestationRoot.slice(0, 22)}…`);
  console.log(`Unity cos(0):  ${report.oracleSeed.unityFixedPoint.cosZero}`);
  console.log("");
  console.log(`Wrote ${OUT.replace(ROOT, ".")}`);
  console.log("");
  console.log(report.honestSummary);
  console.log("");
  console.log("Phase 0 commands:");
  report.liveCommandSequence.slice(0, 6).forEach((c) => console.log(`  ${c}`));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
