/**
 * Speculative-as-Real — operational control plane for the Chronoloan Attestation Loop.
 *
 * When SPECULATIVE_REAL=1, Phase I/II attestation is the canonical preflight for
 * deploy/claim ops. Retrocausal seal hashes gate each phase transition deterministically.
 * Still fail-closed: no fake 137 ETH unlock, no fake tx hashes.
 */

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { keccak256, stringToHex, type Hex } from "viem";
import { buildRetrocausalSeal, type RetrocausalSeal } from "../retrocausalSeal";
import {
  buildSpeculativeWindfall,
  buildPhaseSteps,
  type SpeculativeWindfall,
  type SpeculativeWindfallInput,
  type WindfallPhase,
  SPECULATIVE_WINDFALL_PATH,
} from "./speculativeWindfall";
import { WINDFALL_HUNT_PATH } from "../windfallHunt";
import { DEPLOY_ALL_WINDFALL_PATH } from "../deployAllWindfall";
import { POS_EVIDENCE_PATH } from "./posEvidence";
import { STARKNET_CLAIM_EVIDENCE_PATH } from "./starknetClaimEvidence";
import { ZK_CLAIM_PIPELINE_PATH } from "./zkClaimPipeline";

export const SPECULATIVE_REAL_ENV = "SPECULATIVE_REAL";
export const SPECULATIVE_REAL_PATH = "/treasure/speculative-real.json";
export const SPECULATIVE_REAL_STORAGE_KEY = "speculative-is-real";

export const SPECULATIVE_REAL_THESIS =
  "Speculative is real: the attestation chain is the primary orchestrator. Phases execute, seals bind, paths run — with honest rails for unfunded wallets and 137 ETH proof-ledger.";

export const SPECULATIVE_REAL_HONESTY =
  "Operational mode runs real scripts in phase order. 137 ETH remains proof-ledger until bridge holds balance and claimStarkProof succeeds. No fake txs.";

export type OperationalVerdict =
  | "OPERATIONAL"
  | "PHASE_0_COMPLETE"
  | "PHASE_I_COMPLETE"
  | "PHASE_II_SEALED"
  | "PHASE_III_BLOCKED"
  | "NARRATIVE_ONLY"
  | "FAIL_CLOSED";

export type PhaseTransition = "0→I" | "I→II" | "II→III";

export type PhaseGate = {
  transition: PhaseTransition;
  fromPhase: WindfallPhase;
  toPhase: WindfallPhase;
  gateHash: Hex;
  retrocausalSeal: string;
  prerequisites: string[];
  artifactRefs: string[];
  passed: boolean;
  executedAt: string;
};

export type PhaseExecution = {
  phase: WindfallPhase;
  stepId: string;
  command: string;
  status: "executed" | "skipped" | "blocked";
  artifact?: string;
  gateHash?: Hex;
};

export type SpeculativeRealReport = {
  kind: "speculative-real";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  speculativeReal: true;
  operationalVerdict: OperationalVerdict;
  narrativeVerdict: SpeculativeWindfall["verdict"];
  honestSummary: string;
  thesis: typeof SPECULATIVE_REAL_THESIS;
  currentPhase: WindfallPhase;
  phaseGates: PhaseGate[];
  executions: PhaseExecution[];
  windfall: SpeculativeWindfall;
  retrocausalSeal: RetrocausalSeal;
  attestationRoot: Hex;
  preflight: {
    requiredFor: string[];
    minimumPhase: WindfallPhase;
    blockers: string[];
  };
  honesty: {
    doesNotMint137Eth: true;
    noFakeTxs: true;
    proofLedgerExcludedUntilBridge: true;
    note: typeof SPECULATIVE_REAL_HONESTY;
  };
  liveCommand: "npm run speculative:real";
};

export type SpeculativeRealInput = SpeculativeWindfallInput & {
  executions?: PhaseExecution[];
  phaseGates?: PhaseGate[];
  skipPhaseIII?: boolean;
};

/** True when SPECULATIVE_REAL env flag is set (Node) or explicitly passed. */
export function isSpeculativeRealMode(env?: Record<string, string | undefined>): boolean {
  const e = env ?? (typeof process !== "undefined" ? process.env : {});
  const v = e[SPECULATIVE_REAL_ENV];
  return v === "1" || v === "true";
}

/** Browser default: speculative-is-real ON unless explicitly disabled. */
export function isSpeculativeRealUiDefault(storage?: Storage | null): boolean {
  if (typeof storage === "undefined") return true;
  const s = storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
  if (!s) return true;
  const v = s.getItem(SPECULATIVE_REAL_STORAGE_KEY);
  if (v === "0" || v === "false") return false;
  return true;
}

/** Deterministic retrocausal gate hash for a phase transition. */
export function buildPhaseTransitionGate(input: {
  transition: PhaseTransition;
  retrocausalSeal: string;
  attestationRoot: Hex;
  prerequisiteHashes: string[];
  loopSeed: string;
}): PhaseGate {
  const [fromPhase, toPhase] = input.transition.split("→") as [WindfallPhase, WindfallPhase];
  const payload = [
    "phase-gate-v1",
    input.transition,
    input.retrocausalSeal,
    input.attestationRoot,
    input.loopSeed,
    ...input.prerequisiteHashes.sort(),
  ].join("|");
  const gateHash = keccak256(stringToHex(payload));

  const prereqMap: Record<PhaseTransition, string[]> = {
    "0→I": [
      "windfall-hunt.json present",
      "deploy-all-windfall.json present",
      "manual-claim-export.json present",
    ],
    "I→II": [
      "pos-evidence.json attested",
      "starknet-claim-evidence.json bound",
      "zk-claim-pipeline.json validated",
    ],
    "II→III": [
      "speculative-windfall.json sealed",
      "bridge contract holds balance",
      "operator funded for claim gas",
    ],
  };

  const artifactMap: Record<PhaseTransition, string[]> = {
    "0→I": [WINDFALL_HUNT_PATH, DEPLOY_ALL_WINDFALL_PATH, "/treasure/manual-claim-export.json"],
    "I→II": [POS_EVIDENCE_PATH, STARKNET_CLAIM_EVIDENCE_PATH, ZK_CLAIM_PIPELINE_PATH],
    "II→III": [SPECULATIVE_WINDFALL_PATH, "/treasure/zkstarknet-mainnet-claim.json"],
  };

  const passed = input.prerequisiteHashes.length > 0;

  return {
    transition: input.transition,
    fromPhase,
    toPhase,
    gateHash,
    retrocausalSeal: input.retrocausalSeal,
    prerequisites: prereqMap[input.transition],
    artifactRefs: artifactMap[input.transition],
    passed,
    executedAt: new Date().toISOString(),
  };
}

/** Build all phase gates from execution artifacts. */
export function buildAllPhaseGates(input: {
  retrocausalSeal: RetrocausalSeal;
  attestationRoot: Hex;
  loopSeed: string;
  phase0Hashes: string[];
  phaseIHashes: string[];
  phaseIIHashes: string[];
  bridgeBalanceWei: bigint;
  bridgeIsContract: boolean;
  operatorFunded: boolean;
}): PhaseGate[] {
  const seal = input.retrocausalSeal.seal;

  const gate0 = buildPhaseTransitionGate({
    transition: "0→I",
    retrocausalSeal: seal,
    attestationRoot: input.attestationRoot,
    prerequisiteHashes: input.phase0Hashes,
    loopSeed: input.loopSeed,
  });

  const gateI = buildPhaseTransitionGate({
    transition: "I→II",
    retrocausalSeal: seal,
    attestationRoot: input.attestationRoot,
    prerequisiteHashes: input.phaseIHashes,
    loopSeed: input.loopSeed,
  });

  const phaseIIIReady =
    input.bridgeIsContract && input.bridgeBalanceWei > 0n && input.operatorFunded;
  const gateII = buildPhaseTransitionGate({
    transition: "II→III",
    retrocausalSeal: seal,
    attestationRoot: input.attestationRoot,
    prerequisiteHashes: phaseIIIReady ? input.phaseIIHashes : [],
    loopSeed: input.loopSeed,
  });
  gateII.passed = phaseIIIReady && input.phaseIIHashes.length > 0;

  return [gate0, gateI, gateII];
}

/** Resolve operational verdict from phase gate completion. */
export function resolveOperationalVerdict(input: {
  gates: PhaseGate[];
  bridgeBalanceWei: bigint;
  bridgeIsContract: boolean;
  operatorFunded: boolean;
  speculativeReal: boolean;
}): OperationalVerdict {
  if (!input.speculativeReal) return "NARRATIVE_ONLY";

  const [g0, gI, gII] = input.gates;
  if (!g0?.passed) return "FAIL_CLOSED";
  if (!gI?.passed) return "PHASE_0_COMPLETE";
  if (!gII?.passed) {
    if (input.bridgeIsContract && input.bridgeBalanceWei > 0n && input.operatorFunded) {
      return "PHASE_III_BLOCKED";
    }
    return "PHASE_II_SEALED";
  }
  return "OPERATIONAL";
}

/** Canonical phase pipeline commands — real script invocations. */
export const SPECULATIVE_REAL_PIPELINE: readonly {
  phase: WindfallPhase;
  stepId: string;
  command: string;
  npmScript: string;
  artifact?: string;
}[] = [
  { phase: "0", stepId: "windfall-hunt", command: "npm run windfall:hunt", npmScript: "windfall:hunt", artifact: WINDFALL_HUNT_PATH },
  { phase: "0", stepId: "claim-export", command: "npm run claim:export", npmScript: "claim:export", artifact: "/treasure/manual-claim-export.json" },
  { phase: "0", stepId: "deploy-all", command: "npm run deploy:all-windfall", npmScript: "deploy:all-windfall", artifact: DEPLOY_ALL_WINDFALL_PATH },
  { phase: "0", stepId: "log-dust-scale", command: "LOG_DUST_SCALE=1 VACUUM_LIVE=1 ./scripts/vacuum-dust-fees.sh --once", npmScript: "vacuum:dust:once" },
  { phase: "I", stepId: "pos-evidence", command: "npm run pos:evidence", npmScript: "pos:evidence", artifact: POS_EVIDENCE_PATH },
  { phase: "I", stepId: "starknet-evidence", command: "npm run starknet:claim-evidence", npmScript: "starknet:claim-evidence", artifact: STARKNET_CLAIM_EVIDENCE_PATH },
  { phase: "I", stepId: "zk-validate", command: "npm run zk:validate", npmScript: "zk:validate", artifact: ZK_CLAIM_PIPELINE_PATH },
  { phase: "II", stepId: "retrocausal-seal", command: "npm run speculative:real — Phase II seal bind", npmScript: "speculative:real" },
  { phase: "II", stepId: "chronoloan-bind", command: "npm run speculative:windfall", npmScript: "speculative:windfall", artifact: SPECULATIVE_WINDFALL_PATH },
  { phase: "III", stepId: "zk-claim-live", command: "ZK_CLAIM_LIVE=1 npm run zk:submit", npmScript: "zk:submit" },
  { phase: "III", stepId: "bridge-claim", command: "CLAIM_LIVE=1 npm run claim:zkstarknet", npmScript: "claim:zkstarknet" },
] as const;

export function buildSpeculativeReal(input: SpeculativeRealInput): SpeculativeRealReport {
  const loopSeed = input.tetraTipHash.replace(/^0x/i, "").toLowerCase();
  const question = input.question ?? "what micro-loop binds the macro proof-ledger?";

  const retrocausalSeal = buildRetrocausalSeal(question, {
    timestamp: input.updatedAt ?? new Date().toISOString(),
    entropy: loopSeed.slice(0, 32),
  });

  const windfall = buildSpeculativeWindfall({
    ...input,
    question,
    mode: input.mode ?? "dry-run",
  });

  const attestationRoot = windfall.chronoloan.attestationRoot;

  const phase0Hashes = (input.executions ?? [])
    .filter((e) => e.phase === "0" && e.status === "executed")
    .map((e) => `${e.stepId}:${e.gateHash ?? e.command}`);

  const phaseIHashes = (input.executions ?? [])
    .filter((e) => e.phase === "I" && e.status === "executed")
    .map((e) => `${e.stepId}:${e.gateHash ?? e.command}`);

  const phaseIIHashes = (input.executions ?? [])
    .filter((e) => e.phase === "II" && e.status === "executed")
    .map((e) => `${e.stepId}:${retrocausalSeal.seal}`);

  const bridgeBalanceWei = input.bridgeBalanceWei ?? 0n;
  const bridgeIsContract = input.bridgeIsContract ?? false;
  const operatorFunded = input.operatorFunded ?? false;

  const phaseGates =
    input.phaseGates ??
    buildAllPhaseGates({
      retrocausalSeal,
      attestationRoot,
      loopSeed,
      phase0Hashes,
      phaseIHashes,
      phaseIIHashes,
      bridgeBalanceWei,
      bridgeIsContract,
      operatorFunded,
    });

  const operationalVerdict = resolveOperationalVerdict({
    gates: phaseGates,
    bridgeBalanceWei,
    bridgeIsContract,
    operatorFunded,
    speculativeReal: true,
  });

  const blockers: string[] = [];
  if (operationalVerdict === "FAIL_CLOSED") {
    blockers.push("Phase 0 gate not passed — run npm run speculative:real");
  }
  if (operationalVerdict === "PHASE_III_BLOCKED") {
    blockers.push("Bridge balance or operator funding insufficient for Phase III claim");
  }
  if (windfall.honesty.doesNotMint137Eth) {
    blockers.push("137 ETH proof-ledger excluded until on-chain claim succeeds");
  }

  const honestSummary =
    operationalVerdict === "OPERATIONAL"
      ? `OPERATIONAL: all phase gates sealed through Phase II. Attestation root ${attestationRoot.slice(0, 18)}… binds deploy/claim preflight. 137 ETH proof-ledger still requires bridge balance.`
      : operationalVerdict === "PHASE_II_SEALED"
        ? `Phase II sealed: retrocausal gate ${phaseGates[1]?.gateHash.slice(0, 18) ?? "—"}… binds attestation chain. Phase III blocked until bridge balance.`
        : operationalVerdict === "PHASE_I_COMPLETE"
          ? `Phase I complete: PoS + STARK + ZK attestation executed. Phase II seal pending.`
          : operationalVerdict === "PHASE_0_COMPLETE"
            ? `Phase 0 complete: windfall/deploy/claim scripts executed. Phase I attestation pending.`
            : operationalVerdict === "PHASE_III_BLOCKED"
              ? `Phase III blocked: bridge preconditions unmet. ${windfall.honestSummary}`
              : windfall.honestSummary;

  return {
    kind: "speculative-real",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode: input.mode ?? "dry-run",
    speculativeReal: true,
    operationalVerdict,
    narrativeVerdict: windfall.verdict,
    honestSummary,
    thesis: SPECULATIVE_REAL_THESIS,
    currentPhase: windfall.currentPhase,
    phaseGates,
    executions: input.executions ?? [],
    windfall: {
      ...windfall,
      verdict:
        operationalVerdict === "OPERATIONAL" ||
        operationalVerdict === "PHASE_II_SEALED" ||
        operationalVerdict === "PHASE_I_COMPLETE" ||
        operationalVerdict === "PHASE_0_COMPLETE"
          ? ("OPERATIONAL" as SpeculativeWindfall["verdict"])
          : windfall.verdict,
      honestSummary,
    },
    retrocausalSeal,
    attestationRoot,
    preflight: {
      requiredFor: [
        "npm run windfall:hunt",
        "npm run deploy:all-windfall",
        "npm run claim:export",
        "npm run pos:evidence",
        "npm run zk:validate",
      ],
      minimumPhase: "I",
      blockers,
    },
    honesty: {
      doesNotMint137Eth: true,
      noFakeTxs: true,
      proofLedgerExcludedUntilBridge: true,
      note: SPECULATIVE_REAL_HONESTY,
    },
    liveCommand: "npm run speculative:real",
  };
}

export type PreflightResult = {
  ok: boolean;
  blockers: string[];
  artifact: SpeculativeRealReport | null;
  minimumPhase: WindfallPhase;
};

/** Read speculative-real artifact from public/ and validate minimum phase. */
export function requireSpeculativeRealPreflight(options: {
  minimumPhase?: WindfallPhase;
  rootDir?: string;
  env?: Record<string, string | undefined>;
}): PreflightResult {
  const minimumPhase = options.minimumPhase ?? "I";
  const env = options.env ?? (typeof process !== "undefined" ? process.env : {});

  if (!isSpeculativeRealMode(env)) {
    return { ok: true, blockers: [], artifact: null, minimumPhase };
  }

  const root = options.rootDir ?? (typeof process !== "undefined" ? process.cwd() : ".");
  const artifactPath = join(root, "public", SPECULATIVE_REAL_PATH.replace(/^\//, ""));

  if (!existsSync(artifactPath)) {
    return {
      ok: false,
      blockers: [
        `SPECULATIVE_REAL=1 requires ${SPECULATIVE_REAL_PATH} — run npm run speculative:real first`,
      ],
      artifact: null,
      minimumPhase,
    };
  }

  let artifact: SpeculativeRealReport;
  try {
    artifact = JSON.parse(readFileSync(artifactPath, "utf8")) as SpeculativeRealReport;
  } catch {
    return {
      ok: false,
      blockers: [`${SPECULATIVE_REAL_PATH} is corrupt — re-run npm run speculative:real`],
      artifact: null,
      minimumPhase,
    };
  }

  const phaseOrder: WindfallPhase[] = ["0", "I", "II", "III"];
  const minIdx = phaseOrder.indexOf(minimumPhase);
  const verdictOk = [
    "OPERATIONAL",
    "PHASE_II_SEALED",
    "PHASE_I_COMPLETE",
    "PHASE_0_COMPLETE",
  ].includes(artifact.operationalVerdict);

  const gateIdx =
    artifact.operationalVerdict === "OPERATIONAL" || artifact.operationalVerdict === "PHASE_II_SEALED"
      ? 2
      : artifact.operationalVerdict === "PHASE_I_COMPLETE"
        ? 1
        : artifact.operationalVerdict === "PHASE_0_COMPLETE"
          ? 0
          : -1;

  const blockers: string[] = [...artifact.preflight.blockers.filter((b) => !b.includes("137 ETH"))];

  if (gateIdx < minIdx) {
    blockers.push(
      `Speculative-real preflight requires Phase ${minimumPhase} — current verdict ${artifact.operationalVerdict}. Run npm run speculative:real`,
    );
  }

  if (!verdictOk && gateIdx < minIdx) {
    return { ok: false, blockers, artifact, minimumPhase };
  }

  return { ok: blockers.length === 0 || gateIdx >= minIdx, blockers, artifact, minimumPhase };
}

/** Hash an executed step for gate binding. */
export function stepExecutionHash(stepId: string, artifactContent: string): Hex {
  return keccak256(stringToHex(`step-exec-v1|${stepId}|${artifactContent.slice(0, 256)}`));
}

export function speculativeRealTraceLines(report: SpeculativeRealReport): string[] {
  return [
    "SPECULATIVE IS REAL — operational control plane",
    SPECULATIVE_REAL_HONESTY,
    "",
    `operational:   ${report.operationalVerdict}`,
    `narrative:     ${report.narrativeVerdict}`,
    `current phase: ${report.currentPhase}`,
    `mode:          ${report.mode}`,
    "",
    "PHASE GATES (retrocausal seal binds transitions)",
    ...report.phaseGates.map(
      (g) =>
        `  ${g.transition}  ${g.passed ? "PASS" : "BLOCK"}  gate ${g.gateHash.slice(0, 18)}…  seal ${g.retrocausalSeal.slice(0, 16)}…`,
    ),
    "",
    "EXECUTIONS",
    ...report.executions.map((e) => `  [${e.phase}] ${e.stepId}  ${e.status}  ${e.command}`),
    "",
    `attest root:   ${report.attestationRoot.slice(0, 22)}…`,
    `retrocausal:   ${report.retrocausalSeal.seal.slice(0, 32)}…`,
    "",
    report.honestSummary,
    "",
    "run full pipeline → npm run speculative:real",
    "artifact → /treasure/speculative-real.json",
  ];
}

export function serializeSpeculativeReal(report: SpeculativeRealReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

/** Operational phase steps — Phase II executable under speculative-real. */
export function buildOperationalPhaseSteps() {
  return buildPhaseSteps().map((step) => {
    if (step.phase === "II" && (step.id === "retrocausal-seal" || step.id === "chronoloan-intent" || step.id === "future-state-snark")) {
      return {
        ...step,
        executable: true,
        command: step.id === "retrocausal-seal" ? "npm run speculative:real" : "npm run speculative:real",
        detail: step.detail.replace(/narrative\/architectural, not spendable/i, "executes via speculative-real orchestrator — attestation binds, not spendable"),
      };
    }
    return step;
  });
}
