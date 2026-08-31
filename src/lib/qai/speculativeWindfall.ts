/**
 * Speculative Windfall Path — Chronoloan Attestation Loop (CAL).
 *
 * Novel speculative framework connecting proof-ledger → L1 spendability → deploy → windfall
 * with honest phase labels. Phase 0 is executable today; Phases I–III are attestation /
 * narrative paths — NOT consensus-breaking sweeps or fake 137 ETH unlocks.
 *
 * ## Core metaphor: Micro-Causality Loop (MCL)
 * Log-dust multi-pass extraction emits marginal ln-gain receipts. Each receipt seeds
 * the next attestation layer — a micro causality loop at ~$52 scale, not macro windfall.
 *
 * ## Oracle seed chain
 * Tetra-PoW tip hash → CREATE2 predicted L1 → STARK public-input binding → unity cos(0)=1.
 *
 * ## Chronoloan (speculative loan)
 * Attestation-backed intent — NOT Aave collateral, NOT fake lender. A sealed document
 * binding future bridge balance preconditions to present attestation hashes.
 */

import { keccak256, stringToHex, type Hex } from "viem";
import { sha256 } from "@noble/hashes/sha2.js";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "../pirateTreasureFunding";
import { buildLogExtractionPlan, buildLogScaleSection, type LogScaleSection } from "../logDustScale";
import { buildRetrocausalSeal, SPECULATION_DISCLAIMER, type RetrocausalSeal } from "../retrocausalSeal";
import { COS_ZERO, fxUnity, UNITY_SEAL_SPECULATION } from "./unitySeal";
import { buildPosAttestationHash, POS_ATTESTATION_PREFIX, POS_EVIDENCE_PATH } from "./posEvidence";
import { skyntPublicInputBinding, STARKNET_CLAIM_EVIDENCE_PATH } from "./starknetClaimEvidence";
import { ZK_CLAIM_PIPELINE_PATH } from "./zkClaimPipeline";
import { DEPLOY_ALL_WINDFALL_PATH } from "../deployAllWindfall";
import { WINDFALL_HUNT_PATH } from "../windfallHunt";
import { TETRA_POW_PATH } from "../tetraPow";
import { EXCAL_CREATE2_PREDICTED } from "../eip7949Excal";
import { CREATE2_SALT, UNIFIED_STATE_SIG } from "../skyntProvenance";

export const SPECULATIVE_WINDFALL_PATH = "/treasure/speculative-windfall.json";
export const SPECULATIVE_WINDFALL_PAGE = "/caduceus/speculative/windfall";

export const SPECULATIVE_WINDFALL_THESIS =
  "The Chronoloan Attestation Loop binds micro-causality (log-dust passes) to macro-intent (137 ETH proof-ledger release) without claiming either is spendable until real bridge balance exists. Retrocausal in the weak sense: future verifier observes unity cos(0)=1 before present cause completes grounding.";

export const SPECULATIVE_WINDFALL_HONESTY =
  "Phase 0 is executable (~$52 micro-dust, deploy queue). Phases I–II are attestation/narrative only. Phase III requires real bridge balance — no fake txs, no 137 ETH unlocked without on-chain preconditions.";

export type WindfallPhase = "0" | "I" | "II" | "III";

export type PhaseLabel = {
  phase: WindfallPhase;
  name: string;
  kind: "grounded" | "attestation" | "speculative" | "release";
  executable: boolean;
  summary: string;
};

export const PHASE_LABELS: readonly PhaseLabel[] = [
  {
    phase: "0",
    name: "Grounded",
    kind: "grounded",
    executable: true,
    summary: "Log dust passes, claim export, bridge deploy queue — runs today with keys/gas.",
  },
  {
    phase: "I",
    name: "Attestation",
    kind: "attestation",
    executable: true,
    summary: "Tetra tip hash → CREATE2 → STARK public-input bind — deterministic hashes, dry-run default.",
  },
  {
    phase: "II",
    name: "Speculative",
    kind: "speculative",
    executable: true,
    summary: "Retrocausal seal + future-state SNARK intent + Chronoloan — executes via speculative-real orchestrator; attestation binds, not spendable.",
  },
  {
    phase: "III",
    name: "Release",
    kind: "release",
    executable: false,
    summary: "Requires real bridge balance + ZK_CLAIM_LIVE=1 — fail-closed without on-chain preconditions.",
  },
] as const;

export type PhaseStep = {
  id: string;
  phase: WindfallPhase;
  title: string;
  command: string;
  liveFlag?: string;
  executable: boolean;
  artifact?: string;
  detail: string;
};

export type MicroCausalityPass = {
  pass: number;
  yieldEth: number;
  marginalLogGain: number;
  passAttestationHash: Hex;
};

export type ChronoloanIntent = {
  kind: "chronoloan-intent";
  version: "1.0.0";
  /** NOT Aave collateral — attestation-backed intent only. */
  collateralType: "attestation-bundle-not-utxo";
  lender: null;
  borrowerIntent: string;
  principalWei: string;
  principalEth: number;
  proofLedgerEth: number;
  spendable: false;
  releasePreconditions: string[];
  attestationRoot: Hex;
  honesty: {
    notAaveCollateral: true;
    notFakeLender: true;
    doesNotMint137Eth: true;
    requiresBridgeBalance: true;
  };
  note: string;
};

export type FutureStateSnarkIntent = {
  kind: "future-state-snark-intent";
  schemes: Array<"groth16" | "halo2" | "stark">;
  publicInputBinding: Hex;
  releaseCommitment: Hex;
  /** Commitment to Phase III preconditions — NOT proof they are met. */
  preconditionsHash: Hex;
  spendable: false;
  note: string;
};

export type UnityFixedPoint = {
  cosZero: typeof COS_ZERO;
  fxAtOne: number;
  unityDigest: string;
  fixedPointHash: Hex;
  speculation: typeof UNITY_SEAL_SPECULATION;
};

export type SpeculativeWindfall = {
  kind: "speculative-windfall";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  verdict:
    | "PHASE_0_READY"
    | "PHASE_I_ATTESTED"
    | "PHASE_II_SPECULATIVE"
    | "PHASE_III_BLOCKED"
    | "OPERATIONAL"
    | "FAIL_CLOSED";
  /** True when SPECULATIVE_REAL=1 — attestation chain is primary orchestrator. */
  speculativeReal?: boolean;
  operationalVerdict?: string;
  honestSummary: string;
  thesis: typeof SPECULATIVE_WINDFALL_THESIS;
  phases: PhaseLabel[];
  currentPhase: WindfallPhase;
  oracleSeed: {
    tetraTipHash: string;
    predictedCreate2: typeof EXCAL_CREATE2_PREDICTED;
    create2Salt: typeof CREATE2_SALT;
    stateSig: typeof UNIFIED_STATE_SIG;
    posAttestationHash: Hex;
    starkPublicInputBinding: Hex;
    unityFixedPoint: UnityFixedPoint;
  };
  microCausalityLoop: {
    initialDustWei: string;
    passCount: number;
    passes: MicroCausalityPass[];
    loopRoot: Hex;
    note: string;
  };
  retrocausalSeal: RetrocausalSeal;
  futureStateIntent: FutureStateSnarkIntent;
  chronoloan: ChronoloanIntent;
  phaseSteps: PhaseStep[];
  logScale: LogScaleSection | null;
  crossRefs: {
    windfallHunt: typeof WINDFALL_HUNT_PATH;
    deployAllWindfall: typeof DEPLOY_ALL_WINDFALL_PATH;
    posEvidence: typeof POS_EVIDENCE_PATH;
    starknetClaim: typeof STARKNET_CLAIM_EVIDENCE_PATH;
    zkClaimPipeline: typeof ZK_CLAIM_PIPELINE_PATH;
    tetraPow: typeof TETRA_POW_PATH;
    retrocausalPage: "/caduceus/speculative";
    manifesto: "/docs/SPECULATIVE-WINDFALL-PATH.md";
  };
  honesty: {
    speculationLabeled: true;
    doesNotMint137Eth: true;
    proofLedgerExcludedUntilBridge: true;
    noFakeTxs: true;
    note: typeof SPECULATIVE_WINDFALL_HONESTY;
    disclaimer: typeof SPECULATION_DISCLAIMER;
  };
  liveCommandSequence: string[];
};

export type SpeculativeWindfallInput = {
  mode?: "dry-run" | "live";
  speculativeReal?: boolean;
  tetraTipHash: string;
  aggregateDustWei: bigint;
  gasPerPassWei?: bigint;
  netRecoverableEth?: number;
  bridgeBalanceWei?: bigint;
  bridgeIsContract?: boolean;
  operatorFunded?: boolean;
  question?: string;
  updatedAt?: string;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Deterministic pass attestation from micro-causality loop pass. */
export function microPassAttestationHash(input: {
  pass: number;
  yieldWei: string;
  marginalLogGain: number;
  loopSeed: string;
}): Hex {
  const payload = [
    "mcl-pass-v1",
    String(input.pass),
    input.yieldWei,
    input.marginalLogGain.toFixed(6),
    input.loopSeed,
  ].join("|");
  return keccak256(stringToHex(payload));
}

/** Root hash binding all micro-causality pass attestations. */
export function microCausalityLoopRoot(passes: MicroCausalityPass[]): Hex {
  const joined = passes.map((p) => `${p.pass}:${p.passAttestationHash}`).join("|");
  return keccak256(stringToHex(`mcl-root-v1|${joined}`));
}

/** Unity fixed point at phase origin — cos(0)=1 exact. */
export function buildUnityFixedPoint(seed: string): UnityFixedPoint {
  const payload = `cos(0):x=1:${seed}`;
  const digestBytes = sha256(new TextEncoder().encode(payload));
  const unityDigest = toHex(digestBytes);
  const fixedPointHash = keccak256(stringToHex(`unity-fixed-v1|${unityDigest}|${COS_ZERO}`));
  return {
    cosZero: COS_ZERO,
    fxAtOne: fxUnity(1),
    unityDigest,
    fixedPointHash,
    speculation: UNITY_SEAL_SPECULATION,
  };
}

/** Future-state SNARK intent — commits to release preconditions, NOT that they are met. */
export function buildFutureStateSnarkIntent(input: {
  publicInputBinding: Hex;
  bridgeBalanceWei: bigint;
  operatorFunded: boolean;
  bridgeIsContract: boolean;
}): FutureStateSnarkIntent {
  const preconditions = [
    `bridgeIsContract:${input.bridgeIsContract}`,
    `bridgeBalanceWei:${input.bridgeBalanceWei.toString()}`,
    `operatorFunded:${input.operatorFunded}`,
    `vault:${TREASURE_VAULT}`,
    `bootyWei:137190325000000000000`,
  ];
  const preconditionsHash = keccak256(stringToHex(preconditions.join("|")));
  const releasePayload = `release-v1|${input.publicInputBinding}|${preconditionsHash}|phase-III`;
  const releaseCommitment = keccak256(stringToHex(releasePayload));

  return {
    kind: "future-state-snark-intent",
    schemes: ["groth16", "halo2", "stark"],
    publicInputBinding: input.publicInputBinding,
    releaseCommitment,
    preconditionsHash,
    spendable: false,
    note: "Future-state commitment to Phase III release preconditions — NOT proof bridge holds balance or claim succeeds.",
  };
}

/** Chronoloan — attestation-backed intent, NOT fake Aave collateral. */
export function buildChronoloanIntent(input: {
  attestationRoot: Hex;
  netRecoverableEth: number;
  loopRoot: Hex;
  retrocausalSeal: string;
}): ChronoloanIntent {
  return {
    kind: "chronoloan-intent",
    version: "1.0.0",
    collateralType: "attestation-bundle-not-utxo",
    lender: null,
    borrowerIntent: "Advance deploy gas from attestation bundle until bridge balance enables Phase III claim export.",
    principalWei: "0",
    principalEth: input.netRecoverableEth,
    proofLedgerEth: CANONICAL_BOOTY_ETH,
    spendable: false,
    releasePreconditions: [
      "Bridge contract holds ≥ claim value wei on L1",
      "ZK claim simulation passes (npm run zk:validate)",
      "Operator wallet funded for claim tx gas",
      "137 ETH remains proof-ledger until claimStarkProof succeeds on-chain",
    ],
    attestationRoot: input.attestationRoot,
    honesty: {
      notAaveCollateral: true,
      notFakeLender: true,
      doesNotMint137Eth: true,
      requiresBridgeBalance: true,
    },
    note: `Chronoloan binds ~$${(input.netRecoverableEth * 2500).toFixed(0)} micro-recovery intent to ${CANONICAL_BOOTY_ETH} ETH proof-ledger release path. No lender. No fake collateral. Attestation root ${input.attestationRoot.slice(0, 18)}… + loop ${input.loopRoot.slice(0, 18)}… + seal ${input.retrocausalSeal.slice(0, 18)}….`,
  };
}

/** Combined attestation root — Tetra → CREATE2 → STARK → unity. */
export function buildAttestationRoot(input: {
  posAttestationHash: Hex;
  starkBinding: Hex;
  unityFixedPoint: Hex;
  loopRoot: Hex;
}): Hex {
  const payload = [
    "cal-attest-root-v1",
    input.posAttestationHash,
    input.starkBinding,
    input.unityFixedPoint,
    input.loopRoot,
  ].join("|");
  return keccak256(stringToHex(payload));
}

/** Determine current executable phase from probe inputs. */
export function resolveCurrentPhase(input: {
  operatorFunded: boolean;
  bridgeBalanceWei: bigint;
  bridgeIsContract: boolean;
}): WindfallPhase {
  if (input.bridgeIsContract && input.bridgeBalanceWei > 0n && input.operatorFunded) {
    return "III";
  }
  if (input.operatorFunded) {
    return "I";
  }
  return "0";
}

export function buildPhaseSteps(): PhaseStep[] {
  return [
    {
      id: "windfall-hunt",
      phase: "0",
      title: "Windfall hunt — rank micro-recovery paths",
      command: "npm run windfall:hunt",
      executable: true,
      artifact: WINDFALL_HUNT_PATH,
      detail: "Dry-run orchestrator ranks ~$52 net paths. 137 ETH excluded.",
    },
    {
      id: "log-dust-scale",
      phase: "0",
      title: "Log-scaled multi-pass dust extraction",
      command: "LOG_DUST_SCALE=1 VACUUM_LIVE=1 ./scripts/vacuum-dust-fees.sh --once",
      liveFlag: "VACUUM_LIVE=1",
      executable: true,
      detail: "Marginal ln-gain stop criterion — honest cap at initial stock.",
    },
    {
      id: "claim-export",
      phase: "0",
      title: "Manual claim export bundle",
      command: "npm run claim:export",
      executable: true,
      artifact: "/treasure/manual-claim-export.json",
      detail: "Export calldata for bridge claim — evidence only until bridge funded.",
    },
    {
      id: "deploy-all",
      phase: "0",
      title: "Deploy-all windfall orchestrator",
      command: "npm run deploy:all-windfall",
      liveFlag: "DEPLOY_ALL_LIVE=1",
      executable: true,
      artifact: DEPLOY_ALL_WINDFALL_PATH,
      detail: "Recovery → consolidate → bridge/EXCAL deploy queue.",
    },
    {
      id: "pos-evidence",
      phase: "I",
      title: "PoS evidence — Tetra → CREATE2 → stateSig",
      command: "npm run pos:evidence",
      liveFlag: "POS_EVIDENCE_LIVE=1",
      executable: true,
      artifact: POS_EVIDENCE_PATH,
      detail: "Deterministic attestation hash from tip hash. Not a broadcast validator attestation.",
    },
    {
      id: "starknet-evidence",
      phase: "I",
      title: "StarkNet claim evidence bind",
      command: "npm run starknet:claim-evidence",
      executable: true,
      artifact: STARKNET_CLAIM_EVIDENCE_PATH,
      detail: "EVIDENCE_ONLY cross-ref for 137 ETH SKYNT bundle.",
    },
    {
      id: "zk-validate",
      phase: "I",
      title: "ZK claim pipeline validation",
      command: "npm run zk:validate",
      executable: true,
      artifact: ZK_CLAIM_PIPELINE_PATH,
      detail: "Groth16/Halo2 structural validation — fail-closed without bridge balance.",
    },
    {
      id: "retrocausal-seal",
      phase: "II",
      title: "Forge retrocausal seal",
      command: "npm run speculative:real",
      executable: true,
      detail: "Retrocausal seal gates phase transitions — deterministic SHA-256 bind via speculative-real orchestrator.",
    },
    {
      id: "chronoloan-intent",
      phase: "II",
      title: "Chronoloan attestation intent",
      command: "npm run speculative:real",
      executable: true,
      artifact: SPECULATIVE_WINDFALL_PATH,
      detail: "Attestation-backed intent executes and binds — NOT Aave collateral, NOT fake lender.",
    },
    {
      id: "future-state-snark",
      phase: "II",
      title: "Future-state SNARK release commitment",
      command: "npm run speculative:real",
      executable: true,
      artifact: SPECULATIVE_WINDFALL_PATH,
      detail: "Commits to Phase III preconditions via orchestrator — does NOT prove they are met.",
    },
    {
      id: "zk-claim-live",
      phase: "III",
      title: "Live ZK claim submit",
      command: "ZK_CLAIM_LIVE=1 npm run zk:submit",
      liveFlag: "ZK_CLAIM_LIVE=1",
      executable: false,
      detail: "Requires real bridge balance + funded operator. Fail-closed otherwise.",
    },
    {
      id: "bridge-claim",
      phase: "III",
      title: "claimStarkProof on bridge",
      command: "npm run claim:zkstarknet",
      liveFlag: "CLAIM_LIVE=1",
      executable: false,
      detail: "137 ETH moves ONLY if bridge holds balance and preconditions pass.",
    },
  ];
}

export function buildSpeculativeWindfall(input: SpeculativeWindfallInput): SpeculativeWindfall {
  const mode = input.mode ?? "dry-run";
  const question = input.question ?? "what micro-loop binds the macro proof-ledger?";
  const loopSeed = input.tetraTipHash.replace(/^0x/i, "").toLowerCase();

  const logPlan = buildLogExtractionPlan({
    initialDustWei: input.aggregateDustWei,
    gasPerPassWei: input.gasPerPassWei ?? 0n,
  });

  const passes: MicroCausalityPass[] = logPlan.passes.map((p) => ({
    pass: p.pass,
    yieldEth: p.yieldEth,
    marginalLogGain: p.marginalLogGain,
    passAttestationHash: microPassAttestationHash({
      pass: p.pass,
      yieldWei: p.yieldWei,
      marginalLogGain: p.marginalLogGain,
      loopSeed,
    }),
  }));

  const loopRoot = microCausalityLoopRoot(passes);
  const unityFixedPoint = buildUnityFixedPoint(loopSeed);
  const retrocausalSeal = buildRetrocausalSeal(question, {
    timestamp: input.updatedAt ?? new Date().toISOString(),
    entropy: loopSeed.slice(0, 32),
  });

  const posAttestationHash = buildPosAttestationHash({
    tipHash: input.tetraTipHash,
    predictedL1: EXCAL_CREATE2_PREDICTED,
    stateSig: UNIFIED_STATE_SIG,
    create2Salt: CREATE2_SALT,
  });

  const starkBinding = skyntPublicInputBinding({
    stateSig: UNIFIED_STATE_SIG as Hex,
    lockCommitment: keccak256(stringToHex(`lock-v1|${UNIFIED_STATE_SIG}`)) as Hex,
    bootyWei: "137190325000000000000",
    traceRoot: keccak256(stringToHex(`trace-v1|${input.tetraTipHash}`)) as Hex,
    nonce: 0,
  });

  const attestationRoot = buildAttestationRoot({
    posAttestationHash,
    starkBinding,
    unityFixedPoint: unityFixedPoint.fixedPointHash,
    loopRoot,
  });

  const bridgeBalanceWei = input.bridgeBalanceWei ?? 0n;
  const bridgeIsContract = input.bridgeIsContract ?? false;
  const operatorFunded = input.operatorFunded ?? false;
  const netRecoverableEth = input.netRecoverableEth ?? 0.021;

  const futureStateIntent = buildFutureStateSnarkIntent({
    publicInputBinding: starkBinding,
    bridgeBalanceWei,
    operatorFunded,
    bridgeIsContract,
  });

  const chronoloan = buildChronoloanIntent({
    attestationRoot,
    netRecoverableEth,
    loopRoot,
    retrocausalSeal: retrocausalSeal.seal,
  });

  const attestationComplete = Boolean(input.tetraTipHash && posAttestationHash);
  const currentPhase = resolveCurrentPhase({
    operatorFunded,
    bridgeBalanceWei,
    bridgeIsContract,
  });

  const speculativeReal = input.speculativeReal ?? false;

  let verdict: SpeculativeWindfall["verdict"] = "PHASE_0_READY";
  if (currentPhase === "III") {
    verdict = "PHASE_III_BLOCKED";
  } else if (currentPhase === "I") {
    verdict = speculativeReal ? "OPERATIONAL" : "PHASE_I_ATTESTED";
  } else if (attestationComplete) {
    verdict = speculativeReal ? "OPERATIONAL" : "PHASE_II_SPECULATIVE";
  }

  const logScale =
    input.aggregateDustWei > 0n
      ? buildLogScaleSection({
          paths: [{ id: "micro-causality-loop", netEth: netRecoverableEth, recoverableToday: operatorFunded }],
          aggregateDustWei: input.aggregateDustWei,
          gasPerPassWei: input.gasPerPassWei,
        })
      : null;

  const honestSummary =
    verdict === "PHASE_0_READY"
      ? `Phase 0 grounded: ~${netRecoverableEth.toFixed(6)} ETH (~$${(netRecoverableEth * 2500).toFixed(0)}) micro-recovery executable with keys/gas. ${passes.length}-pass MCL yields attestation root. 137 ETH proof-ledger excluded until Phase III bridge balance.`
      : verdict === "PHASE_I_ATTESTED"
        ? `Phase I attestation: Tetra tip ${input.tetraTipHash.slice(0, 14)}… → CREATE2 → STARK bind complete. Chronoloan intent sealed — NOT spendable. ${CANONICAL_BOOTY_ETH} ETH remains proof-ledger.`
        : verdict === "OPERATIONAL"
          ? `OPERATIONAL: attestation chain sealed. Phase gates bind deploy/claim preflight. 137 ETH proof-ledger excluded until bridge balance.`
          : verdict === "PHASE_II_SPECULATIVE"
            ? `Phase II sealed: Retrocausal seal + future-state SNARK intent + Chronoloan bound at unity cos(0)=1. Attestation executes — no fake txs.`
            : verdict === "PHASE_III_BLOCKED"
              ? `Phase III blocked: bridge balance ${bridgeBalanceWei.toString()} wei — claim requires real L1 balance. ${CANONICAL_BOOTY_ETH} ETH NOT unlocked.`
              : `Fail-closed: operator unfunded, attestation incomplete, or bridge preconditions unmet.`;

  const liveCommandSequence = [
    "# Phase 0 — Grounded (executable today)",
    "npm run windfall:hunt",
    "npm run claim:export",
    "npm run deploy:all-windfall",
    "LOG_DUST_SCALE=1 VACUUM_LIVE=1 ./scripts/vacuum-dust-fees.sh --once",
    "INJECT_LIVE=1 npm run inject:booty",
    "",
    "# Phase I — Attestation (deterministic hashes, dry-run default)",
    "npm run pos:evidence",
    "npm run starknet:claim-evidence",
    "npm run zk:validate",
    "",
    "# Phase II — Speculative (operational attestation — NOT spendable)",
    "npm run speculative:real",
    "npm run speculative:windfall",
    "",
    "# Phase III — Release (requires real bridge balance — NOT faked)",
    "ZK_CLAIM_LIVE=1 npm run zk:submit",
    "CLAIM_LIVE=1 npm run claim:zkstarknet",
  ];

  return {
    kind: "speculative-windfall",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode,
    verdict,
    speculativeReal: speculativeReal || undefined,
    operationalVerdict: speculativeReal ? verdict : undefined,
    honestSummary,
    thesis: SPECULATIVE_WINDFALL_THESIS,
    phases: [...PHASE_LABELS],
    currentPhase,
    oracleSeed: {
      tetraTipHash: input.tetraTipHash,
      predictedCreate2: EXCAL_CREATE2_PREDICTED,
      create2Salt: CREATE2_SALT,
      stateSig: UNIFIED_STATE_SIG,
      posAttestationHash,
      starkPublicInputBinding: starkBinding,
      unityFixedPoint,
    },
    microCausalityLoop: {
      initialDustWei: input.aggregateDustWei.toString(),
      passCount: passes.length,
      passes,
      loopRoot,
      note: `Micro-Causality Loop: ${passes.length} log-dust passes seed attestation layers. Marginal ln-gain Δ_k stop — honest cap at stock.`,
    },
    retrocausalSeal,
    futureStateIntent,
    chronoloan,
    phaseSteps: buildPhaseSteps(),
    logScale,
    crossRefs: {
      windfallHunt: WINDFALL_HUNT_PATH,
      deployAllWindfall: DEPLOY_ALL_WINDFALL_PATH,
      posEvidence: POS_EVIDENCE_PATH,
      starknetClaim: STARKNET_CLAIM_EVIDENCE_PATH,
      zkClaimPipeline: ZK_CLAIM_PIPELINE_PATH,
      tetraPow: TETRA_POW_PATH,
      retrocausalPage: "/caduceus/speculative",
      manifesto: "/docs/SPECULATIVE-WINDFALL-PATH.md",
    },
    honesty: {
      speculationLabeled: true,
      doesNotMint137Eth: true,
      proofLedgerExcludedUntilBridge: true,
      noFakeTxs: true,
      note: SPECULATIVE_WINDFALL_HONESTY,
      disclaimer: SPECULATION_DISCLAIMER,
    },
    liveCommandSequence,
  };
}

/** Trace lines for /chipset speculative windfall lab run. */
export function speculativeWindfallTraceLines(report: SpeculativeWindfall): string[] {
  return [
    "SPECULATIVE WINDFALL — Chronoloan Attestation Loop (CAL)",
    SPECULATION_DISCLAIMER,
    "",
    `verdict:       ${report.verdict}`,
    `current phase: ${report.currentPhase} — ${PHASE_LABELS.find((p) => p.phase === report.currentPhase)?.name}`,
    `mode:          ${report.mode}`,
    "",
    "ORACLE SEED CHAIN",
    `tetra tip:     ${report.oracleSeed.tetraTipHash.slice(0, 22)}…`,
    `CREATE2:       ${report.oracleSeed.predictedCreate2.slice(0, 22)}…`,
    `pos attest:    ${report.oracleSeed.posAttestationHash.slice(0, 22)}…`,
    `stark bind:    ${report.oracleSeed.starkPublicInputBinding.slice(0, 22)}…`,
    `unity cos(0):  ${report.oracleSeed.unityFixedPoint.cosZero}  f(1)=${report.oracleSeed.unityFixedPoint.fxAtOne}`,
    `fixed point:   ${report.oracleSeed.unityFixedPoint.fixedPointHash.slice(0, 22)}…`,
    "",
    "MICRO-CAUSALITY LOOP",
    `passes:        ${report.microCausalityLoop.passCount}`,
    `loop root:     ${report.microCausalityLoop.loopRoot.slice(0, 22)}…`,
    ...report.microCausalityLoop.passes.slice(0, 4).map(
      (p) => `  pass ${p.pass}  Δ=${p.marginalLogGain.toFixed(4)}  ${p.yieldEth.toFixed(6)} ETH  ${p.passAttestationHash.slice(0, 14)}…`,
    ),
    "",
    "CHRONOLOAN (speculative — NOT Aave collateral)",
    `lender:        null`,
    `principal:     ~${report.chronoloan.principalEth.toFixed(6)} ETH micro-recovery intent`,
    `proof ledger:  ${report.chronoloan.proofLedgerEth} ETH — spendable=false`,
    `attest root:   ${report.chronoloan.attestationRoot.slice(0, 22)}…`,
    "",
    "FUTURE-STATE SNARK INTENT",
    `schemes:       ${report.futureStateIntent.schemes.join(", ")}`,
    `release:       ${report.futureStateIntent.releaseCommitment.slice(0, 22)}…`,
    `preconditions: ${report.futureStateIntent.preconditionsHash.slice(0, 22)}…`,
    "",
    `retrocausal:   ${report.retrocausalSeal.seal.slice(0, 32)}…`,
    `axiom:         ${report.retrocausalSeal.interpretation.axiom}`,
    "",
    report.honestSummary,
    "",
    "full path → /caduceus/speculative/windfall",
    "manifesto → /docs/SPECULATIVE-WINDFALL-PATH.md",
  ];
}

export function serializeSpeculativeWindfall(report: SpeculativeWindfall): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

export { POS_ATTESTATION_PREFIX };
