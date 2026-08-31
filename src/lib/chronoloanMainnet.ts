/**
 * Chronoloan Mainnet — unified CAL orchestrator (bootstrap + autoscale + phase gates).
 *
 * REAL mainnet = broadcast only with keys + gas; real tx hashes or FAIL_CLOSED.
 * 137 ETH proof-ledger does not auto-fund; Chronoloan is attestation framework.
 */

import { weiToEth } from "./engineSelfFund";
import { CANONICAL_BOOTY_ETH, ETH_USD_ORACLE } from "./pirateTreasureFunding";
import {
  buildDeployAutoscalePlan,
  buildDeployAllWindfall,
  DEPLOY_ALL_WINDFALL_PATH,
  DEPLOY_GAS_UNITS,
  gasCostWei,
  type DeployAllWindfall,
  type DeployStepId,
} from "./deployAllWindfall";
import { buildLogExtractionPlan, LOG_DUST_MARGINAL_THRESHOLD } from "./logDustScale";
import {
  buildSpeculativeReal,
  SPECULATIVE_REAL_PATH,
  type OperationalVerdict,
  type SpeculativeRealReport,
} from "./qai/speculativeReal";
import type { WindfallPhase } from "./qai/speculativeWindfall";
import { AETHERION_DEPLOY_ARTIFACT_PATH } from "./aetherionBridge";
import {
  FOUNDER_BOOTSTRAP_PATH,
  buildFounderBootstrapCard,
  type FounderAttestation,
} from "./founderBootstrap";

export const CHRONOLOAN_MAINNET_PATH = "/treasure/chronoloan-mainnet.json";
export const MIN_OPERATOR_GAS_WEI = 100_000_000_000_000n; // 0.0001 ETH seed

export const CHRONOLOAN_HONESTY =
  "Chronoloan Attestation Loop binds micro-dust recovery to deploy preflight. No fake txs. 137 ETH proof-ledger excluded until on-chain claim succeeds.";

export type BootstrapStepId =
  | "detect-keys"
  | "windfall-hunt"
  | "log-dust-multipass"
  | "zksync-withdraw"
  | "vacuum"
  | "consolidate";

export type BootstrapStep = {
  id: BootstrapStepId;
  command: string;
  status: "pending" | "skipped" | "attempted" | "succeeded" | "failed" | "blocked";
  detail?: string;
  txHash?: string;
};

export type BootstrapResult = {
  verdict: "READY" | "FAIL_CLOSED" | "SEED_NEEDED";
  operatorWei: string;
  operatorEth: number;
  minGasWei: string;
  minGasEth: number;
  seedNeededWei: string;
  seedNeededEth: number;
  steps: BootstrapStep[];
  blockers: string[];
  note: string;
};

export type ChronoloanPhaseStatus = {
  phase: WindfallPhase | "bootstrap";
  name: string;
  verdict: string;
  txHashes: string[];
  artifact?: string;
};

export type ChronoloanMainnetReport = {
  kind: "chronoloan-mainnet";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  liveBroadcast: boolean;
  verdict: OperationalVerdict | "FAIL_CLOSED" | "BOOTSTRAP_SEED_NEEDED" | "DRY_RUN";
  honestSummary: string;
  bootstrap: BootstrapResult;
  autoscale: DeployAllWindfall["autoscale"];
  logPassCount: number;
  phases: ChronoloanPhaseStatus[];
  txHashes: string[];
  speculativeReal?: SpeculativeRealReport;
  deployAll?: DeployAllWindfall;
  founderAttestation?: FounderAttestation;
  crossRefs: {
    deployAllWindfall: typeof DEPLOY_ALL_WINDFALL_PATH;
    speculativeReal: typeof SPECULATIVE_REAL_PATH;
    aetherionBridge: typeof AETHERION_DEPLOY_ARTIFACT_PATH;
    founderBootstrap: typeof FOUNDER_BOOTSTRAP_PATH;
  };
  honesty: {
    doesNotMint137Eth: true;
    noFakeTxs: true;
    proofLedgerExcludedEth: number;
    note: typeof CHRONOLOAN_HONESTY;
  };
};

export type BootstrapInput = {
  operatorWei: bigint;
  vaultZkWei: bigint;
  aggregateDustWei: bigint;
  gasPerPassWei: bigint;
  signerPresent: boolean;
  signerIsVault: boolean;
  stepResults?: Partial<
    Record<BootstrapStepId, { status: BootstrapStep["status"]; detail?: string; txHash?: string }>
  >;
};

/** Self-seeding bootstrap sequence until operator has minimum gas or fail-closed. */
export function buildBootstrapSequence(input: BootstrapInput): BootstrapResult {
  const minGas = MIN_OPERATOR_GAS_WEI;
  const seedNeeded = input.operatorWei >= minGas ? 0n : minGas - input.operatorWei;
  const blockers: string[] = [];

  const plan = buildLogExtractionPlan({
    initialDustWei: input.aggregateDustWei,
    gasPerPassWei: input.gasPerPassWei,
  });
  const passCount = Math.max(1, plan.passes.length);

  const steps: BootstrapStep[] = [
    {
      id: "detect-keys",
      command: "loadProjectEnv + resolveBridgeKey",
      status: input.signerPresent ? "succeeded" : "blocked",
      detail: input.signerPresent ? "signer resolved" : "no TREASURE_BRIDGE_PRIVATE_KEY or Solana id.json",
    },
    {
      id: "windfall-hunt",
      command: "npm run windfall:hunt",
      status: "pending",
    },
    {
      id: "log-dust-multipass",
      command: `LOG_DUST_SCALE=1 × ${passCount} vacuum passes (marginal ln-gain ≥ ${LOG_DUST_MARGINAL_THRESHOLD})`,
      status: input.aggregateDustWei > 0n ? "pending" : "skipped",
      detail: `${passCount} passes planned`,
    },
    {
      id: "zksync-withdraw",
      command: "CLAIM_WITHDRAWAL_LIVE=1 npm run claim:withdrawal",
      status:
        input.signerIsVault && input.vaultZkWei > 0n
          ? "pending"
          : input.vaultZkWei > 0n
            ? "blocked"
            : "skipped",
      detail: input.signerIsVault ? undefined : "vault key required for zkSync dust",
    },
    {
      id: "vacuum",
      command: "VACUUM_LIVE=1 npm run vacuum:dust:once",
      status: input.operatorWei > 0n ? "pending" : "blocked",
    },
    {
      id: "consolidate",
      command: "npm run deploy:all-windfall (recovery → operator)",
      status: "pending",
    },
  ];

  for (const s of steps) {
    const res = input.stepResults?.[s.id];
    if (res) {
      s.status = res.status;
      s.detail = res.detail ?? s.detail;
      s.txHash = res.txHash;
    }
  }

  if (!input.signerPresent) {
    blockers.push("No signing key — set TREASURE_BRIDGE_PRIVATE_KEY in .env");
  }
  if (input.operatorWei < minGas) {
    blockers.push(
      `Operator needs ≥${weiToEth(minGas).toFixed(6)} ETH seed gas — short ${weiToEth(seedNeeded).toFixed(6)} ETH`,
    );
  }
  if (!input.signerIsVault && input.vaultZkWei > 0n) {
    blockers.push("Signer ≠ vault — zkSync withdraw blocked without TREASURE_BRIDGE_PRIVATE_KEY");
  }

  const anySucceeded = steps.some((s) => s.status === "succeeded");
  const verdict: BootstrapResult["verdict"] =
    input.operatorWei >= minGas
      ? anySucceeded || input.signerPresent
        ? "READY"
        : "FAIL_CLOSED"
      : "SEED_NEEDED";

  return {
    verdict,
    operatorWei: input.operatorWei.toString(),
    operatorEth: weiToEth(input.operatorWei),
    minGasWei: minGas.toString(),
    minGasEth: weiToEth(minGas),
    seedNeededWei: seedNeeded.toString(),
    seedNeededEth: weiToEth(seedNeeded),
    steps,
    blockers,
    note:
      verdict === "SEED_NEEDED"
        ? `Fail-closed: fund operator with ${weiToEth(seedNeeded).toFixed(6)} ETH (~$${(weiToEth(seedNeeded) * ETH_USD_ORACLE).toFixed(2)}) or set vault key for zkSync recovery.`
        : verdict === "READY"
          ? "Bootstrap preconditions met — recovery sequence may proceed."
          : blockers[0] ?? "Bootstrap blocked.",
  };
}

export type ChronoloanMainnetInput = {
  mode: "dry-run" | "live";
  operatorAddress: string;
  operatorL1Wei: bigint;
  vaultL1Wei: bigint;
  vaultZkWei: bigint;
  skyntL1Wei: bigint;
  vacuumStockWei: bigint;
  l1WeiPerGas: bigint;
  zkWeiPerGas: bigint;
  signerPresent: boolean;
  signerIsVault: boolean;
  signerSource: "env" | "solana_keypair" | "none";
  solanaKeypairPresent: boolean;
  bridgeHasCode: boolean;
  excalHasCode: boolean;
  netRecoverableEth: number;
  tetraTipHash?: string;
  bridgeBalanceWei?: bigint;
  bridgeIsContract?: boolean;
  bootstrapResults?: BootstrapInput["stepResults"];
  deployResults?: Parameters<typeof buildDeployAllWindfall>[0]["deployResults"];
  recoveryResults?: Parameters<typeof buildDeployAllWindfall>[0]["recoveryResults"];
  phaseExecutions?: SpeculativeRealReport["executions"];
  aetherionTxHash?: string;
  txHashes?: string[];
};

export function buildChronoloanMainnet(input: ChronoloanMainnetInput): ChronoloanMainnetReport {
  const vacuumGasWei = gasCostWei(DEPLOY_GAS_UNITS.vacuumSweep, input.l1WeiPerGas);
  const aggregateDustWei =
    input.vacuumStockWei + input.vaultZkWei + input.skyntL1Wei + input.vaultL1Wei;

  const bootstrap = buildBootstrapSequence({
    operatorWei: input.operatorL1Wei,
    vaultZkWei: input.vaultZkWei,
    aggregateDustWei,
    gasPerPassWei: vacuumGasWei,
    signerPresent: input.signerPresent,
    signerIsVault: input.signerIsVault,
    stepResults: input.bootstrapResults,
  });

  const deployAll = buildDeployAllWindfall({
    mode: input.mode,
    operatorAddress: input.operatorAddress,
    operatorL1Wei: input.operatorL1Wei,
    vaultL1Wei: input.vaultL1Wei,
    vaultZkWei: input.vaultZkWei,
    skyntL1Wei: input.skyntL1Wei,
    vacuumStockWei: input.vacuumStockWei,
    l1WeiPerGas: input.l1WeiPerGas,
    zkWeiPerGas: input.zkWeiPerGas,
    signerPresent: input.signerPresent,
    signerIsVault: input.signerIsVault,
    signerSource: input.signerSource,
    solanaKeypairPresent: input.solanaKeypairPresent,
    bridgeHasCode: input.bridgeHasCode,
    excalHasCode: input.excalHasCode,
    netRecoverableEth: input.netRecoverableEth,
    recoveryResults: input.recoveryResults,
    deployResults: input.deployResults,
  });

  const tipHash = input.tetraTipHash ?? "0x" + "0".repeat(64);
  const speculativeReal = buildSpeculativeReal({
    mode: input.mode,
    tetraTipHash: tipHash,
    aggregateDustWei,
    netRecoverableEth: input.netRecoverableEth,
    bridgeBalanceWei: input.bridgeBalanceWei ?? 0n,
    bridgeIsContract: input.bridgeIsContract ?? false,
    operatorFunded: input.operatorL1Wei > MIN_OPERATOR_GAS_WEI,
    executions: input.phaseExecutions ?? [],
  });

  const founderCard = buildFounderBootstrapCard({
    operatorL1Wei: input.operatorL1Wei,
    signerPresent: input.signerPresent,
    signerIsVault: input.signerIsVault,
    treasureKeyPresent: input.signerSource === "env",
  });

  const txHashes: string[] = [...(input.txHashes ?? [])];
  for (const s of [...deployAll.recovery, ...deployAll.deploys]) {
    if (s.txHash) txHashes.push(s.txHash);
  }
  if (input.aetherionTxHash) txHashes.push(input.aetherionTxHash);

  const phases: ChronoloanPhaseStatus[] = [
    {
      phase: "bootstrap",
      name: "Auto-bootstrap",
      verdict: bootstrap.verdict,
      txHashes: bootstrap.steps.filter((s) => s.txHash).map((s) => s.txHash!),
    },
    {
      phase: "0",
      name: "Grounded",
      verdict: deployAll.verdict,
      txHashes: deployAll.recovery.filter((s) => s.txHash).map((s) => s.txHash!),
      artifact: DEPLOY_ALL_WINDFALL_PATH,
    },
    {
      phase: "I",
      name: "Attestation",
      verdict: speculativeReal?.operationalVerdict ?? "PENDING",
      txHashes: [],
      artifact: SPECULATIVE_REAL_PATH,
    },
    {
      phase: "II",
      name: "Speculative-Real",
      verdict: speculativeReal?.operationalVerdict ?? "PENDING",
      txHashes: [],
    },
    {
      phase: "III",
      name: "Aetherion bridge",
      verdict: input.aetherionTxHash ? "BROADCAST" : "FAIL_CLOSED",
      txHashes: input.aetherionTxHash ? [input.aetherionTxHash] : [],
      artifact: AETHERION_DEPLOY_ARTIFACT_PATH,
    },
  ];

  const liveBroadcast = input.mode === "live" && txHashes.length > 0;
  let verdict: ChronoloanMainnetReport["verdict"] =
    input.mode === "dry-run" ? "DRY_RUN" : speculativeReal?.operationalVerdict ?? "FAIL_CLOSED";

  if (bootstrap.verdict === "SEED_NEEDED" && input.mode === "live") {
    verdict = "BOOTSTRAP_SEED_NEEDED";
  } else if (input.mode === "live" && txHashes.length === 0) {
    verdict = "FAIL_CLOSED";
  }

  const honestSummary =
    input.mode === "dry-run"
      ? `Dry-run CAL: bootstrap ${bootstrap.verdict}, ${deployAll.autoscale.extractionPasses} log-dust passes, deploy batch ${deployAll.autoscale.deployBatchSize}. 137 ETH excluded.`
      : liveBroadcast
        ? `Live CAL partial: ${txHashes.length} tx hash(es). ${speculativeReal?.honestSummary ?? deployAll.honestSummary}`
        : `Fail-closed: ${bootstrap.blockers[0] ?? "no broadcasts"}. ${CHRONOLOAN_HONESTY}`;

  return {
    kind: "chronoloan-mainnet",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    mode: input.mode,
    liveBroadcast,
    verdict,
    honestSummary,
    bootstrap,
    autoscale: deployAll.autoscale,
    logPassCount: deployAll.autoscale.extractionPasses,
    phases,
    txHashes: [...new Set(txHashes)],
    speculativeReal,
    deployAll,
    founderAttestation: founderCard.attestation,
    crossRefs: {
      deployAllWindfall: DEPLOY_ALL_WINDFALL_PATH,
      speculativeReal: SPECULATIVE_REAL_PATH,
      aetherionBridge: AETHERION_DEPLOY_ARTIFACT_PATH,
      founderBootstrap: FOUNDER_BOOTSTRAP_PATH,
    },
    honesty: {
      doesNotMint137Eth: true,
      noFakeTxs: true,
      proofLedgerExcludedEth: CANONICAL_BOOTY_ETH,
      note: CHRONOLOAN_HONESTY,
    },
  };
}

export function serializeChronoloanMainnet(report: ChronoloanMainnetReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

export { buildDeployAutoscalePlan, type DeployStepId };
