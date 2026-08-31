/**
 * Deploy-all-windfall — chains micro-recovery → operator consolidate → deploy queue.
 *
 * ~0.021 ETH net recoverable (~$52) is NOT 137 ETH. Fail-closed without keys/gas.
 */

import {
  CANONICAL_BOOTY_ETH,
  ETH_USD_ORACLE,
  MAINNET_MIN_PROGRAM_SOL,
  SOL_USD_ORACLE,
  TREASURE_VAULT,
} from "./pirateTreasureFunding";
import { ENGINE_GAS, FALLBACK_L1_WEI_PER_GAS, LAST_VACUUM_NET_WEI, weiToEth } from "./engineSelfFund";
import { EXCAL_CREATE2_PREDICTED } from "./eip7949Excal";
import { predictSphinxBridgeAddress, SPHINX_BOOTY_BRIDGE_BYTECODE_PATH } from "./bootyInject";
import { SOLANA_DERIVED_EVM } from "./liveMainnetLedger";
import { WINDFALL_HUNT_PATH } from "./windfallHunt";
import { SPENDABILITY_PLAYBOOK_PATH } from "./qai/spendabilityPlaybook";
import {
  buildLogScaleSection,
  LOG_DUST_MARGINAL_THRESHOLD,
  type LogScaleSection,
} from "./logDustScale";

export const DEPLOY_ALL_WINDFALL_PATH = "/treasure/deploy-all-windfall.json";

export const DEPLOY_ALL_HONESTY =
  "~$52 net (~0.021 ETH) funds L1 deploys once gas exists — not 137 ETH. Solana needs ≥5 SOL separately. No fake txs.";

export type DeployAllVerdict =
  | "DEPLOYED_PARTIAL"
  | "FAIL_CLOSED"
  | "BUDGET_INSUFFICIENT"
  | "DRY_RUN";

export type RecoveryStepId =
  | "vacuum-one-shot"
  | "skynt-l1-consolidate"
  | "zksync-vault-withdraw"
  | "vault-l1-dust";

export type DeployStepId =
  | "sphinx-bridge"
  | "excal-create2"
  | "solana-fair-lattice"
  | "umbrella-create2";

export type OrchestratorStep = {
  id: RecoveryStepId | DeployStepId;
  phase: "recovery" | "deploy";
  title: string;
  command: string;
  liveFlag?: string;
  gasEstimateWei: string;
  gasEstimateEth: number;
  gasEstimateUsd: number;
  recoverableNetWei?: string;
  recoverableNetEth?: number;
  status: "pending" | "skipped" | "attempted" | "succeeded" | "failed" | "blocked";
  blockers: string[];
  txHash?: string;
  detail?: string;
};

export type DeployAutoscalePlan = {
  extractionPasses: number;
  marginalThreshold: number;
  deployBatchSize: number;
  deployStepsIncluded: DeployStepId[];
  gasEstimationRetries: { maxAttempts: number; backoffMs: number[] };
  operatorGasWei: string;
  availableForDeployWei: string;
  note: string;
};

export const GAS_ESTIMATION_BACKOFF_MS = [4_000, 8_000, 16_000, 32_000] as const;

/** Scale deploy batch from operator gas; optional umbrella when budget allows. */
export function buildDeployAutoscalePlan(input: {
  operatorL1Wei: bigint;
  l1WeiPerGas: bigint;
  extractionPasses: number;
  bridgeHasCode: boolean;
  excalHasCode: boolean;
  includeUmbrella?: boolean;
}): DeployAutoscalePlan {
  const bridgeGas = gasCostWei(DEPLOY_GAS_UNITS.bridgeDeploy, input.l1WeiPerGas);
  const excalGas = gasCostWei(DEPLOY_GAS_UNITS.excalCreate2, input.l1WeiPerGas);
  const umbrellaGas = gasCostWei(DEPLOY_GAS_UNITS.umbrellaDeploy, input.l1WeiPerGas);

  const candidates: { id: DeployStepId; gas: bigint }[] = [];
  if (!input.bridgeHasCode) candidates.push({ id: "sphinx-bridge", gas: bridgeGas });
  if (!input.excalHasCode) candidates.push({ id: "excal-create2", gas: excalGas });
  if (input.includeUmbrella) candidates.push({ id: "umbrella-create2", gas: umbrellaGas });

  let remaining = input.operatorL1Wei;
  const included: DeployStepId[] = [];
  for (const c of candidates) {
    if (remaining >= c.gas) {
      included.push(c.id);
      remaining -= c.gas;
    }
  }

  return {
    extractionPasses: input.extractionPasses,
    marginalThreshold: LOG_DUST_MARGINAL_THRESHOLD,
    deployBatchSize: included.length,
    deployStepsIncluded: included,
    gasEstimationRetries: {
      maxAttempts: GAS_ESTIMATION_BACKOFF_MS.length + 1,
      backoffMs: [...GAS_ESTIMATION_BACKOFF_MS],
    },
    operatorGasWei: input.operatorL1Wei.toString(),
    availableForDeployWei: remaining.toString(),
    note:
      included.length === candidates.length
        ? `Batch ${included.length}/${candidates.length} L1 deploys fit operator gas — umbrella ${input.includeUmbrella ? "included" : "excluded"}.`
        : `Batch ${included.length}/${candidates.length} — need more operator gas for full queue. ${input.extractionPasses} log-dust passes planned.`,
  };
}

export type DeployAllBudget = {
  netRecoverableEth: number;
  netRecoverableUsd: number;
  totalDeployGasEth: number;
  totalDeployGasUsd: number;
  totalRecoveryGasEth: number;
  totalRecoveryGasUsd: number;
  combinedGasEth: number;
  combinedGasUsd: number;
  surplusEth: number;
  surplusUsd: number;
  coversAllL1Deploys: boolean;
  coversSolanaDeploy: boolean;
  solanaMinSol: number;
  solanaMinUsd: number;
  l1WeiPerGas: string;
  note: string;
};

export type DeployAllCredentials = {
  operatorAddress: string;
  operatorL1Wei: string;
  vaultKeyPresent: boolean;
  solanaKeypairPresent: boolean;
  signerSource: "env" | "solana_keypair" | "none";
  signerIsVault: boolean;
  canBroadcastL1: boolean;
};

export type DeployAllWindfall = {
  kind: "deploy-all-windfall";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  verdict: DeployAllVerdict;
  honestSummary: string;
  credentials: DeployAllCredentials;
  budget: DeployAllBudget;
  recovery: OrchestratorStep[];
  deploys: OrchestratorStep[];
  liveCommandSequence: string[];
  blockers: string[];
  crossRefs: {
    windfallHunt: typeof WINDFALL_HUNT_PATH;
    spendability: typeof SPENDABILITY_PLAYBOOK_PATH;
    injectBooty: "/treasure/inject-booty-status.json";
    excal: "/treasure/eip7949-excal.json";
    mainnetOperator: "/treasure/mainnet-operator-status.json";
  };
  logScale: LogScaleSection;
  autoscale: DeployAutoscalePlan;
  honesty: {
    failClosed: true;
    doesNotMint137Eth: true;
    proofLedgerExcludedEth: number;
    note: typeof DEPLOY_ALL_HONESTY;
  };
};

/** Gas units — live probes may refine cost wei. */
export const DEPLOY_GAS_UNITS = {
  bridgeDeploy: 2_500_000n,
  excalCreate2: 1_800_000n,
  umbrellaDeploy: 1_200_000n,
  vacuumSweep: ENGINE_GAS.l1Transfer,
  skyntConsolidate: ENGINE_GAS.l1Transfer,
  zkWithdrawL2: ENGINE_GAS.zkWithdraw,
  zkWithdrawL1Finalize: ENGINE_GAS.zkWithdrawL1Finalize,
} as const;

export function gasCostWei(units: bigint, weiPerGas: bigint): bigint {
  return units * weiPerGas;
}

export function ethUsd(eth: number, ethUsdRate = ETH_USD_ORACLE): number {
  return eth * ethUsdRate;
}

export type DeployAllInput = {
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
  signerSource: DeployAllCredentials["signerSource"];
  solanaKeypairPresent: boolean;
  bridgeHasCode: boolean;
  excalHasCode: boolean;
  bridgePredicted?: string | null;
  netRecoverableEth: number;
  recoveryResults?: Partial<Record<RecoveryStepId, { status: OrchestratorStep["status"]; txHash?: string; detail?: string }>>;
  deployResults?: Partial<Record<DeployStepId, { status: OrchestratorStep["status"]; txHash?: string; detail?: string }>>;
};

function stepGas(units: bigint, weiPerGas: bigint): { wei: bigint; eth: number; usd: number } {
  const wei = gasCostWei(units, weiPerGas);
  const eth = weiToEth(wei);
  return { wei, eth, usd: ethUsd(eth) };
}

export function buildDeployAllWindfall(input: DeployAllInput): DeployAllWindfall {
  const blockers: string[] = [];
  const canBroadcastL1 = input.signerPresent && input.operatorL1Wei > 0n;

  if (!input.signerPresent) {
    blockers.push("No signing key — set TREASURE_BRIDGE_PRIVATE_KEY or Solana id.json");
  }
  if (input.operatorL1Wei === 0n) {
    blockers.push(`Operator ${input.operatorAddress} has 0 ETH on L1 — need seed gas or recovery first`);
  }
  if (!input.signerIsVault && input.vaultZkWei > 0n) {
    blockers.push("Signer is not vault — set TREASURE_BRIDGE_PRIVATE_KEY to vault EOA for zkSync dust");
  }

  const vacuumGas = stepGas(DEPLOY_GAS_UNITS.vacuumSweep, input.l1WeiPerGas);
  const skyntGas = stepGas(DEPLOY_GAS_UNITS.skyntConsolidate, input.l1WeiPerGas);
  const zkGas = stepGas(
    DEPLOY_GAS_UNITS.zkWithdrawL2,
    input.zkWeiPerGas,
  );
  const zkFinalize = stepGas(DEPLOY_GAS_UNITS.zkWithdrawL1Finalize, input.l1WeiPerGas);
  const zkTotalGasEth = weiToEth(zkGas.wei) + weiToEth(zkFinalize.wei);

  const recovery: OrchestratorStep[] = [
    {
      id: "vacuum-one-shot",
      phase: "recovery",
      title: "Vacuum leftover stock (one-shot)",
      command: "VACUUM_LIVE=1 npm run vacuum:dust:once",
      liveFlag: "VACUUM_LIVE=1",
      gasEstimateWei: vacuumGas.wei.toString(),
      gasEstimateEth: vacuumGas.eth,
      gasEstimateUsd: vacuumGas.usd,
      recoverableNetWei: input.vacuumStockWei.toString(),
      recoverableNetEth: weiToEth(input.vacuumStockWei),
      status: "pending",
      blockers: [],
    },
    {
      id: "zksync-vault-withdraw",
      phase: "recovery",
      title: "zkSync vault dust → L1 finalize",
      command: "CLAIM_WITHDRAWAL_LIVE=1 npm run claim:withdrawal",
      liveFlag: "CLAIM_WITHDRAWAL_LIVE=1",
      gasEstimateWei: (zkGas.wei + zkFinalize.wei).toString(),
      gasEstimateEth: zkTotalGasEth,
      gasEstimateUsd: ethUsd(zkTotalGasEth),
      recoverableNetWei: input.vaultZkWei.toString(),
      recoverableNetEth: weiToEth(input.vaultZkWei),
      status: "pending",
      blockers: [],
    },
    {
      id: "skynt-l1-consolidate",
      phase: "recovery",
      title: "SKYNT portfolio L1 micro-consolidate",
      command: "VACUUM_LIVE=1 npm run vacuum:dust:once",
      liveFlag: "VACUUM_LIVE=1",
      gasEstimateWei: skyntGas.wei.toString(),
      gasEstimateEth: skyntGas.eth,
      gasEstimateUsd: skyntGas.usd,
      recoverableNetWei: input.skyntL1Wei.toString(),
      recoverableNetEth: weiToEth(input.skyntL1Wei),
      status: "pending",
      blockers: [],
    },
    {
      id: "vault-l1-dust",
      phase: "recovery",
      title: "Vault L1 micro-dust",
      command: "npm run ledger:live",
      gasEstimateWei: vacuumGas.wei.toString(),
      gasEstimateEth: vacuumGas.eth,
      gasEstimateUsd: vacuumGas.usd,
      recoverableNetWei: input.vaultL1Wei.toString(),
      recoverableNetEth: weiToEth(input.vaultL1Wei),
      status: "pending",
      blockers: [],
    },
  ];

  for (const r of recovery) {
    const res = input.recoveryResults?.[r.id as RecoveryStepId];
    if (res) {
      r.status = res.status;
      r.txHash = res.txHash;
      r.detail = res.detail;
    } else if (r.id === "vacuum-one-shot") {
      if (input.operatorL1Wei < BigInt(vacuumGas.wei)) {
        r.status = "blocked";
        r.blockers.push("Operator lacks seed gas for vacuum sweep");
      } else if (input.vacuumStockWei <= 0n) {
        r.status = "skipped";
        r.blockers.push("Vacuum stock empty");
      }
    } else if (r.id === "zksync-vault-withdraw") {
      if (!input.signerIsVault) {
        r.status = "blocked";
        r.blockers.push("Vault key required for zkSync withdraw");
      } else if (input.vaultZkWei <= zkGas.wei + zkFinalize.wei) {
        r.status = "skipped";
        r.blockers.push("Vault zkSync balance below gas");
      }
    } else if (r.id === "skynt-l1-consolidate") {
      if (input.skyntL1Wei <= skyntGas.wei) {
        r.status = "skipped";
        r.blockers.push("SKYNT dust below gas");
      } else if (input.operatorL1Wei < skyntGas.wei) {
        r.status = "blocked";
        r.blockers.push("Operator lacks seed gas");
      }
    } else if (r.id === "vault-l1-dust") {
      if (input.vaultL1Wei <= vacuumGas.wei) {
        r.status = "skipped";
        r.blockers.push("Vault L1 dust below gas");
      } else if (!input.signerIsVault) {
        r.status = "blocked";
        r.blockers.push("Vault key required");
      }
    }
  }

  const bridgeGas = stepGas(DEPLOY_GAS_UNITS.bridgeDeploy, input.l1WeiPerGas);
  const excalGas = stepGas(DEPLOY_GAS_UNITS.excalCreate2, input.l1WeiPerGas);

  const deploys: OrchestratorStep[] = [
    {
      id: "sphinx-bridge",
      phase: "deploy",
      title: "SphinxBootyBridge (inject:booty)",
      command: "INJECT_LIVE=1 npm run inject:booty",
      liveFlag: "INJECT_LIVE=1",
      gasEstimateWei: bridgeGas.wei.toString(),
      gasEstimateEth: bridgeGas.eth,
      gasEstimateUsd: bridgeGas.usd,
      status: "pending",
      blockers: [],
    },
    {
      id: "excal-create2",
      phase: "deploy",
      title: "EXCAL CREATE2 (CamelotScavenger)",
      command: "EXCAL_LIVE=1 npm run excal:create2",
      liveFlag: "EXCAL_LIVE=1",
      gasEstimateWei: excalGas.wei.toString(),
      gasEstimateEth: excalGas.eth,
      gasEstimateUsd: excalGas.usd,
      status: "pending",
      blockers: [],
    },
    {
      id: "solana-fair-lattice",
      phase: "deploy",
      title: "Solana fair_lattice mainnet",
      command: "CLUSTER=mainnet-beta npm run solana:deploy",
      gasEstimateWei: "0",
      gasEstimateEth: 0,
      gasEstimateUsd: MAINNET_MIN_PROGRAM_SOL * SOL_USD_ORACLE,
      status: "pending",
      blockers: [],
    },
    {
      id: "umbrella-create2",
      phase: "deploy",
      title: "Umbrella backstop CREATE2 (optional)",
      command: "UMBRELLA_LIVE=1 npm run umbrella:deploy",
      liveFlag: "UMBRELLA_LIVE=1",
      gasEstimateWei: stepGas(DEPLOY_GAS_UNITS.umbrellaDeploy, input.l1WeiPerGas).wei.toString(),
      gasEstimateEth: stepGas(DEPLOY_GAS_UNITS.umbrellaDeploy, input.l1WeiPerGas).eth,
      gasEstimateUsd: stepGas(DEPLOY_GAS_UNITS.umbrellaDeploy, input.l1WeiPerGas).usd,
      status: "pending",
      blockers: [],
    },
  ];

  for (const d of deploys) {
    const res = input.deployResults?.[d.id as DeployStepId];
    if (res) {
      d.status = res.status;
      d.txHash = res.txHash;
      d.detail = res.detail;
      continue;
    }
    if (d.id === "sphinx-bridge") {
      if (input.bridgeHasCode) {
        d.status = "skipped";
        d.blockers.push("Bridge already deployed");
      } else if (!canBroadcastL1 || input.operatorL1Wei < bridgeGas.wei) {
        d.status = "blocked";
        d.blockers.push("Operator gas insufficient for bridge deploy");
      }
    } else if (d.id === "excal-create2") {
      if (input.excalHasCode) {
        d.status = "skipped";
        d.blockers.push("EXCAL CREATE2 already has code");
      } else if (!canBroadcastL1 || input.operatorL1Wei < excalGas.wei) {
        d.status = "blocked";
        d.blockers.push("Operator gas insufficient for EXCAL CREATE2");
      }
    } else if (d.id === "solana-fair-lattice") {
      d.status = "blocked";
      d.blockers.push(`Needs ≥${MAINNET_MIN_PROGRAM_SOL} SOL on deploy wallet — not fundable from ~$52 ETH alone`);
    } else if (d.id === "umbrella-create2") {
      d.status = "blocked";
      d.blockers.push("Optional — run after L1 deploys funded");
    }
  }

  const totalRecoveryGasEth = recovery.reduce((s, r) => s + r.gasEstimateEth, 0);
  const totalDeployGasEth =
    bridgeGas.eth + excalGas.eth + stepGas(DEPLOY_GAS_UNITS.umbrellaDeploy, input.l1WeiPerGas).eth;
  const combinedGasEth = totalRecoveryGasEth + totalDeployGasEth;
  const surplusEth = input.netRecoverableEth - combinedGasEth;
  const coversAllL1Deploys = surplusEth >= 0 && input.netRecoverableEth >= totalDeployGasEth;
  const solanaMinUsd = MAINNET_MIN_PROGRAM_SOL * SOL_USD_ORACLE;

  const budget: DeployAllBudget = {
    netRecoverableEth: input.netRecoverableEth,
    netRecoverableUsd: ethUsd(input.netRecoverableEth),
    totalDeployGasEth,
    totalDeployGasUsd: ethUsd(totalDeployGasEth),
    totalRecoveryGasEth,
    totalRecoveryGasUsd: ethUsd(totalRecoveryGasEth),
    combinedGasEth,
    combinedGasUsd: ethUsd(combinedGasEth),
    surplusEth,
    surplusUsd: ethUsd(surplusEth),
    coversAllL1Deploys,
    coversSolanaDeploy: false,
    solanaMinSol: MAINNET_MIN_PROGRAM_SOL,
    solanaMinUsd,
    l1WeiPerGas: input.l1WeiPerGas.toString(),
    note: coversAllL1Deploys
      ? `~$52 net covers L1 deploy gas (~$${ethUsd(totalDeployGasEth).toFixed(2)}) with surplus ~$${ethUsd(Math.max(0, surplusEth)).toFixed(2)} — after recovery lands on operator. Solana (~$${solanaMinUsd}) is separate.`
      : `Combined gas ~${combinedGasEth.toFixed(6)} ETH exceeds net recoverable ~${input.netRecoverableEth.toFixed(6)} ETH OR seed gas missing.`,
  };

  const anySucceeded = [...recovery, ...deploys].some((s) => s.status === "succeeded");
  const anyBlocked = [...recovery, ...deploys].some((s) => s.status === "blocked");
  const allDeployBlocked = deploys.every((d) => d.status === "blocked" || d.status === "skipped");

  let verdict: DeployAllVerdict =
    input.mode === "dry-run" ? "DRY_RUN" : anySucceeded ? "DEPLOYED_PARTIAL" : "FAIL_CLOSED";
  if (!coversAllL1Deploys && input.netRecoverableEth < totalDeployGasEth) {
    verdict = "BUDGET_INSUFFICIENT";
  } else if (input.mode === "live" && allDeployBlocked && !anySucceeded) {
    verdict = "FAIL_CLOSED";
  }

  const liveCommandSequence = [
    "# 1. Optional seed (~0.0001 ETH) if operator is empty and no vault key",
    "# export TREASURE_BRIDGE_PRIVATE_KEY=0x…  # vault EOA for zkSync dust",
    "npm run windfall:hunt",
    "npm run deploy:all-windfall",
    "CLAIM_WITHDRAWAL_LIVE=1 node scripts/claim-withdrawal-l1.mjs  # if vault key set",
    "VACUUM_LIVE=1 npm run vacuum:dust:once",
    "LOG_DUST_SCALE=1 VACUUM_LIVE=1 ./scripts/vacuum-dust-fees.sh --once",
    "INJECT_LIVE=1 npm run inject:booty",
    "EXCAL_LIVE=1 npm run excal:create2",
    "# Solana (separate capital): CLUSTER=mainnet-beta npm run solana:deploy",
  ];

  const aggregateDustWei =
    input.vacuumStockWei + input.vaultZkWei + input.skyntL1Wei + input.vaultL1Wei;
  const vacuumGasWei = gasCostWei(DEPLOY_GAS_UNITS.vacuumSweep, input.l1WeiPerGas);

  const logScale = buildLogScaleSection({
    paths: recovery.map((r) => ({
      id: r.id,
      netEth: r.recoverableNetEth ?? 0,
      recoverableToday: r.status !== "blocked" && r.status !== "skipped",
      category: "l1_eth",
    })),
    aggregateDustWei,
    gasPerPassWei: vacuumGasWei,
  });

  const passCount = logScale.recoveryCurve.multiPassPlan.passes.length;
  const autoscale = buildDeployAutoscalePlan({
    operatorL1Wei: input.operatorL1Wei,
    l1WeiPerGas: input.l1WeiPerGas,
    extractionPasses: passCount,
    bridgeHasCode: input.bridgeHasCode,
    excalHasCode: input.excalHasCode,
    includeUmbrella: input.operatorL1Wei >= bridgeGas.wei + excalGas.wei + stepGas(DEPLOY_GAS_UNITS.umbrellaDeploy, input.l1WeiPerGas).wei,
  });

  let honestSummary: string;
  if (input.mode === "dry-run") {
    honestSummary = `Dry-run: ~${input.netRecoverableEth.toFixed(6)} ETH (~$${ethUsd(input.netRecoverableEth).toFixed(0)}) net recoverable. Log-scaled ${passCount}-pass plan yields ~${logScale.recoveryCurve.projectedTotalEth.toFixed(6)} ETH (~$${logScale.recoveryCurve.projectedTotalUsd.toFixed(2)}) — capped at stock. Deploy batch ${autoscale.deployBatchSize} steps. L1 deploy gas ~${totalDeployGasEth.toFixed(6)} ETH — ${coversAllL1Deploys ? "within budget once recovered" : "may exceed net"}. Operator ${canBroadcastL1 ? "funded" : "unfunded"}. 137 ETH excluded.`;
  } else if (verdict === "DEPLOYED_PARTIAL") {
    honestSummary = "Live run completed partial deploys — see steps for tx hashes. 137 ETH remains proof-ledger.";
  } else {
    honestSummary = `Fail-closed: ${blockers[0] ?? "operator unfunded or keys missing"}. ~$52 net does not mint 137 ETH.`;
  }

  return {
    kind: "deploy-all-windfall",
    version: "1.0.0",
    updatedAt: new Date().toISOString(),
    mode: input.mode,
    verdict,
    honestSummary,
    credentials: {
      operatorAddress: input.operatorAddress,
      operatorL1Wei: input.operatorL1Wei.toString(),
      vaultKeyPresent: input.signerIsVault,
      solanaKeypairPresent: input.solanaKeypairPresent,
      signerSource: input.signerSource,
      signerIsVault: input.signerIsVault,
      canBroadcastL1,
    },
    budget,
    recovery,
    deploys,
    liveCommandSequence,
    blockers: [...new Set([...blockers, ...recovery.flatMap((r) => r.blockers), ...deploys.flatMap((d) => d.blockers)])],
    crossRefs: {
      windfallHunt: WINDFALL_HUNT_PATH,
      spendability: SPENDABILITY_PLAYBOOK_PATH,
      injectBooty: "/treasure/inject-booty-status.json",
      excal: "/treasure/eip7949-excal.json",
      mainnetOperator: "/treasure/mainnet-operator-status.json",
    },
    logScale,
    autoscale,
    honesty: {
      failClosed: true,
      doesNotMint137Eth: true,
      proofLedgerExcludedEth: CANONICAL_BOOTY_ETH,
      note: DEPLOY_ALL_HONESTY,
    },
  };
}

export function serializeDeployAllWindfall(report: DeployAllWindfall): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

/** Predict bridge CREATE2 address when init code is available (dry-run). */
export function bridgePredictedFromBytecode(bytecodeHex: string): `0x${string}` | null {
  try {
    const hex = bytecodeHex.startsWith("0x") ? bytecodeHex : `0x${bytecodeHex}`;
    return predictSphinxBridgeAddress(hex as `0x${string}`);
  } catch {
    return null;
  }
}

export { EXCAL_CREATE2_PREDICTED, SPHINX_BOOTY_BRIDGE_BYTECODE_PATH, SOLANA_DERIVED_EVM, TREASURE_VAULT, LAST_VACUUM_NET_WEI };
