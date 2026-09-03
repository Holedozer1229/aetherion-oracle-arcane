/**
 * Formal mapping: FoldLedger (merkabaUnfold) ↔ consensus state machine.
 *
 * Maps the 6-step merkabaFold pipeline to PoW / PoX / PoS concepts:
 *   digestHex ↔ sealed header commitment
 *   ledger ↔ full-node auxiliary state (100% reversibility WITH ledger)
 *   SHA-256 boundaries ↔ one-way consensus transitions (PoW/PoX anchor)
 *
 * Honest framing: structural analogy for lab unification — NOT a consensus client,
 * NOT a claim that geometry replaces hash functions.
 */

import {
  merkabaFold,
  MERKABA_UNFOLD_KIND,
  MERKABA_UNFOLD_NARRATIVE,
  type FoldLedger,
  type FoldLedgerStep,
} from "../sacredGeometry/merkabaUnfold";
import type { HashStepId } from "../sacredGeometry/hexagramSequenceHash";

export const FOLD_LEDGER_CONSENSUS_MAP_KIND = "fold-ledger-consensus-map";
export const FOLD_LEDGER_CONSENSUS_MAP_VERSION = "1.0.0";

export type ConsensusFamily = "PoW" | "PoX" | "PoS";

export type ConsensusPhase =
  | "mempool_entry"
  | "pow_round1"
  | "signer_quorum"
  | "tenure_assembly"
  | "full_node_state"
  | "sealed_header";

export type FoldStepConsensusMapping = {
  stepIndex: number;
  stepId: HashStepId;
  title: string;
  invertible: boolean;
  consensusPhase: ConsensusPhase;
  consensusFamily: ConsensusFamily;
  /** What digestHex / ledger field corresponds to at this phase. */
  commitmentField: string;
  /** Structural analogy — honest, not a protocol claim. */
  analogy: string;
  /** One-way if SHA-256 boundary — like PoW hash or final seal. */
  oneWayBoundary: boolean;
  pow: string;
  pox: string;
  pos: string;
};

export type FoldLedgerConsensusArtifact = {
  kind: typeof FOLD_LEDGER_CONSENSUS_MAP_KIND;
  version: typeof FOLD_LEDGER_CONSENSUS_MAP_VERSION;
  generatedAt: string;
  narrative: typeof MERKABA_UNFOLD_NARRATIVE;
  foldLedgerKind: typeof MERKABA_UNFOLD_KIND;
  mode: "bitcoin-isomorph" | "geometry";
  digestHex: string;
  messageHex: string;
  mappings: FoldStepConsensusMapping[];
  structuralBindings: {
    digestHex: string;
    ledger: string;
    sha256Boundaries: string;
    poxBtcAnchor: string;
  };
  reversibility: {
    withLedger: string;
    digestOnly: string;
  };
  verdict: "STRUCTURAL_ANALOGY";
  notClaims: string[];
  rails: string[];
};

const STEP_CONSENSUS_TABLE: Omit<
  FoldStepConsensusMapping,
  "stepIndex" | "stepId" | "title" | "invertible"
>[] = [
  {
    consensusPhase: "mempool_entry",
    consensusFamily: "PoW",
    commitmentField: "messageHex + hexagram partition state",
    analogy: "Partition candidate txs / block template inputs into upper/lower lanes",
    oneWayBoundary: false,
    pow: "Tx selection + merkle partition of candidate block",
    pox: "STX mempool txs awaiting tenure; BTC anchor block not yet consumed",
    pos: "Validator pending attestation set / block body proposal",
  },
  {
    consensusPhase: "pow_round1",
    consensusFamily: "PoW",
    commitmentField: "pass1 digest (tri_fold state.pass1)",
    analogy: "First SHA-256 compression — PoW midstate or PoX BTC block hash anchor",
    oneWayBoundary: true,
    pow: "SHA-256d pass-1 — nonce grinding midstate (bitcoin-isomorph)",
    pox: "BTC block hash at tenure start — PoX parent anchor (EPR-style entanglement)",
    pos: "First fork-choice checkpoint / justified checkpoint hash",
  },
  {
    consensusPhase: "signer_quorum",
    consensusFamily: "PoX",
    commitmentField: "pass1 sealed as tetrahedron upper star",
    analogy: "Quorum locks anchor — signers accept BTC block binding",
    oneWayBoundary: true,
    pow: "Block header version/merkle root sealed after PoW found",
    pox: "Signer set accepts BTC anchor — tenure begins",
    pos: "2/3 validator attestation on source checkpoint",
  },
  {
    consensusPhase: "tenure_assembly",
    consensusFamily: "PoX",
    commitmentField: "sixMix + pass2Block (512-bit workspace)",
    analogy: "Reversible tenure ordering — block assembly within anchored window",
    oneWayBoundary: false,
    pow: "Block tx ordering + witness assembly (reversible until seal)",
    pox: "STX block production during signer tenure — reorderable at tip",
    pos: "Attestation aggregation within slot — reversible before finality",
  },
  {
    consensusPhase: "full_node_state",
    consensusFamily: "PoS",
    commitmentField: "corners[] + cubeMix + pass2Block",
    analogy: "Eight octants = sharded full-node state; ledger enables 100% unfold",
    oneWayBoundary: false,
    pow: "UTXO set / chainstate auxiliary data carried by full nodes",
    pox: "Clarity state + mempool snapshot for replay after BTC reorg",
    pos: "Beacon state + execution payload availability (DAS shards analog)",
  },
  {
    consensusPhase: "sealed_header",
    consensusFamily: "PoW",
    commitmentField: "digestHex (= pass2 = SHA-256(SHA-256(message)))",
    analogy: "Merkaba seal = chain tip header hash — dual SHA-256 finalize",
    oneWayBoundary: true,
    pow: "Block hash — bitcoin-isomorph dual SHA-256; preimage needs ledger or search",
    pox: "Tenure tip block hash committed; reversal requires BTC reorg + signer replay",
    pos: "Finalized checkpoint root — irreversible without slashing / social fork",
  },
];

const STEP_ORDER: HashStepId[] = [
  "hexagram_fold",
  "tri_fold",
  "tetrahedron",
  "six_fold",
  "cube_trace",
  "merkaba_seal",
];

function sha256BoundaryStepIds(mode: "bitcoin-isomorph" | "geometry"): HashStepId[] {
  return mode === "bitcoin-isomorph"
    ? ["tri_fold", "tetrahedron", "merkaba_seal"]
    : ["tri_fold", "tetrahedron", "six_fold", "cube_trace", "merkaba_seal"];
}

/** Build formal mapping row for one FoldLedger step. */
export function mapFoldStepToConsensus(step: FoldLedgerStep): FoldStepConsensusMapping {
  const template = STEP_CONSENSUS_TABLE[step.index];
  if (!template || STEP_ORDER[step.index] !== step.id) {
    throw new Error(`mapFoldStepToConsensus: unexpected step ${step.id} at index ${step.index}`);
  }
  return {
    stepIndex: step.index,
    stepId: step.id,
    title: step.title,
    invertible: step.invertible,
    ...template,
  };
}

/** Map entire FoldLedger to consensus state machine phases. */
export function mapFoldLedgerToConsensus(ledger: FoldLedger): FoldStepConsensusMapping[] {
  return [...ledger.steps]
    .sort((a, b) => a.index - b.index)
    .map((step) => mapFoldStepToConsensus(step));
}

/** Run demo fold and produce full consensus mapping artifact. */
export function buildFoldLedgerConsensusMap(
  message = "pox-fold-consensus-demo",
  mode: "bitcoin-isomorph" | "geometry" = "bitcoin-isomorph",
): FoldLedgerConsensusArtifact {
  const { digestHex, ledger } = merkabaFold(message, { mode });
  const mappings = mapFoldLedgerToConsensus(ledger);
  const boundaries = sha256BoundaryStepIds(mode);

  return {
    kind: FOLD_LEDGER_CONSENSUS_MAP_KIND,
    version: FOLD_LEDGER_CONSENSUS_MAP_VERSION,
    generatedAt: new Date().toISOString(),
    narrative: MERKABA_UNFOLD_NARRATIVE,
    foldLedgerKind: MERKABA_UNFOLD_KIND,
    mode,
    digestHex,
    messageHex: ledger.messageHex,
    mappings,
    structuralBindings: {
      digestHex: "FoldLedger.digestHex ≡ sealed chain-tip header (merkaba_seal / pass-2)",
      ledger: "Full FoldLedger.steps[] ≡ auxiliary node state enabling 100% reversibility",
      sha256Boundaries: `One-way transitions at [${boundaries.join(", ")}] — PoW/PoX anchor seals`,
      poxBtcAnchor:
        "tri_fold pass-1 digest ↔ PoX BTC block parent hash — EPR-style cross-chain entanglement analog",
    },
    reversibility: {
      withLedger:
        "merkabaUnfold(digestHex, ledger) recovers exact message — bijections on carried state",
      digestOnly:
        "merkabaUnfoldGeometryOnly(digest) — SHA-256 boundaries block message recovery without ledger",
    },
    verdict: "STRUCTURAL_ANALOGY",
    notClaims: [
      "NOT a Stacks/Bitcoin/Ethereum consensus implementation",
      "NOT a novel hash function — bitcoin-isomorph = dual SHA-256 only",
      "NOT a claim that geometry replaces PoW/PoX/PoS",
    ],
    rails: [
      "Merkaba bitcoin-isomorph mode is dual SHA-256 only — SHA-256(SHA-256(message)) with documented geometry frame",
      "PoX block production uses BTC bid + signers — not CPU hash mining",
      "Ledger reversibility 100% WITH ledger; digest-only cannot recover message",
    ],
  };
}

/** Markdown-style mapping table for CLI / docs. */
export function foldLedgerConsensusTableLines(
  message = "pox-fold-consensus-demo",
  mode: "bitcoin-isomorph" | "geometry" = "bitcoin-isomorph",
): string[] {
  const artifact = buildFoldLedgerConsensusMap(message, mode);

  const header = "| Step | Phase | PoW | PoX | PoS | One-way |";
  const sep = "| --- | --- | --- | --- | --- | --- |";
  const rows = artifact.mappings.map(
    (m) =>
      `| ${m.stepIndex}. ${m.title} | ${m.consensusPhase} | ${m.pow.slice(0, 40)}… | ${m.pox.slice(0, 40)}… | ${m.pos.slice(0, 40)}… | ${m.oneWayBoundary ? "yes" : "no"} |`,
  );

  return [
    "FOLD-LEDGER ↔ CONSENSUS STATE MACHINE",
    "═".repeat(72),
    `mode · ${artifact.mode}`,
    `digestHex · ${artifact.digestHex}`,
    `messageHex · ${artifact.messageHex.slice(0, 32)}…`,
    "",
    header,
    sep,
    ...rows,
    "",
    "── Structural bindings ──",
    ...Object.entries(artifact.structuralBindings).map(([k, v]) => `  ${k} · ${v}`),
    "",
    "── Reversibility ──",
    `  with ledger · ${artifact.reversibility.withLedger}`,
    `  digest-only · ${artifact.reversibility.digestOnly}`,
    "",
    `verdict · ${artifact.verdict}`,
    ...artifact.notClaims.map((n) => `  not-claim · ${n}`),
  ];
}

/** Combined trace lines for unified lab script. */
export function foldLedgerConsensusTraceLines(
  message = "pox-fold-consensus-demo",
): string[] {
  return foldLedgerConsensusTableLines(message, "bitcoin-isomorph");
}
