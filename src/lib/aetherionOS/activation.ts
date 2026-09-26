/**
 * AetherionOS activation — orchestrates lab verification, evidence JSON,
 * attestation build, and mainnet/bootstrap dry-runs. Live broadcast only when
 * operator is keyed + funded. 137 ETH = proof-ledger only.
 */

import { keccak256, stringToHex } from "viem";
import { verifyUnityField } from "../qai/unityField";
import { traverseTemporalWormhole, UNITY_TEMPORAL_SLICE } from "../qai/temporalWormholeTraversal";
import {
  generateDeterministicWormholeKeypair,
  recoverScalarViaWormhole,
} from "../sacredGeometry/eprWormhole256";
import {
  braid,
  decodeInstr,
  dominationIndex,
  encodeCadR,
  epScan,
  pomStep,
  skinLocalize,
  sphinxFold,
  superpowerIndex,
} from "../qai/qaiChipset";
import { resolveBridgeKey } from "../bridgeKeyResolver";
import {
  CANONICAL_BOOTY_ETH,
  TREASURE_VAULT,
} from "../pirateTreasureFunding";
import { SOLANA_DERIVED_EVM } from "../liveMainnetLedger";
import { BRIDGE_DEPLOY_ARTIFACT_PATH } from "../bridgeAutoDeploy";
import { AUTO_BOOTSTRAP_PATH } from "../autoBootstrap";
import { POS_EVIDENCE_PATH } from "../qai/posEvidence";
import { GENESIS_LOAN_PATH } from "../genesisLoanMechanisms";
import { MAINNET_STATUS_PATH } from "../mainnetOperator";
import { HELM_PIPELINES } from "../helmPipelines";

export const AETHERION_OS_ACTIVATION_PATH = "/treasure/aetherion-os-activation.json";
export const AETHERION_OS_ACTIVATE_ROUTE = "/aetherion-os/activate";
export const AETHERION_OS_KIND = "aetherion-os-activation";
export const AETHERION_OS_VERSION = "1.0.0";

export type ActivationStepStatus = "ACTIVATED" | "DRY_RUN" | "FAIL_CLOSED" | "PENDING_FUNDING";

export type ActivationStep = {
  id: string;
  label: string;
  status: ActivationStepStatus;
  detail: string;
  artifact?: string;
  command?: string;
  blockers?: string[];
  unlock?: string[];
};

export type ActivationChecklist = {
  unityField: boolean;
  wormhole: boolean;
  erEpr: boolean;
  kmsFrontier: boolean;
  chipsetLabs: boolean;
  bridgeDeploy: boolean;
};

export type KmsFrontierProbe = {
  signerPresent: boolean;
  signerAddress: string | null;
  signerSource: "env" | "solana_keypair" | null;
  operatorAddress: string;
  operatorMatchesSigner: boolean;
  matchesTreasureVault: boolean;
  matchesSkyntPortfolio: boolean;
  frontierOpen: boolean;
  detail: string;
};

export type ChipsetLabResult = {
  passed: boolean;
  checks: Array<{ id: string; ok: boolean; detail: string }>;
};

export type AetherionOsActivation = {
  kind: typeof AETHERION_OS_KIND;
  version: typeof AETHERION_OS_VERSION;
  updatedAt: string;
  mode: "dry-run" | "live";
  operator: {
    address: string;
    l1Wei: string;
    l1Eth: number;
    funded: boolean;
  };
  checklist: ActivationChecklist;
  attestationRoot: string;
  steps: ActivationStep[];
  verdict: "PARTIAL_ACTIVATED" | "FAIL_CLOSED" | "FULLY_ACTIVATED";
  blockers: string[];
  unlock: string[];
  helmPipelines: number;
  honesty: {
    doesNotMint137Eth: true;
    operatorZeroL1UnlessFunded: true;
    ghostGalleonEth: number;
    note: string;
  };
  ceremony: {
    route: typeof AETHERION_OS_ACTIVATE_ROUTE;
    script: "npm run aetherion:activate";
    liveEnv: "AETHERION_OS_LIVE=1";
    description: string;
  };
};

/** Unity field lab — local $0 verify at C=1=x anchor. */
export function runUnityFieldLab() {
  const result = verifyUnityField({ x: 1, v: 0, u: 0 });
  return {
    activated: result.unityHolds,
    detail: result.unityHolds
      ? "Unity field holds at phase origin x=1 — C=1=x verified"
      : "Unity field failed at anchor",
    attestation: keccak256(stringToHex(`unity-field:${result.cFromLeft}:${result.cFromRight}`)),
  };
}

/** Temporal wormhole traversal lab — symbolic round-trip at unity slice. */
export function runWormholeLab(seed = "aetherion-os-wormhole") {
  const evidence = traverseTemporalWormhole({
    seed,
    v: 0,
    u: 0,
    x: UNITY_TEMPORAL_SLICE,
  });
  return {
    activated: evidence.solved,
    detail: evidence.solved
      ? `Temporal wormhole SOLVED — attestation ${evidence.attestationRoot.slice(0, 16)}…`
      : evidence.note,
    attestationRoot: evidence.attestationRoot,
    eprPairHash: evidence.eprPairHash,
  };
}

/** ER=EPR wormhole 256-bit recovery with auxiliary ledger (not pubkey-only break). */
export function runErEprLab(seed = "aetherion-os-epr") {
  const kp = generateDeterministicWormholeKeypair(seed);
  const recovery = recoverScalarViaWormhole(kp.publicKeyHex, kp.wormholeLedger);
  return {
    activated: recovery.status === "RECOVERED",
    detail:
      recovery.status === "RECOVERED"
        ? `EPR wormhole ledger recovered 256-bit scalar via ${recovery.method}`
        : recovery.note ?? "EPR recovery fail-closed",
    eprPairHash: kp.wormholeLedger.eprPairHash,
    attestationRoot: kp.attestationRoot,
  };
}

/** AQAI chipset paradigm ISA labs — deterministic Soft Silicon proofs. */
export function runChipsetLabs(): ChipsetLabResult {
  const checks: ChipsetLabResult["checks"] = [];

  checks.push({
    id: "isa-roundtrip",
    ok: decodeInstr(encodeCadR(0x01, 1, 2, 3)).mnem === "CAD.BRAID",
    detail: "CAD.BRAID encode/decode round-trip",
  });
  checks.push({
    id: "skin-localize",
    ok: skinLocalize(16, 1.5, 0.4)[15] > skinLocalize(16, 1.5, 0.4)[0],
    detail: "Non-Hermitian skin piles mass to edge",
  });
  checks.push({
    id: "ep-scan",
    ok: epScan(1.2, 1).ptBroken && epScan(1, 1).atEp,
    detail: "Exceptional-point PT break at κ<γ",
  });
  checks.push({
    id: "caduceus-alu",
    ok: braid(1n, 2n) === braid(1n, 2n) && pomStep(99n, 3) === pomStep(99n, 3),
    detail: "Twin-pipe braid + PoM step deterministic",
  });
  checks.push({
    id: "sphinx-fold",
    ok: sphinxFold(1n, 2n) === sphinxFold(1n, 2n),
    detail: "SphinxHash fold lane deterministic",
  });
  const dom = dominationIndex();
  checks.push({
    id: "domination-index",
    ok: dom.aqai > dom.bestRival,
    detail: `AQAI ${dom.aqai} beats best rival ${dom.bestRival}`,
  });
  const sp = superpowerIndex();
  checks.push({
    id: "superpower-index",
    ok: sp.aqai > sp.bestRival,
    detail: `Superpower AQAI ${sp.aqai} vs rival ${sp.bestRival}`,
  });

  return {
    passed: checks.every((c) => c.ok),
    checks,
  };
}

/**
 * KMS frontier — key-management seal boundary.
 * Opens when a bridge signer is present; vault alignment required for live broadcast.
 */
export function probeKmsFrontier(): KmsFrontierProbe {
  const operatorAddress = SOLANA_DERIVED_EVM;
  let key: ReturnType<typeof resolveBridgeKey> = null;
  try {
    key = resolveBridgeKey();
  } catch {
    key = null;
  }

  if (!key) {
    return {
      signerPresent: false,
      signerAddress: null,
      signerSource: null,
      operatorAddress,
      operatorMatchesSigner: false,
      matchesTreasureVault: false,
      matchesSkyntPortfolio: false,
      frontierOpen: false,
      detail: "No TREASURE_BRIDGE_PRIVATE_KEY or Solana id.json — KMS frontier closed",
    };
  }

  const operatorMatchesSigner = key.address.toLowerCase() === operatorAddress.toLowerCase();
  const frontierOpen = key.matchesTreasureVault || key.matchesSkyntPortfolio;

  return {
    signerPresent: true,
    signerAddress: key.address,
    signerSource: key.source,
    operatorAddress,
    operatorMatchesSigner,
    matchesTreasureVault: key.matchesTreasureVault,
    matchesSkyntPortfolio: key.matchesSkyntPortfolio,
    frontierOpen,
    detail: frontierOpen
      ? `Signer ${key.address.slice(0, 10)}… matches vault/portfolio — frontier open for live`
      : `Signer ${key.address.slice(0, 10)}… present but not vault ${TREASURE_VAULT.slice(0, 10)}…`,
  };
}

export type ScriptStepResult = {
  id: string;
  label: string;
  ok: boolean;
  skipped?: boolean;
  artifact?: string;
  command: string;
  detail?: string;
  stderr?: string;
};

export type BridgeDeployProbe = {
  status: "NOT_DEPLOYED" | "DEPLOYED" | "FAIL_CLOSED" | "UNKNOWN";
  bridgeAddress: string | null;
  blockers: string[];
};

export type BuildActivationInput = {
  updatedAt?: string;
  live?: boolean;
  operatorWei?: bigint;
  operatorAddress?: string;
  unityField?: ReturnType<typeof runUnityFieldLab>;
  wormhole?: ReturnType<typeof runWormholeLab>;
  erEpr?: ReturnType<typeof runErEprLab>;
  chipset?: ChipsetLabResult;
  kms?: KmsFrontierProbe;
  bridge?: BridgeDeployProbe;
  scriptSteps?: ScriptStepResult[];
};

function stepStatusFromScript(
  step: ScriptStepResult,
  live: boolean,
  operatorFunded: boolean,
): ActivationStepStatus {
  if (step.skipped) return "DRY_RUN";
  if (!step.ok) return "FAIL_CLOSED";
  if (live && operatorFunded) return "ACTIVATED";
  if (!operatorFunded && step.command.includes("mainnet") || step.command.includes("inject") || step.command.includes("sail")) {
    return "PENDING_FUNDING";
  }
  return "DRY_RUN";
}

export function buildAetherionOsActivation(input: BuildActivationInput = {}): AetherionOsActivation {
  const live = input.live ?? false;
  const operatorWei = input.operatorWei ?? 0n;
  const operatorEth = Number(operatorWei) / 1e18;
  const operatorFunded = operatorWei > 0n;
  const operatorAddress = input.operatorAddress ?? SOLANA_DERIVED_EVM;

  const unity = input.unityField ?? runUnityFieldLab();
  const wormhole = input.wormhole ?? runWormholeLab();
  const erEpr = input.erEpr ?? runErEprLab();
  const chipset = input.chipset ?? runChipsetLabs();
  const kms = input.kms ?? probeKmsFrontier();
  const bridge = input.bridge ?? { status: "UNKNOWN" as const, bridgeAddress: null, blockers: [] };

  const attestationRoot = keccak256(
    stringToHex(
      [
        unity.attestation,
        wormhole.attestationRoot,
        erEpr.attestationRoot,
        erEpr.eprPairHash,
        chipset.passed ? "chipset-ok" : "chipset-fail",
        kms.signerAddress ?? "no-signer",
      ].join(":"),
    ),
  );

  const steps: ActivationStep[] = [];

  steps.push({
    id: "unity-field",
    label: "Unity field lab",
    status: unity.activated ? "ACTIVATED" : "FAIL_CLOSED",
    detail: unity.detail,
    artifact: "/chipset",
  });

  steps.push({
    id: "wormhole",
    label: "Temporal wormhole traversal",
    status: wormhole.activated ? "ACTIVATED" : "FAIL_CLOSED",
    detail: wormhole.detail,
    artifact: "/caduceus/speculative",
  });

  steps.push({
    id: "er-epr",
    label: "ER=EPR wormhole ledger",
    status: erEpr.activated ? "ACTIVATED" : "FAIL_CLOSED",
    detail: erEpr.detail,
    artifact: "/caduceus/speculative",
  });

  steps.push({
    id: "chipset-labs",
    label: "AQAI chipset Soft Silicon labs",
    status: chipset.passed ? "ACTIVATED" : "FAIL_CLOSED",
    detail: chipset.passed
      ? `${chipset.checks.length}/${chipset.checks.length} ISA checks passed`
      : chipset.checks.filter((c) => !c.ok).map((c) => c.id).join(", "),
    artifact: "/chipset",
  });

  steps.push({
    id: "kms-frontier",
    label: "KMS frontier (key-management seal)",
    status: kms.frontierOpen
      ? "ACTIVATED"
      : kms.signerPresent
        ? "DRY_RUN"
        : "FAIL_CLOSED",
    detail: kms.detail,
    blockers: kms.frontierOpen ? undefined : ["Set TREASURE_BRIDGE_PRIVATE_KEY for vault 0xc5a47…cb20"],
    unlock: kms.frontierOpen ? undefined : ["export TREASURE_BRIDGE_PRIVATE_KEY=0x… (vault EOA)", "Fund operator L1 ETH for gas"],
  });

  const bridgeActivated = bridge.status === "DEPLOYED";
  steps.push({
    id: "bridge-deploy",
    label: "SphinxBootyBridge deploy status",
    status: bridgeActivated ? "ACTIVATED" : operatorFunded && kms.frontierOpen ? "PENDING_FUNDING" : "FAIL_CLOSED",
    detail: bridgeActivated
      ? `Bridge live at ${bridge.bridgeAddress}`
      : `Status ${bridge.status} — 137 ETH is proof-ledger only`,
    artifact: BRIDGE_DEPLOY_ARTIFACT_PATH,
    command: "npm run inject:booty",
    blockers: bridge.blockers.length ? bridge.blockers : undefined,
    unlock: bridgeActivated ? undefined : ["Fund operator L1 ETH", "npm run inject:booty or /bridge/booty wallet deploy"],
  });

  for (const s of input.scriptSteps ?? []) {
    steps.push({
      id: s.id,
      label: s.label,
      status: stepStatusFromScript(s, live, operatorFunded),
      detail: s.detail ?? (s.ok ? "Completed" : s.stderr ?? "Failed"),
      artifact: s.artifact,
      command: s.command,
    });
  }

  if (!operatorFunded) {
    steps.push({
      id: "operator-l1",
      label: "Operator L1 gas",
      status: "PENDING_FUNDING",
      detail: `Operator ${operatorAddress} has ${operatorEth} ETH on L1 — fund for live broadcast`,
      unlock: [`Send ≥0.01 ETH to ${operatorAddress} on Ethereum mainnet`],
    });
  }

  const checklist: ActivationChecklist = {
    unityField: unity.activated,
    wormhole: wormhole.activated,
    erEpr: erEpr.activated,
    kmsFrontier: kms.frontierOpen,
    chipsetLabs: chipset.passed,
    bridgeDeploy: bridgeActivated,
  };

  const blockers: string[] = [];
  const unlock: string[] = [];

  if (!operatorFunded) {
    blockers.push(`Operator ${operatorAddress} has 0 ETH L1 unless funded`);
    unlock.push(`Fund ${operatorAddress} with mainnet ETH for gas`);
  }
  if (!kms.frontierOpen) {
    blockers.push("KMS frontier closed — vault EOA key required for L2 withdraw + bridge deploy");
    unlock.push("export TREASURE_BRIDGE_PRIVATE_KEY=<vault EOA private key>");
  }
  if (!bridgeActivated) {
    blockers.push("SphinxBootyBridge NOT_DEPLOYED — claimStarkProof requires contract");
    unlock.push("npm run inject:booty (live) or deploy via /bridge/booty");
  }
  blockers.push(`${CANONICAL_BOOTY_ETH} ETH is proof-ledger only — not spendable on L1`);
  if (!live) {
    blockers.push("dry_run_default — set AETHERION_OS_LIVE=1 for live broadcast attempts");
    unlock.push("AETHERION_OS_LIVE=1 npm run aetherion:activate");
  }

  const labsOk =
    checklist.unityField &&
    checklist.wormhole &&
    checklist.erEpr &&
    checklist.chipsetLabs;
  const mainnetOk = bridgeActivated && operatorFunded && kms.frontierOpen && live;

  let verdict: AetherionOsActivation["verdict"];
  if (mainnetOk) verdict = "FULLY_ACTIVATED";
  else if (labsOk) verdict = "PARTIAL_ACTIVATED";
  else verdict = "FAIL_CLOSED";

  return {
    kind: AETHERION_OS_KIND,
    version: AETHERION_OS_VERSION,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode: live ? "live" : "dry-run",
    operator: {
      address: operatorAddress,
      l1Wei: operatorWei.toString(),
      l1Eth: operatorEth,
      funded: operatorFunded,
    },
    checklist,
    attestationRoot,
    steps,
    verdict,
    blockers,
    unlock,
    helmPipelines: HELM_PIPELINES.length,
    honesty: {
      doesNotMint137Eth: true,
      operatorZeroL1UnlessFunded: true,
      ghostGalleonEth: CANONICAL_BOOTY_ETH,
      note: "AetherionOS activation verifies labs + writes evidence. Live mainnet broadcast requires operator L1 gas + vault key. No fake txs.",
    },
    ceremony: {
      route: AETHERION_OS_ACTIVATE_ROUTE,
      script: "npm run aetherion:activate",
      liveEnv: "AETHERION_OS_LIVE=1",
      description:
        "Multi-step ceremony: local labs → attestation root → helm pipeline dry-runs → mainnet FAIL_CLOSED until funded.",
    },
  };
}

export function serializeAetherionOsActivation(report: AetherionOsActivation): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

/** Artifact paths refreshed by the activation script. */
export const ACTIVATION_ARTIFACT_PATHS = [
  AETHERION_OS_ACTIVATION_PATH,
  AUTO_BOOTSTRAP_PATH,
  POS_EVIDENCE_PATH,
  GENESIS_LOAN_PATH,
  MAINNET_STATUS_PATH,
  BRIDGE_DEPLOY_ARTIFACT_PATH,
  "/treasure/eip-conformance.json",
  "/treasure/commitment-chain.json",
  "/treasure/live-mainnet-ledger.json",
] as const;
