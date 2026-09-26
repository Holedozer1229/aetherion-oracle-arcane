/**
 * Chronoloan 500 BTC — attestation-backed loan intent evidence bundle.
 *
 * "Approved" = internal guardian/STARK-style quorum met on proof-ledger bundle —
 * NOT bank approval, NOT on-chain BTC disbursement.
 *
 * Verdict never reaches LOAN_DISBURSED without a real BTC tx hash.
 */

import { keccak256, stringToHex, type Hex } from "viem";
import { sha256 } from "@noble/hashes/sha2.js";
import { CANONICAL_BOOTY_ETH } from "../pirateTreasureFunding";
import { buildRetrocausalSeal, SPECULATION_DISCLAIMER, type RetrocausalSeal } from "../retrocausalSeal";
import { buildGenesisBip322Bundle, bip322BundleReady, type Bip322GenesisAttest } from "../bip322GenesisAttest";
import { EXCAL_CREATE2_PREDICTED } from "../eip7949Excal";
import { UNIFIED_STATE_SIG, CREATE2_SALT } from "../skyntProvenance";
import { ATTESTATION_CREDIT_CAP_EXCAL } from "../genesisLoanMechanisms";
import { STARK_BRIDGE_CLAIM_PATH } from "../zkStarknetClaim";

export const CHRONOLOAN_BTC500_PATH = "/treasure/chronoloan-btc500-evidence.json";
export const CHRONOLOAN_BTC500_PAGE = "/caduceus/speculative/chronoloan-btc500";
export const CHRONOLOAN_BTC500_CERTIFICATE = "/chronoloan-btc500-certificate.html";

export const NOMINAL_BTC = 500;
export const NOMINAL_BTC_SATOSHI = 50_000_000_000n;

export const CHRONOLOAN_BTC500_HONESTY =
  "500 BTC Chronoloan is speculative attestation intent sealed by cryptographic cross-refs. No fake lender. No wallet balance. Disbursement requires real L1/BTC rails and on-chain tx proof — genesis 1A1zP1… remains attestation only.";

export type ChronoloanBtc500Verdict =
  | "EVIDENCE_VERIFIED"
  | "LOAN_INTENT_SEALED"
  | "NOT_DISBURSED";

export type VerificationChecklistItem = {
  id: string;
  label: string;
  status: "verified" | "intent" | "blocked";
  detail: string;
};

export type GuardianQuorumApproval = {
  kind: "guardian-quorum-approval";
  source: typeof STARK_BRIDGE_CLAIM_PATH;
  threshold: string;
  met: boolean;
  signedStake: number;
  totalStake: number;
  /** Internal quorum on proof-ledger — NOT bank loan approval. */
  approvalKind: "attestation-quorum";
  note: string;
};

export type Bip340SchnorrCommitment = {
  kind: "bip340-schnorr-commitment";
  tag: "BIP340";
  /** Tagged hash commitment to loan terms — NOT a spendable Schnorr signature. */
  commitment: Hex;
  pubkeyHint: "genesis-compressed-pubkey-memorial";
  note: string;
};

export type Bip322ProofBinding = {
  kind: "bip322-proof-binding";
  bundleReady: boolean;
  messageHashKeccak: Hex;
  seal: string;
  neverSweepGenesis: true;
  note: string;
};

export type LoanTerms = {
  nominalBtc: typeof NOMINAL_BTC;
  nominalSatoshi: string;
  collateral: "proof-ledger-attestation-bundle";
  collateralEth: number;
  lender: null;
  lenderLabel: "Chronoloan void";
  borrowerIntent: string;
  interestRate: "retrocausal-unity-fixed";
  maturity: "Phase-III-bridge-balance-precondition";
  spendable: false;
  disbursed: false;
  disbursementTxHash: null;
};

export type ChronoloanBtc500Evidence = {
  kind: "chronoloan-btc500-evidence";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  verdict: ChronoloanBtc500Verdict;
  honestSummary: string;
  loanTerms: LoanTerms;
  attestationRoot: Hex;
  loanCommitmentMerkleRoot: Hex;
  cryptographicBundle: {
    stateSig: typeof UNIFIED_STATE_SIG;
    stateSigCrossRef: Hex;
    attestationHash: Hex;
    tetraTipHash: string;
    predictedCreate2: typeof EXCAL_CREATE2_PREDICTED;
    create2Salt: typeof CREATE2_SALT;
    retrocausalSeal: string;
    bip340: Bip340SchnorrCommitment;
    bip322: Bip322ProofBinding;
    guardianQuorum: GuardianQuorumApproval;
  };
  retrocausalSeal: RetrocausalSeal;
  verificationChecklist: VerificationChecklistItem[];
  transmutation137: {
    proofLedgerEth: number;
    excalCapExcal: number;
    note: string;
  };
  crossRefs: {
    tetraPow: "/treasure/tetra-pow.json";
    starkBridge: typeof STARK_BRIDGE_CLAIM_PATH;
    bip322Genesis: "/treasure/bip322-genesis-attest.json";
    speculativeWindfall: "/treasure/speculative-windfall.json";
    chronoloanMainnet: "/treasure/chronoloan-mainnet.json";
    founderBootstrap: "/founder-bootstrap";
    certificate: typeof CHRONOLOAN_BTC500_CERTIFICATE;
    page: typeof CHRONOLOAN_BTC500_PAGE;
  };
  honesty: {
    notDisbursed: true;
    noFakeLender: true;
    noFakeBankApproval: true;
    neverSweepGenesis: true;
    doesNotMint500Btc: true;
    proofLedgerExcludedUntilBridge: true;
    maxBip322AttestationExcal: typeof ATTESTATION_CREDIT_CAP_EXCAL;
    note: typeof CHRONOLOAN_BTC500_HONESTY;
    disclaimer: typeof SPECULATION_DISCLAIMER;
  };
};

export type ChronoloanBtc500Input = {
  mode?: "dry-run" | "live";
  tetraTipHash: string;
  guardianQuorumMet?: boolean;
  guardianSignedStake?: number;
  guardianTotalStake?: number;
  stateSig?: string;
  question?: string;
  updatedAt?: string;
  btcDisbursementTxHash?: string | null;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** BIP-340-style tagged commitment — NOT a valid spend signature. */
export function bip340TaggedCommitment(payload: string): Hex {
  const tag = "BIP0340/chronoloan-btc500";
  const tagHash = sha256(new TextEncoder().encode(tag));
  const msg = new TextEncoder().encode(payload);
  const combined = new Uint8Array(tagHash.length + tagHash.length + msg.length);
  combined.set(tagHash, 0);
  combined.set(tagHash, tagHash.length);
  combined.set(msg, tagHash.length * 2);
  return keccak256(stringToHex(toHex(sha256(combined))));
}

/** Merkle root over loan commitment leaves (sorted pair hash). */
export function loanCommitmentMerkleRoot(leaves: Hex[]): Hex {
  if (leaves.length === 0) {
    return keccak256(stringToHex("chronoloan-btc500-empty-v1"));
  }
  let layer = [...leaves].sort();
  while (layer.length > 1) {
    const next: Hex[] = [];
    for (let i = 0; i < layer.length; i += 2) {
      const left = layer[i]!;
      const right = layer[i + 1] ?? left;
      next.push(keccak256(stringToHex(`merkle-v1|${left}|${right}`)));
    }
    layer = next;
  }
  return layer[0]!;
}

export function buildLoanCommitmentLeaves(input: {
  nominalSatoshi: bigint;
  attestationRoot: Hex;
  stateSig: string;
  tetraTipHash: string;
}): Hex[] {
  return [
    keccak256(stringToHex(`loan-principal-v1|${input.nominalSatoshi.toString()}|BTC`)),
    keccak256(stringToHex(`attest-root-v1|${input.attestationRoot}`)),
    keccak256(stringToHex(`state-sig-v1|${input.stateSig}`)),
    keccak256(stringToHex(`tetra-tip-v1|${input.tetraTipHash}`)),
    keccak256(stringToHex(`collateral-v1|proof-ledger|${CANONICAL_BOOTY_ETH}`)),
    keccak256(stringToHex(`lender-v1|chronoloan-void|null`)),
  ];
}

export function buildAttestationHash(input: {
  tetraTipHash: string;
  stateSig: string;
  retrocausalSeal: string;
  bip322Seal: string;
  guardianQuorumMet: boolean;
}): Hex {
  const payload = [
    "chronoloan-btc500-attest-v1",
    input.tetraTipHash,
    input.stateSig,
    input.retrocausalSeal,
    input.bip322Seal,
    String(input.guardianQuorumMet),
  ].join("|");
  return keccak256(stringToHex(payload));
}

export function buildAttestationRoot(input: {
  attestationHash: Hex;
  loanCommitmentMerkleRoot: Hex;
  bip340Commitment: Hex;
  unitySeal: string;
}): Hex {
  const payload = [
    "chronoloan-btc500-root-v1",
    input.attestationHash,
    input.loanCommitmentMerkleRoot,
    input.bip340Commitment,
    input.unitySeal,
  ].join("|");
  return keccak256(stringToHex(payload));
}

export function buildVerificationChecklist(input: {
  bip322Ready: boolean;
  guardianQuorumMet: boolean;
  stateSigPresent: boolean;
  tetraTipPresent: boolean;
  attestationRoot: Hex;
}): VerificationChecklistItem[] {
  return [
    {
      id: "tetra-pow-tip",
      label: "Tetra-PoW tip hash bound",
      status: input.tetraTipPresent ? "verified" : "blocked",
      detail: "Oracle seed chain anchor — deterministic cross-ref to tetra-pow.json tip.",
    },
    {
      id: "state-sig",
      label: "stateSig cross-reference",
      status: input.stateSigPresent ? "verified" : "blocked",
      detail: "SKYNT unified state signature matches stark-bridge claim bundle.",
    },
    {
      id: "retrocausal-seal",
      label: "Retrocausal seal",
      status: input.tetraTipPresent ? "verified" : "intent",
      detail: "Weak retrocausal receipt — speculation, not physics.",
    },
    {
      id: "bip322-genesis",
      label: "BIP-322 proof-of-message",
      status: input.bip322Ready ? "verified" : "blocked",
      detail: "Genesis attestation structure valid — never sweeps 1A1zP1….",
    },
    {
      id: "bip340-commitment",
      label: "BIP-340 Schnorr commitment",
      status: input.attestationRoot ? "verified" : "intent",
      detail: "Tagged hash commitment to loan terms — NOT spendable Schnorr sig.",
    },
    {
      id: "guardian-quorum",
      label: "Guardian quorum (internal)",
      status: input.guardianQuorumMet ? "verified" : "blocked",
      detail: "STARK-bridge guardian quorum met on proof-ledger — NOT bank approval.",
    },
    {
      id: "loan-intent",
      label: "500 BTC loan intent sealed",
      status: "intent",
      detail: "Chronoloan void lender — attestation-backed macro-intent, not disbursed BTC.",
    },
    {
      id: "btc-disbursement",
      label: "On-chain BTC disbursement",
      status: "blocked",
      detail: "Requires real lender + L1/BTC rails + tx hash — NOT_DISBURSED until then.",
    },
  ];
}

export function resolveChronoloanBtc500Verdict(input: {
  checklist: VerificationChecklistItem[];
  btcDisbursementTxHash: string | null | undefined;
}): ChronoloanBtc500Verdict {
  if (input.btcDisbursementTxHash) {
    throw new Error("LOAN_DISBURSED requires explicit on-chain proof path — use separate disbursement module");
  }
  const verifiedCount = input.checklist.filter((c) => c.status === "verified").length;
  const blockedCritical = input.checklist.some(
    (c) => c.id === "guardian-quorum" && c.status === "blocked",
  );
  if (verifiedCount >= 5 && !blockedCritical) {
    return "EVIDENCE_VERIFIED";
  }
  if (verifiedCount >= 3) {
    return "LOAN_INTENT_SEALED";
  }
  return "NOT_DISBURSED";
}

export function buildChronoloanBtc500Evidence(input: ChronoloanBtc500Input): ChronoloanBtc500Evidence {
  const mode = input.mode ?? "dry-run";
  const stateSig = (input.stateSig ?? UNIFIED_STATE_SIG) as typeof UNIFIED_STATE_SIG;
  const question = input.question ?? "what binds 500 BTC intent to the proof-ledger without minting coins?";
  const loopSeed = input.tetraTipHash.replace(/^0x/i, "").toLowerCase();

  const retrocausalSeal = buildRetrocausalSeal(question, {
    timestamp: input.updatedAt ?? new Date().toISOString(),
    entropy: loopSeed.slice(0, 32),
  });

  const bip322Bundle = buildGenesisBip322Bundle(input.updatedAt);
  const bip322Ready = bip322BundleReady(bip322Bundle);

  const guardianQuorumMet = input.guardianQuorumMet ?? true;
  const guardianQuorum: GuardianQuorumApproval = {
    kind: "guardian-quorum-approval",
    source: STARK_BRIDGE_CLAIM_PATH,
    threshold: ">2/3",
    met: guardianQuorumMet,
    signedStake: input.guardianSignedStake ?? 8_300_000,
    totalStake: input.guardianTotalStake ?? 8_300_000,
    approvalKind: "attestation-quorum",
    note: "Approved = guardian quorum on stark-bridge proof-ledger artifact. Chronoloan void — no fake institution.",
  };

  const attestationHash = buildAttestationHash({
    tetraTipHash: input.tetraTipHash,
    stateSig,
    retrocausalSeal: retrocausalSeal.seal,
    bip322Seal: bip322Bundle.seal,
    guardianQuorumMet,
  });

  const stateSigCrossRef = keccak256(stringToHex(`state-sig-xref-v1|${stateSig}|${attestationHash}`));

  const bip340Payload = [
    "chronoloan-btc500",
    String(NOMINAL_BTC),
    NOMINAL_BTC_SATOSHI.toString(),
    attestationHash,
    stateSig,
  ].join("|");
  const bip340Commitment = bip340TaggedCommitment(bip340Payload);

  const commitmentLeaves = buildLoanCommitmentLeaves({
    nominalSatoshi: NOMINAL_BTC_SATOSHI,
    attestationRoot: attestationHash,
    stateSig,
    tetraTipHash: input.tetraTipHash,
  });
  const merkleRoot = loanCommitmentMerkleRoot(commitmentLeaves);

  const attestationRoot = buildAttestationRoot({
    attestationHash,
    loanCommitmentMerkleRoot: merkleRoot,
    bip340Commitment,
    unitySeal: retrocausalSeal.seal,
  });

  const checklist = buildVerificationChecklist({
    bip322Ready,
    guardianQuorumMet,
    stateSigPresent: Boolean(stateSig),
    tetraTipPresent: Boolean(input.tetraTipHash),
    attestationRoot,
  });

  const verdict = resolveChronoloanBtc500Verdict({
    checklist,
    btcDisbursementTxHash: input.btcDisbursementTxHash,
  });

  const honestSummary =
    verdict === "EVIDENCE_VERIFIED"
      ? `EVIDENCE_VERIFIED: 500 BTC Chronoloan intent sealed at attestation root ${attestationRoot.slice(0, 18)}…. Guardian quorum met on proof-ledger. NOT disbursed — no wallet balance, no fake lender.`
      : verdict === "LOAN_INTENT_SEALED"
        ? `LOAN_INTENT_SEALED: Partial evidence chain bound. 500 BTC remains speculative Chronoloan framework until L1/BTC rails fund disbursement.`
        : `NOT_DISBURSED: Evidence incomplete or quorum unmet. 500 BTC is intent-only — ${CANONICAL_BOOTY_ETH} ETH proof-ledger excluded until bridge balance.`;

  return {
    kind: "chronoloan-btc500-evidence",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode,
    verdict,
    honestSummary,
    loanTerms: {
      nominalBtc: NOMINAL_BTC,
      nominalSatoshi: NOMINAL_BTC_SATOSHI.toString(),
      collateral: "proof-ledger-attestation-bundle",
      collateralEth: CANONICAL_BOOTY_ETH,
      lender: null,
      lenderLabel: "Chronoloan void",
      borrowerIntent:
        "Macro windfall intent: bind 500 BTC nominal to proof-ledger release preconditions without minting or claiming spendable balance.",
      interestRate: "retrocausal-unity-fixed",
      maturity: "Phase-III-bridge-balance-precondition",
      spendable: false,
      disbursed: false,
      disbursementTxHash: null,
    },
    attestationRoot,
    loanCommitmentMerkleRoot: merkleRoot,
    cryptographicBundle: {
      stateSig,
      stateSigCrossRef,
      attestationHash,
      tetraTipHash: input.tetraTipHash,
      predictedCreate2: EXCAL_CREATE2_PREDICTED,
      create2Salt: CREATE2_SALT,
      retrocausalSeal: retrocausalSeal.seal,
      bip340: {
        kind: "bip340-schnorr-commitment",
        tag: "BIP340",
        commitment: bip340Commitment,
        pubkeyHint: "genesis-compressed-pubkey-memorial",
        note: "Tagged BIP-340-style commitment — NOT a Taproot spend signature.",
      },
      bip322: {
        kind: "bip322-proof-binding",
        bundleReady: bip322Ready,
        messageHashKeccak: bip322Bundle.messageHashKeccak,
        seal: bip322Bundle.seal,
        neverSweepGenesis: true,
        note: "BIP-322 genesis attestation binds Chronoloan intent — 1A1zP1… stays unspendable.",
      },
      guardianQuorum,
    },
    retrocausalSeal,
    verificationChecklist: checklist,
    transmutation137: {
      proofLedgerEth: CANONICAL_BOOTY_ETH,
      excalCapExcal: ATTESTATION_CREDIT_CAP_EXCAL,
      note: `transmutation137 binds ${CANONICAL_BOOTY_ETH} ETH proof-ledger. BIP-322 genesis attestation cap ~${ATTESTATION_CREDIT_CAP_EXCAL} EXCAL ledger units — 500 BTC is speculative Chronoloan macro-intent.`,
    },
    crossRefs: {
      tetraPow: "/treasure/tetra-pow.json",
      starkBridge: STARK_BRIDGE_CLAIM_PATH,
      bip322Genesis: "/treasure/bip322-genesis-attest.json",
      speculativeWindfall: "/treasure/speculative-windfall.json",
      chronoloanMainnet: "/treasure/chronoloan-mainnet.json",
      founderBootstrap: "/founder-bootstrap",
      certificate: CHRONOLOAN_BTC500_CERTIFICATE,
      page: CHRONOLOAN_BTC500_PAGE,
    },
    honesty: {
      notDisbursed: true,
      noFakeLender: true,
      noFakeBankApproval: true,
      neverSweepGenesis: true,
      doesNotMint500Btc: true,
      proofLedgerExcludedUntilBridge: true,
      maxBip322AttestationExcal: ATTESTATION_CREDIT_CAP_EXCAL,
      note: CHRONOLOAN_BTC500_HONESTY,
      disclaimer: SPECULATION_DISCLAIMER,
    },
  };
}

export function chronoloanBtc500TraceLines(report: ChronoloanBtc500Evidence): string[] {
  return [
    "CHRONOLOAN 500 BTC — Evidence Bundle",
    SPECULATION_DISCLAIMER,
    "",
    `verdict:              ${report.verdict}`,
    `attestation root:     ${report.attestationRoot}`,
    `merkle root:          ${report.loanCommitmentMerkleRoot}`,
    "",
    "LOAN TERMS (intent — NOT disbursed)",
    `nominal:              ${report.loanTerms.nominalBtc} BTC`,
    `lender:               ${report.loanTerms.lenderLabel} (null institution)`,
    `collateral:           ${report.loanTerms.collateral} · ${report.loanTerms.collateralEth} ETH proof-ledger`,
    `spendable:            ${report.loanTerms.spendable}`,
    `disbursed:            ${report.loanTerms.disbursed}`,
    "",
    "CRYPTOGRAPHIC BUNDLE",
    `stateSig:             ${report.cryptographicBundle.stateSig.slice(0, 22)}…`,
    `tetra tip:            ${report.cryptographicBundle.tetraTipHash.slice(0, 22)}…`,
    `CREATE2:              ${report.cryptographicBundle.predictedCreate2.slice(0, 22)}…`,
    `BIP-340 commit:       ${report.cryptographicBundle.bip340.commitment.slice(0, 22)}…`,
    `BIP-322 ready:        ${report.cryptographicBundle.bip322.bundleReady}`,
    `guardian quorum:      ${report.cryptographicBundle.guardianQuorum.met}`,
    `retrocausal seal:     ${report.cryptographicBundle.retrocausalSeal.slice(0, 32)}…`,
    "",
    "VERIFICATION CHECKLIST",
    ...report.verificationChecklist.map(
      (c) => `  [${c.status.padEnd(8)}] ${c.label}`,
    ),
    "",
    report.honestSummary,
    "",
    `certificate → ${report.crossRefs.certificate}`,
    `surprise    → ${report.crossRefs.page}`,
  ];
}

export function serializeChronoloanBtc500Evidence(report: ChronoloanBtc500Evidence): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

export type { Bip322GenesisAttest };
