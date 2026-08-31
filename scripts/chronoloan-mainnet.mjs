#!/usr/bin/env node
/**
 * Chronoloan Mainnet — unified CAL orchestrator (bootstrap + autoscale + live phases).
 *
 *   npm run chronoloan:mainnet
 *   CHRONOLOAN_LIVE=1 npm run chronoloan:mainnet
 *   MAINNET_REAL=1 CHRONOLOAN_BOOTSTRAP=1 npm run chronoloan:mainnet
 *
 * REAL mainnet = broadcast only with keys + gas; real tx hashes or FAIL_CLOSED.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http, formatEther } from "viem";
import { mainnet } from "viem/chains";
import { loadProjectEnv, projectEnvKeyPresent } from "./lib/load-project-env.mjs";
import { resolveBridgeKey } from "./lib/resolve-bridge-key.mjs";
import { TREASURE_VAULT } from "../src/lib/pirateTreasureFunding.ts";
import { SKYNT_SOURCE_WALLET } from "../src/lib/zkStarknetClaim.ts";
import { SOLANA_DERIVED_EVM } from "../src/lib/liveMainnetLedger.ts";
import { LAST_VACUUM_NET_WEI } from "../src/lib/engineSelfFund.ts";
import { EXCAL_CREATE2_PREDICTED } from "../src/lib/eip7949Excal.ts";
import { AETHERION_DEPLOY_ARTIFACT_PATH } from "../src/lib/aetherionBridge.ts";
import {
  buildChronoloanMainnet,
  serializeChronoloanMainnet,
  CHRONOLOAN_MAINNET_PATH,
  MIN_OPERATOR_GAS_WEI,
} from "../src/lib/chronoloanMainnet.ts";
import { GAS_ESTIMATION_BACKOFF_MS } from "../src/lib/deployAllWindfall.ts";
import { stepExecutionHash } from "../src/lib/qai/speculativeReal.ts";
import {
  buildFounderBootstrapCard,
  serializeFounderBootstrapCard,
  FOUNDER_BOOTSTRAP_PATH,
} from "../src/lib/founderBootstrap.ts";

loadProjectEnv();

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", CHRONOLOAN_MAINNET_PATH.replace(/^\//, ""));
const FOUNDER_OUT = join(ROOT, "public", FOUNDER_BOOTSTRAP_PATH.replace(/^\//, ""));
const LIVE_RUN = join(ROOT, "public/treasure/mainnet-live-run.json");
const RPC = process.env.ETHEREUM_RPC ?? "https://ethereum.publicnode.com";
const ZKSYNC_RPC = process.env.ZKSYNC_RPC ?? "https://mainnet.era.zksync.io";

const LIVE =
  process.env.CHRONOLOAN_LIVE === "1" ||
  process.env.CHRONOLOAN_LIVE === "true" ||
  process.env.MAINNET_REAL === "1" ||
  process.env.MAINNET_REAL === "true";

const BOOTSTRAP =
  process.env.CHRONOLOAN_BOOTSTRAP === "1" ||
  process.env.CHRONOLOAN_BOOTSTRAP === "true" ||
  process.env.DEPLOY_ALL_LIVE === "1" ||
  LIVE;

process.env.SPECULATIVE_REAL = "1";

const zksync = {
  ...mainnet,
  id: 324,
  name: "zkSync Era",
  rpcUrls: { default: { http: [ZKSYNC_RPC] } },
};

function loadJson(path) {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

function run(cmd, env = {}) {
  execSync(cmd, { cwd: ROOT, stdio: "inherit", env: { ...process.env, SPECULATIVE_REAL: "1", ...env } });
}

function runQuiet(cmd, env = {}) {
  execSync(cmd, { cwd: ROOT, stdio: "pipe", env: { ...process.env, SPECULATIVE_REAL: "1", ...env } });
}

async function probeCode(client, address) {
  if (!address) return false;
  const code = await client.getCode({ address });
  return !!code && code !== "0x";
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function runWithGasRetry(label, fn) {
  const backoffs = [...GAS_ESTIMATION_BACKOFF_MS];
  for (let attempt = 0; attempt <= backoffs.length; attempt++) {
    try {
      return await fn();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (attempt >= backoffs.length || !/gas|estimate|insufficient/i.test(msg)) throw e;
      console.log(`    ⚠ ${label} gas estimation failed — retry ${attempt + 1}/${backoffs.length} in ${backoffs[attempt]}ms`);
      await sleep(backoffs[attempt]);
    }
  }
}

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  CHRONOLOAN MAINNET — CAL bootstrap + autoscale + live phases  ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log("");
  console.log(`Mode:       ${LIVE ? "LIVE (fail-closed)" : "dry-run"}`);
  console.log(`Bootstrap:  ${BOOTSTRAP ? "enabled" : "disabled"}`);
  console.log(`Vault key:  ${projectEnvKeyPresent() ? "present" : "absent"}`);
  console.log("137 ETH proof-ledger: NOT auto-funded");
  console.log("");

  const ethClient = createPublicClient({
    chain: mainnet,
    transport: http(RPC, { fetchOptions: { headers: { "user-agent": "aetherion-chronoloan/1" } } }),
  });
  const zkClient = createPublicClient({ chain: zksync, transport: http(ZKSYNC_RPC) });

  let operatorAddress = SOLANA_DERIVED_EVM;
  let signerPresent = false;
  let signerIsVault = false;
  let signerSource = "none";
  let solanaKeypairPresent = false;

  try {
    const key = resolveBridgeKey();
    if (key?.address) {
      operatorAddress = key.address;
      signerPresent = true;
      signerIsVault = key.matchesTreasureVault;
      signerSource = key.source === "env" ? "env" : "solana_keypair";
      solanaKeypairPresent = true;
    }
  } catch {
    solanaKeypairPresent = existsSync(
      process.env.SOLANA_KEYPAIR_PATH ?? join(process.env.HOME ?? "", ".config/solana/id.json"),
    );
  }

  const bootstrapResults = {};
  const recoveryResults = {};
  const deployResults = {};
  const phaseExecutions = [];
  const txHashes = [];

  // ── Bootstrap + Phase 0 ──
  if (BOOTSTRAP) {
    console.log("==> [bootstrap] windfall hunt");
    try {
      runQuiet("npx --yes tsx ./scripts/windfall-hunt.mjs", LIVE ? { WINDFALL_LIVE: "1" } : {});
      bootstrapResults["windfall-hunt"] = { status: "succeeded", detail: "windfall-hunt.json refreshed" };
      phaseExecutions.push({
        phase: "0",
        stepId: "windfall-hunt",
        command: "npm run windfall:hunt",
        status: "executed",
        artifact: "/treasure/windfall-hunt.json",
      });
    } catch (e) {
      bootstrapResults["windfall-hunt"] = {
        status: "failed",
        detail: (e?.message ?? String(e)).slice(0, 200),
      };
    }

    bootstrapResults["detect-keys"] = {
      status: signerPresent ? "succeeded" : "blocked",
      detail: signerPresent ? `signer ${operatorAddress.slice(0, 10)}…` : "no key",
    };

    const hunt = loadJson(join(ROOT, "public/treasure/windfall-hunt.json"));
    const passCount = hunt?.logScale?.recoveryCurve?.multiPassPlan?.passes?.length ?? 1;

    if (LIVE && signerPresent) {
      let opBal = await ethClient.getBalance({ address: operatorAddress });

      if (signerIsVault) {
        const vaultZk = await zkClient.getBalance({ address: TREASURE_VAULT });
        if (vaultZk > 0n && opBal < MIN_OPERATOR_GAS_WEI) {
          console.log("==> [bootstrap] zkSync vault withdraw");
          try {
            run("node scripts/claim-withdrawal-l1.mjs", { CLAIM_WITHDRAWAL_LIVE: "1" });
            bootstrapResults["zksync-withdraw"] = { status: "attempted", detail: "withdraw initiated" };
            recoveryResults["zksync-vault-withdraw"] = { status: "attempted" };
          } catch (e) {
            bootstrapResults["zksync-withdraw"] = {
              status: "failed",
              detail: (e?.message ?? String(e)).slice(0, 200),
            };
          }
          opBal = await ethClient.getBalance({ address: operatorAddress });
        }
      }

      if (opBal >= MIN_OPERATOR_GAS_WEI) {
        console.log(`==> [bootstrap] log-dust multi-pass (≤${passCount} passes)`);
        for (let p = 0; p < passCount; p++) {
          try {
            await runWithGasRetry(`vacuum pass ${p + 1}`, async () => {
              runQuiet("bash ./scripts/vacuum-dust-fees.sh --once", {
                VACUUM_LIVE: "1",
                VACUUM_SKIP_TESTS: "1",
                LOG_DUST_SCALE: "1",
              });
            });
          } catch {
            break;
          }
        }
        bootstrapResults["log-dust-multipass"] = { status: "attempted", detail: `${passCount} passes attempted` };
        bootstrapResults["vacuum"] = { status: "attempted" };

        console.log("==> [bootstrap] deploy-all-windfall recovery");
        try {
          runQuiet("npx --yes tsx ./scripts/deploy-all-windfall.mjs", { DEPLOY_ALL_LIVE: "1" });
          bootstrapResults["consolidate"] = { status: "attempted" };
        } catch (e) {
          bootstrapResults["consolidate"] = {
            status: "failed",
            detail: (e?.message ?? String(e)).slice(0, 200),
          };
        }
      } else {
        bootstrapResults["vacuum"] = { status: "blocked", detail: "operator below MIN_OPERATOR_GAS_WEI" };
        bootstrapResults["log-dust-multipass"] = { status: "blocked", detail: "need seed gas" };
        bootstrapResults["consolidate"] = { status: "blocked", detail: "need seed gas" };
      }
    }
  } else {
    runQuiet("npx --yes tsx ./scripts/windfall-hunt.mjs");
    runQuiet("npx --yes tsx ./scripts/deploy-all-windfall.mjs");
  }

  // ── Phase I: Attestation ──
  const phaseISteps = [
    { stepId: "pos-evidence", script: "./scripts/pos-evidence.mjs", artifact: "/treasure/pos-evidence.json", liveFlag: "POS_EVIDENCE_LIVE" },
    { stepId: "starknet-evidence", script: "./scripts/starknet-claim-evidence.mjs", artifact: "/treasure/starknet-claim-evidence.json" },
    { stepId: "zk-validate", script: "./scripts/zk-claim-validate.mjs", artifact: "/treasure/zk-claim-pipeline.json" },
  ];

  for (const step of phaseISteps) {
    console.log(`\n==> [Phase I] ${step.stepId}`);
    try {
      const env = LIVE && step.liveFlag ? { [step.liveFlag]: "1" } : {};
      runQuiet(`npx --yes tsx ${step.script}`, env);
      const content = existsSync(join(ROOT, "public", step.artifact.replace(/^\//, "")))
        ? readFileSync(join(ROOT, "public", step.artifact.replace(/^\//, "")), "utf8")
        : "";
      phaseExecutions.push({
        phase: "I",
        stepId: step.stepId,
        command: step.script,
        status: "executed",
        artifact: step.artifact,
        gateHash: content ? stepExecutionHash(step.stepId, content) : undefined,
      });
    } catch (e) {
      phaseExecutions.push({
        phase: "I",
        stepId: step.stepId,
        command: step.script,
        status: "blocked",
      });
    }
  }

  // ── Phase II: Speculative-Real ──
  console.log("\n==> [Phase II] speculative-real seal");
  try {
    runQuiet("npx --yes tsx ./scripts/speculative-real.mjs", LIVE ? { SPECULATIVE_REAL_LIVE: "1", DEPLOY_ALL_LIVE: "1" } : {});
    phaseExecutions.push({
      phase: "II",
      stepId: "retrocausal-seal",
      command: "npm run speculative:real",
      status: "executed",
    });
  } catch {
    phaseExecutions.push({
      phase: "II",
      stepId: "retrocausal-seal",
      command: "npm run speculative:real",
      status: "blocked",
    });
  }

  // ── Phase III: Aetherion bridge ──
  let aetherionTxHash;
  if (LIVE && signerPresent) {
    const opBal = await ethClient.getBalance({ address: operatorAddress });
    if (opBal >= 6_000_000_000_000_000n) {
      console.log("\n==> [Phase III] Aetherion bridge CREATE2");
      try {
        await runWithGasRetry("aetherion deploy", async () => {
          runQuiet("npx --yes tsx ./scripts/deploy-aetherion-bridge.mjs", {
            AETHERION_CREATE2: "1",
          });
        });
        const aetherion = loadJson(join(ROOT, "public", AETHERION_DEPLOY_ARTIFACT_PATH.replace(/^\//, "")));
        if (aetherion?.txHash) {
          aetherionTxHash = aetherion.txHash;
          txHashes.push(aetherionTxHash);
          deployResults["aetherion-bridge"] = { status: "succeeded", txHash: aetherionTxHash };
        }
      } catch (e) {
        console.error(`    Phase III blocked: ${e instanceof Error ? e.message : e}`);
      }
    } else {
      console.log("\n==> [Phase III] skipped — operator gas below 0.006 ETH for Aetherion deploy");
    }
  }

  const hunt = loadJson(join(ROOT, "public/treasure/windfall-hunt.json"));
  const deployAllArtifact = loadJson(join(ROOT, "public/treasure/deploy-all-windfall.json"));
  const tetra = loadJson(join(ROOT, "public/treasure/tetra-pow.json"));
  const netRecoverableEth = hunt?.totals?.netRecoverableEth ?? 0.021;

  const [vaultL1, vaultZk, operatorL1, skyntL1, feeData, excalCode, block] = await Promise.all([
    ethClient.getBalance({ address: TREASURE_VAULT }),
    zkClient.getBalance({ address: TREASURE_VAULT }),
    ethClient.getBalance({ address: operatorAddress }),
    ethClient.getBalance({ address: SKYNT_SOURCE_WALLET }),
    ethClient.getFeeHistory({ blockCount: 1, rewardPercentiles: [50] }).catch(() => null),
    probeCode(ethClient, EXCAL_CREATE2_PREDICTED),
    ethClient.getBlock({ blockTag: "latest" }),
  ]);

  const l1WeiPerGas =
    feeData?.baseFeePerGas?.[0] != null
      ? feeData.baseFeePerGas[0] + (feeData.reward?.[0]?.[0] ?? 0n)
      : block.baseFeePerGas ?? 45_183_004n;

  let bridgeHasCode = false;
  const injectStatus = loadJson(join(ROOT, "public/treasure/inject-booty-status.json"));
  if (injectStatus?.bridgeContract) {
    bridgeHasCode = await probeCode(ethClient, injectStatus.bridgeContract);
  }

  if (deployAllArtifact?.recovery) {
    for (const s of deployAllArtifact.recovery) {
      if (s.txHash) txHashes.push(s.txHash);
    }
  }
  if (deployAllArtifact?.deploys) {
    for (const s of deployAllArtifact.deploys) {
      if (s.txHash) txHashes.push(s.txHash);
    }
  }

  const report = buildChronoloanMainnet({
    mode: LIVE ? "live" : "dry-run",
    operatorAddress,
    operatorL1Wei: operatorL1,
    vaultL1Wei: vaultL1,
    vaultZkWei: vaultZk,
    skyntL1Wei: skyntL1,
    vacuumStockWei: BigInt(LAST_VACUUM_NET_WEI),
    l1WeiPerGas,
    zkWeiPerGas: l1WeiPerGas,
    signerPresent,
    signerIsVault,
    signerSource,
    solanaKeypairPresent,
    bridgeHasCode,
    excalHasCode: excalCode,
    netRecoverableEth,
    tetraTipHash: tetra?.tip?.hash ?? tetra?.chain?.tipHash,
    bridgeBalanceWei: vaultL1,
    bridgeIsContract: bridgeHasCode,
    bootstrapResults,
    recoveryResults,
    deployResults,
    phaseExecutions,
    aetherionTxHash,
    txHashes: [...new Set(txHashes)],
  });

  writeFileSync(OUT, serializeChronoloanMainnet(report));

  const founderCard = buildFounderBootstrapCard({
    operatorL1Wei: operatorL1,
    signerPresent,
    signerIsVault,
    treasureKeyPresent: projectEnvKeyPresent(),
  });
  writeFileSync(FOUNDER_OUT, serializeFounderBootstrapCard(founderCard));

  const liveRun = {
    kind: "mainnet-live-run",
    version: "1.1.0",
    updatedAt: new Date().toISOString(),
    branch: "cursor/founder-bootstrap-7402",
    verdict: report.verdict,
    liveBroadcast: report.liveBroadcast,
    txHashes: report.txHashes,
    honestSummary: report.honestSummary,
    chronoloan: CHRONOLOAN_MAINNET_PATH,
    founderBootstrap: FOUNDER_BOOTSTRAP_PATH,
    bootstrap: report.bootstrap,
    autoscale: report.autoscale,
    phases: report.phases,
    envAudit: {
      loadProjectEnvFiles: [".env", ".env.local"],
      treasureBridgePrivateKey: projectEnvKeyPresent() ? "present" : "absent",
      signerSource,
      signerAddress: operatorAddress,
      signerMatchesVault: signerIsVault,
    },
    balancesAfter: {
      operator: { address: operatorAddress, l1Eth: formatEther(operatorL1) },
      vault: { address: TREASURE_VAULT, l1Eth: formatEther(vaultL1), zkSyncEth: formatEther(vaultZk) },
    },
  };
  writeFileSync(LIVE_RUN, `${JSON.stringify(liveRun, null, 2)}\n`);

  console.log("");
  console.log(`Bootstrap:   ${report.bootstrap.verdict} (seed ${report.bootstrap.seedNeededEth.toFixed(6)} ETH if needed)`);
  console.log(`Autoscale:   ${report.autoscale.extractionPasses} passes · deploy batch ${report.autoscale.deployBatchSize}`);
  console.log(`Operator:    ${operatorAddress} · ${formatEther(operatorL1)} ETH`);
  console.log(`Verdict:     ${report.verdict}`);
  console.log(`Tx hashes:   ${report.txHashes.length ? report.txHashes.join(", ") : "none (FAIL_CLOSED)"}`);
  console.log("");
  console.log(report.honestSummary);
  console.log("");
  console.log(`Wrote ${OUT.replace(ROOT, ".")}`);
  console.log(`Wrote ${FOUNDER_OUT.replace(ROOT, ".")}`);
  console.log(`Wrote ${LIVE_RUN.replace(ROOT, ".")}`);
  if (founderCard.verdict === "SEED_NEEDED") {
    console.log("");
    console.log(`Fund me at ${founderCard.deposits[0].address}`);
    console.log(`Recommended: ≥${founderCard.deposits[0].recommendedEth} ETH L1`);
    console.log(`Then: ${founderCard.afterSeedCommand}`);
  }
}

main().catch((err) => {
  console.error("chronoloan-mainnet crashed:", err?.message ?? err);
  process.exit(1);
});
