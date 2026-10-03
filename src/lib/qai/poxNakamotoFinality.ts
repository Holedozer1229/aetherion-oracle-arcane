/**
 * PoX Nakamoto finality vs Bitcoin reorg depth — honest technical comparison.
 *
 * Stacks Nakamoto upgrade (~Oct 2024, BTC block ~867867): Stacks forks only when
 * Bitcoin forks; tenure is anchored to BTC blocks. "100% Bitcoin finality" means
 * reversing a confirmed STX chain requires a BTC reorg of equal or greater depth —
 * NOT that STX txs are instantly irreversible.
 *
 * Honest framing: formal comparison lab module, NOT a Stacks node implementation,
 * NOT a guarantee of economic finality, NOT independent STX security.
 */

export const POX_NAKAMOTO_FINALITY_KIND = "pox-nakamoto-finality";
export const POX_NAKAMOTO_FINALITY_VERSION = "1.0.0";
export const POX_NAKAMOTO_FINALITY_ARTIFACT_PATH = "/treasure/pox-fold-consensus.json";

/** Nakamoto upgrade activation reference — tenure model begins here. */
export const NAKAMOTO_ACTIVATION_BTC_HEIGHT = 867_867;

export const POX_NAKAMOTO_NARRATIVE =
  "Stacks Nakamoto ties STX tenure to BTC blocks: STX finality inherits BTC reorg economics, not independent hash power.";

/** Honest verdict — what this module IS vs what it is NOT. */
export type PoxNakamotoVerdict =
  | "BTC_INHERITED_FINALITY"
  | "NOT_INSTANT_STX_FINALITY"
  | "NOT_INDEPENDENT_POW"
  | "NOT_MARKETING_ABSOLUTE";

export type FinalityLevel = "NONE" | "WEAK" | "PROBABILISTIC" | "STRONG" | "BTC_EQUIVALENT";

export type TenurePosition = "tip" | "mid" | "base";

export type FinalityAssessment = {
  btcConfirmations: number;
  tenurePosition: TenurePosition;
  level: FinalityLevel;
  /** Human-readable strength score 0–100 — heuristic, not on-chain metric. */
  strengthScore: number;
  reversibleWithoutBtcReorg: boolean;
  note: string;
};

export type BtcReorgImpact = {
  reorgDepth: number;
  stxTenureConfirmations: number;
  stacksReorgs: boolean;
  stxBlocksOrphaned: number;
  txsReenterMempool: boolean;
  signerReplayRequired: boolean;
  /** Minimum BTC reorg depth that would orphan this STX tenure. */
  minBtcReorgToReverse: number;
  note: string;
};

export type ReplayAssessment = {
  txId: string;
  includedAtBtcHeight: number;
  includedAtTenureIndex: number;
  orphanedByReorgDepth: number | null;
  replayEnforcedBySigners: boolean;
  replayStatus: "FINAL" | "PENDING_REPLAY" | "ORPHANED_REPLAYABLE" | "AT_TIP_UNFINAL";
  note: string;
};

export type NakamotoVsBitcoinComparison = {
  dimension: string;
  bitcoin: string;
  stacksNakamoto: string;
  honestDelta: string;
};

export type PoxNakamotoFinalityDemo = {
  kind: typeof POX_NAKAMOTO_FINALITY_KIND;
  version: typeof POX_NAKAMOTO_FINALITY_VERSION;
  generatedAt: string;
  narrative: typeof POX_NAKAMOTO_NARRATIVE;
  nakamotoActivationBtcHeight: number;
  assessments: FinalityAssessment[];
  reorgScenarios: BtcReorgImpact[];
  replayExamples: ReplayAssessment[];
  comparison: NakamotoVsBitcoinComparison[];
  verdict: PoxNakamotoVerdict;
  notClaims: PoxNakamotoVerdict[];
  headline: string;
  does: string[];
  doesNot: string[];
  rails: string[];
};

const TENURE_POSITION_WEIGHT: Record<TenurePosition, number> = {
  tip: 0,
  mid: 15,
  base: 30,
};

/** Heuristic finality strength from BTC confirmations + tenure position. */
export function computeFinalityStrength(
  btcConfirmations: number,
  tenurePosition: TenurePosition = "mid",
): FinalityAssessment {
  const positionBonus = TENURE_POSITION_WEIGHT[tenurePosition];
  const effectiveDepth = Math.max(0, btcConfirmations - (tenurePosition === "tip" ? 2 : 0));
  const strengthScore = Math.min(100, Math.round(effectiveDepth * 8 + positionBonus));

  let level: FinalityLevel;
  let reversibleWithoutBtcReorg: boolean;
  let note: string;

  if (tenurePosition === "tip") {
    level = "NONE";
    reversibleWithoutBtcReorg = true;
    note =
      "Transactions at tenure tip are NOT final — signers may still reorganize within the tenure window.";
  } else if (btcConfirmations < 1) {
    level = "NONE";
    reversibleWithoutBtcReorg = true;
    note = "Unanchored or unconfirmed BTC block — no inherited finality.";
  } else if (btcConfirmations < 3) {
    level = "WEAK";
    reversibleWithoutBtcReorg = true;
    note = "Shallow BTC confirmations — small reorg could reverse anchor and orphan STX tenure.";
  } else if (btcConfirmations < 6) {
    level = "PROBABILISTIC";
    reversibleWithoutBtcReorg = false;
    note =
      "Probabilistic finality — reversal requires BTC reorg, but deep reorgs remain theoretically possible.";
  } else if (btcConfirmations < 100) {
    level = "STRONG";
    reversibleWithoutBtcReorg = false;
    note = "Strong inherited finality — BTC reorg of this depth is economically impractical for most actors.";
  } else {
    level = "BTC_EQUIVALENT";
    reversibleWithoutBtcReorg = false;
    note =
      "STX confirmation at this depth requires equivalent BTC reorg — '100% Bitcoin finality' in the Nakamoto sense.";
  }

  return {
    btcConfirmations,
    tenurePosition,
    level,
    strengthScore,
    reversibleWithoutBtcReorg,
    note,
  };
}

/** Model Stacks reorg behavior when Bitcoin reorgs. */
export function evaluateBtcReorgImpact(
  reorgDepth: number,
  stxTenureConfirmations: number,
): BtcReorgImpact {
  const stacksReorgs = reorgDepth > 0;
  const stxBlocksOrphaned =
    stacksReorgs && reorgDepth >= stxTenureConfirmations
      ? Math.max(1, Math.ceil(stxTenureConfirmations / 2))
      : stacksReorgs
        ? 1
        : 0;

  const minBtcReorgToReverse = Math.max(1, stxTenureConfirmations);

  return {
    reorgDepth,
    stxTenureConfirmations,
    stacksReorgs,
    stxBlocksOrphaned,
    txsReenterMempool: stacksReorgs && stxBlocksOrphaned > 0,
    signerReplayRequired: stacksReorgs && stxBlocksOrphaned > 0,
    minBtcReorgToReverse,
    note: stacksReorgs
      ? reorgDepth >= stxTenureConfirmations
        ? "BTC reorg depth ≥ tenure confirmations — Stacks reorgs to match; orphaned STX txs re-enter mempool; signers enforce replay (stacks-core #4913)."
        : "Partial BTC reorg — Stacks follows BTC fork choice; tip txs may reorder within tenure."
      : "No BTC reorg — Stacks tenure remains on canonical BTC chain.",
  };
}

/** Replay semantics for an STX tx after BTC reorg (signer-enforced). */
export function assessReplaySemantics(input: {
  txId: string;
  includedAtBtcHeight: number;
  includedAtTenureIndex: number;
  reorgDepth?: number;
  atTenureTip?: boolean;
}): ReplayAssessment {
  const { txId, includedAtBtcHeight, includedAtTenureIndex, reorgDepth = 0, atTenureTip = false } =
    input;

  if (atTenureTip && reorgDepth === 0) {
    return {
      txId,
      includedAtBtcHeight,
      includedAtTenureIndex,
      orphanedByReorgDepth: null,
      replayEnforcedBySigners: false,
      replayStatus: "AT_TIP_UNFINAL",
      note: "Tx at tenure tip — not yet final; may be excluded without replay.",
    };
  }

  if (reorgDepth === 0) {
    return {
      txId,
      includedAtBtcHeight,
      includedAtTenureIndex,
      orphanedByReorgDepth: null,
      replayEnforcedBySigners: false,
      replayStatus: "FINAL",
      note: "Confirmed tenure with stable BTC anchor — no replay needed.",
    };
  }

  const orphaned = reorgDepth >= 1;
  return {
    txId,
    includedAtBtcHeight,
    includedAtTenureIndex,
    orphanedByReorgDepth: reorgDepth,
    replayEnforcedBySigners: orphaned,
    replayStatus: orphaned ? "ORPHANED_REPLAYABLE" : "PENDING_REPLAY",
    note: orphaned
      ? "Orphaned by BTC reorg — signers MUST replay valid STX txs into the reorganized chain."
      : "Reorg in progress — replay pending signer quorum.",
  };
}

/** Side-by-side honest comparison: Bitcoin PoW finality vs Stacks Nakamoto PoX. */
export function compareNakamotoVsBitcoinFinality(): NakamotoVsBitcoinComparison[] {
  return [
    {
      dimension: "Fork rule",
      bitcoin: "Longest cumulative PoW chain wins; independent of any other chain.",
      stacksNakamoto: "Stacks follows Bitcoin fork choice — STX only forks if BTC forks.",
      honestDelta:
        "STX has no independent fork-choice rule post-Nakamoto; security inherits BTC consensus.",
    },
    {
      dimension: "Mining / block production",
      bitcoin: "CPU/GPU/ASIC hash competition — SHA-256d PoW.",
      stacksNakamoto: "PoX: miners bid BTC, signers produce blocks — NOT hash grinding.",
      honestDelta: "PoX is economic transfer + signer quorum, not Merkaba/SHA-256 mining.",
    },
    {
      dimension: "Finality source",
      bitcoin: "Probabilistic finality from confirmation depth (~6 blocks conventionally).",
      stacksNakamoto:
        "'100% Bitcoin finality' — reversing STX requires reversing the anchoring BTC blocks.",
      honestDelta:
        "Marketing '100%' ≠ instant STX finality; tip txs and shallow anchors remain reversible.",
    },
    {
      dimension: "Reorg behavior",
      bitcoin: "Orphaned txs return to mempool; no cross-chain coupling.",
      stacksNakamoto: "On BTC reorg, Stacks reorgs to match; STX txs re-enter mempool; signers replay.",
      honestDelta: "Coupled reorg is a feature (inheritance) and a dependency (no BTC = no anchor).",
    },
    {
      dimension: "Tenure model",
      bitcoin: "N/A — continuous block production.",
      stacksNakamoto: "Signer tenure spans BTC blocks; tenure start/end tied to BTC height.",
      honestDelta: "Tenure tip txs lag BTC confirmations for strong finality.",
    },
    {
      dimension: "Attack surface",
      bitcoin: "51% hash power for reorg.",
      stacksNakamoto: "BTC reorg depth + signer set compromise — STX cannot reorg alone without BTC.",
      honestDelta: "STX does not add independent hash-security; adds signer liveness assumptions.",
    },
  ];
}

function buildVerdictBlock(): Pick<
  PoxNakamotoFinalityDemo,
  "verdict" | "notClaims" | "headline" | "does" | "doesNot" | "rails"
> {
  return {
    verdict: "BTC_INHERITED_FINALITY",
    notClaims: ["NOT_INSTANT_STX_FINALITY", "NOT_INDEPENDENT_POW", "NOT_MARKETING_ABSOLUTE"],
    headline:
      "Stacks Nakamoto finality is BTC-inherited, not independent — honest comparison, not marketing.",
    does: [
      "Model finality strength as f(BTC confirmations, tenure position)",
      "Show Stacks reorgs only when Bitcoin reorgs — coupled fork choice",
      "Document signer replay semantics for orphaned STX txs (stacks-core #4913 pattern)",
      "Contrast PoX (BTC bid + signers) with PoW hash mining honestly",
    ],
    doesNot: [
      "Does NOT claim instant STX finality at tenure tip",
      "Does NOT implement a Stacks node or query live mainnet state",
      "Does NOT assert STX security independent of Bitcoin",
      "Does NOT equate PoX miner bids with CPU SHA-256 hash mining",
    ],
    rails: [
      "Nakamoto activation ≈ BTC block 867867 — tenure model reference height",
      "100% Bitcoin finality = reversal requires BTC reorg, NOT marketing-grade absolute certainty",
      "PoX ≠ PoW — miners transfer BTC; signers seal blocks",
      "This module is a formal comparison lab artifact — fail-closed on overclaiming",
    ],
  };
}

/** Run full PoX Nakamoto finality demo with sample scenarios. */
export function runPoxNakamotoFinalityDemo(): PoxNakamotoFinalityDemo {
  const assessments: FinalityAssessment[] = [
    computeFinalityStrength(0, "tip"),
    computeFinalityStrength(1, "tip"),
    computeFinalityStrength(3, "mid"),
    computeFinalityStrength(6, "base"),
    computeFinalityStrength(100, "base"),
  ];

  const reorgScenarios: BtcReorgImpact[] = [
    evaluateBtcReorgImpact(0, 6),
    evaluateBtcReorgImpact(1, 6),
    evaluateBtcReorgImpact(3, 6),
    evaluateBtcReorgImpact(6, 6),
  ];

  const replayExamples: ReplayAssessment[] = [
    assessReplaySemantics({
      txId: "0xstx-tip-unfinal",
      includedAtBtcHeight: NAKAMOTO_ACTIVATION_BTC_HEIGHT + 100,
      includedAtTenureIndex: 4,
      atTenureTip: true,
    }),
    assessReplaySemantics({
      txId: "0xstx-confirmed",
      includedAtBtcHeight: NAKAMOTO_ACTIVATION_BTC_HEIGHT + 100,
      includedAtTenureIndex: 2,
    }),
    assessReplaySemantics({
      txId: "0xstx-reorg-orphan",
      includedAtBtcHeight: NAKAMOTO_ACTIVATION_BTC_HEIGHT + 100,
      includedAtTenureIndex: 1,
      reorgDepth: 2,
    }),
  ];

  const verdictBlock = buildVerdictBlock();

  return {
    kind: POX_NAKAMOTO_FINALITY_KIND,
    version: POX_NAKAMOTO_FINALITY_VERSION,
    generatedAt: new Date().toISOString(),
    narrative: POX_NAKAMOTO_NARRATIVE,
    nakamotoActivationBtcHeight: NAKAMOTO_ACTIVATION_BTC_HEIGHT,
    assessments,
    reorgScenarios,
    replayExamples,
    comparison: compareNakamotoVsBitcoinFinality(),
    ...verdictBlock,
  };
}

/** Human-readable trace for CLI and lab UI. */
export function poxNakamotoFinalityTraceLines(): string[] {
  const demo = runPoxNakamotoFinalityDemo();

  return [
    "POX NAKAMOTO FINALITY vs BITCOIN REORG — HONEST COMPARISON",
    "═".repeat(72),
    demo.headline,
    "",
    POX_NAKAMOTO_NARRATIVE,
    `Nakamoto activation · BTC height ${demo.nakamotoActivationBtcHeight}`,
    "",
    "── Finality assessments (BTC confirmations × tenure position) ──",
    ...demo.assessments.map(
      (a) =>
        `  ${a.btcConfirmations} conf · ${a.tenurePosition} → ${a.level} (${a.strengthScore}/100) — ${a.note}`,
    ),
    "",
    "── BTC reorg impact scenarios ──",
    ...demo.reorgScenarios.map(
      (r) =>
        `  reorg=${r.reorgDepth} tenureConf=${r.stxTenureConfirmations} → stacksReorgs=${r.stacksReorgs} orphaned=${r.stxBlocksOrphaned} replay=${r.signerReplayRequired}`,
    ),
    "",
    "── Replay semantics ──",
    ...demo.replayExamples.map((r) => `  ${r.txId} · ${r.replayStatus} — ${r.note}`),
    "",
    "── Nakamoto vs Bitcoin (honest delta) ──",
    ...demo.comparison.map(
      (c) => `  [${c.dimension}] BTC: ${c.bitcoin.slice(0, 60)}… | STX: ${c.stacksNakamoto.slice(0, 60)}…`,
    ),
    "",
    "── Verdict ──",
    `verdict · ${demo.verdict}`,
    `not-claims · ${demo.notClaims.join(", ")}`,
    "",
    "DOES:",
    ...demo.does.map((d) => `  · ${d}`),
    "",
    "DOES NOT:",
    ...demo.doesNot.map((d) => `  · ${d}`),
    "",
    "── Honesty rails ──",
    ...demo.rails.map((r) => `  · ${r}`),
  ];
}

/** Compact artifact for JSON export (merged with fold-ledger map in lab script). */
export function buildPoxNakamotoFinalityArtifact() {
  return runPoxNakamotoFinalityDemo();
}
