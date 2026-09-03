/**
 * PoS evidence — cross-reference Tetra-PoW tip hash → predicted L1 anchor → 137 ETH proof ledger.
 *
 * 137 ETH = SKYNT / proof-ledger only — NOT spendable L1 ETH.
 * No fake PoS block proposals or validator attestations are broadcast without funded operator gas.
 */

import { keccak256, stringToHex, type Hex } from "viem";
import { CREATE2_FACTORY, EXCAL_CREATE2_PREDICTED } from "../eip7949Excal";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "../pirateTreasureFunding";
import { PROVENANCE_CHAIN_PATH, CREATE2_SALT, UNIFIED_STATE_SIG } from "../skyntProvenance";
import { SKYNT_LEDGER_ADDR } from "../zkStarknetClaim";
import { TETRA_POW_PATH, type TetraChainView } from "../tetraPow";

export const POS_EVIDENCE_PATH = "/treasure/pos-evidence.json";
export const POS_ATTESTATION_PREFIX = "tetra-pos-v1";

export type PosEvidenceLink = {
  id: string;
  label: string;
  source: string;
  target: string;
  verified: boolean;
  detail: string;
  href?: string;
};

export type PosEvidence = {
  kind: "pos-evidence";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  verdict: "FAIL_CLOSED" | "EVIDENCE_ONLY" | "L1_ANCHOR_LIVE";
  honestSummary: string;
  tetraPow: {
    tipHash: string;
    height: number;
    quantumRoot: string;
    predictedL1InNodes: string;
    artifact: typeof TETRA_POW_PATH;
  };
  predictedL1: {
    create2Address: typeof EXCAL_CREATE2_PREDICTED;
    create2Salt: typeof CREATE2_SALT;
    factory: typeof CREATE2_FACTORY;
    hasCode: boolean;
    wei: string;
    /** Deterministic slot offset from tip hash — prediction only, not a mined attestation. */
    predictedBeaconSlot: number;
    predictedExecutionBlock: number;
    predictedAttestationHash: Hex;
    liveExecutionBlock: number | null;
  };
  booty137: {
    canonicalEth: number;
    classification: "proof_ledger_only";
    spendableOnL1: false;
    stateSig: typeof UNIFIED_STATE_SIG;
    skyntLedger: typeof SKYNT_LEDGER_ADDR;
    vault: typeof TREASURE_VAULT;
    artifact: typeof PROVENANCE_CHAIN_PATH;
    provenanceVerdict: string;
  };
  crossReference: {
    attestationHash: Hex;
    links: PosEvidenceLink[];
    tipHashAnchorsExcalNode: boolean;
    excalNodeMatchesCreate2: boolean;
    stateSigMatchesProvenance: boolean;
  };
  posMine: {
    attempted: boolean;
    blockProposed: false;
    attestationBroadcast: false;
    operatorFunded: boolean;
    operatorAddress: string | null;
    blockers: string[];
  };
  honesty: {
    doesNotMint137Eth: true;
    notSpendableL1Eth: true;
    create2NotDeployed: boolean;
    note: string;
  };
  next: string[];
};

export type PosEvidenceProbe = {
  liveExecutionBlock: number;
  predictedHasCode: boolean;
  predictedWei: bigint;
  operatorWei: bigint;
  operatorAddress: string | null;
  live?: boolean;
};

export type PosEvidenceInput = {
  tetra: TetraChainView;
  provenance: {
    stateSig: string;
    verdict: string;
    create2Salt?: string;
  };
  probe: PosEvidenceProbe;
  updatedAt?: string;
};

/** Deterministic beacon-slot prediction from tip hash — not a live validator attestation. */
export function predictBeaconSlot(tipHash: string, liveExecutionBlock: number): number {
  const clean = tipHash.replace(/^0x/i, "");
  const offset = Number.parseInt(clean.slice(0, 12), 16) % 8192;
  // Post-merge: ~1 execution block per slot on average; use block as slot proxy.
  return liveExecutionBlock + offset;
}

export function predictExecutionBlock(tipHash: string, liveExecutionBlock: number): number {
  const clean = tipHash.replace(/^0x/i, "");
  const offset = Number.parseInt(clean.slice(12, 24), 16) % 1024;
  return liveExecutionBlock + offset;
}

/** Cross-reference digest binding tip → CREATE2 → stateSig → canonical booty. */
export function buildPosAttestationHash(input: {
  tipHash: string;
  predictedL1: string;
  stateSig: string;
  create2Salt?: string;
  canonicalEth?: number;
}): Hex {
  const payload = [
    POS_ATTESTATION_PREFIX,
    input.tipHash.replace(/^0x/i, "").toLowerCase(),
    input.predictedL1.toLowerCase(),
    input.stateSig.toLowerCase(),
    (input.create2Salt ?? CREATE2_SALT).toLowerCase(),
    String(input.canonicalEth ?? CANONICAL_BOOTY_ETH),
  ].join("|");
  return keccak256(stringToHex(payload));
}

/** PoS-style attestation hash for the predicted slot — evidence only. */
export function buildPredictedAttestationHash(input: {
  tipHash: string;
  predictedSlot: number;
  attestationHash: Hex;
}): Hex {
  const payload = `pos-attest-v1|slot:${input.predictedSlot}|${input.tipHash}|${input.attestationHash}`;
  return keccak256(stringToHex(payload));
}

export function buildPosEvidenceLinks(input: {
  tipHash: string;
  predictedL1: string;
  stateSig: string;
  excalNodeAnchor: string;
  tipHashAnchorsExcalNode: boolean;
  excalNodeMatchesCreate2: boolean;
  stateSigMatchesProvenance: boolean;
}): PosEvidenceLink[] {
  return [
    {
      id: "tetra-tip-to-create2",
      label: "Tetra-PoW tip hash → predicted CREATE2 EXCAL",
      source: input.tipHash,
      target: input.predictedL1,
      verified: input.excalNodeMatchesCreate2,
      detail: `excal quantum node anchor ${input.excalNodeAnchor} ${input.excalNodeMatchesCreate2 ? "matches" : "≠"} CREATE2 ${input.predictedL1}`,
      href: TETRA_POW_PATH,
    },
    {
      id: "create2-to-skynt-statesig",
      label: "CREATE2 salt lineage → SKYNT unified stateSig",
      source: CREATE2_SALT,
      target: input.stateSig,
      verified: input.stateSigMatchesProvenance,
      detail: `Genesis salt 0x7c2bac1d binds EIP-7949 attestation to SKYNT proof chain stateSig`,
      href: PROVENANCE_CHAIN_PATH,
    },
    {
      id: "statesig-to-137-eth",
      label: "stateSig → 137 ETH proof ledger (NOT spendable L1)",
      source: input.stateSig,
      target: `${CANONICAL_BOOTY_ETH} ETH proof-ledger`,
      verified: input.stateSigMatchesProvenance,
      detail: `${CANONICAL_BOOTY_ETH} ETH is SKYNT / stark-bridge proof-ledger only — not mined mainnet ETH`,
      href: PROVENANCE_CHAIN_PATH,
    },
    {
      id: "tetra-tip-to-pos-slot",
      label: "Tetra-PoW tip hash → predicted beacon slot (evidence)",
      source: input.tipHash,
      target: "predicted-slot",
      verified: input.tipHashAnchorsExcalNode,
      detail: "Deterministic slot offset from tip hash — not a broadcast validator attestation",
      href: TETRA_POW_PATH,
    },
  ];
}

export function buildPosEvidence(input: PosEvidenceInput): PosEvidence {
  const tipHash = input.tetra.tip.hash;
  const predictedL1 = input.tetra.predictedL1;
  const stateSig = input.provenance.stateSig;
  const create2Salt = input.provenance.create2Salt ?? CREATE2_SALT;

  const excalNode = input.tetra.tip.nodes.find((n) => n.id === "excal");
  const excalNodeAnchor = excalNode?.anchor ?? "";
  const excalNodeMatchesCreate2 =
    excalNodeAnchor.toLowerCase() === predictedL1.toLowerCase();
  const tipHashAnchorsExcalNode = Boolean(excalNode);
  const stateSigMatchesProvenance =
    stateSig.toLowerCase() === UNIFIED_STATE_SIG.toLowerCase();

  const attestationHash = buildPosAttestationHash({
    tipHash,
    predictedL1,
    stateSig,
    create2Salt,
  });

  const predictedBeaconSlot = predictBeaconSlot(tipHash, input.probe.liveExecutionBlock);
  const predictedExecutionBlock = predictExecutionBlock(tipHash, input.probe.liveExecutionBlock);
  const predictedAttestationHash = buildPredictedAttestationHash({
    tipHash,
    predictedSlot: predictedBeaconSlot,
    attestationHash,
  });

  const links = buildPosEvidenceLinks({
    tipHash,
    predictedL1,
    stateSig,
    excalNodeAnchor,
    tipHashAnchorsExcalNode,
    excalNodeMatchesCreate2,
    stateSigMatchesProvenance,
  });

  const create2NotDeployed = !input.probe.predictedHasCode;
  const operatorFunded = input.probe.operatorWei > 0n;
  const crossRefVerified = links.filter((l) => l.verified).length;
  const blockers: string[] = [];

  if (create2NotDeployed) {
    blockers.push("EXCAL CREATE2 predicted address has no code on L1 — deploy requires operator gas.");
  }
  if (!operatorFunded) {
    blockers.push("Operator L1 wallet empty — no live PoS anchor broadcast possible.");
  }
  blockers.push(
    `${CANONICAL_BOOTY_ETH} ETH remains proof-ledger / SKYNT in-app only — not spendable L1 ETH.`,
  );

  let verdict: PosEvidence["verdict"] = "FAIL_CLOSED";
  if (input.probe.predictedHasCode && operatorFunded) {
    verdict = "L1_ANCHOR_LIVE";
  } else if (crossRefVerified >= 3) {
    verdict = "EVIDENCE_ONLY";
  }

  const honestSummary =
    verdict === "L1_ANCHOR_LIVE"
      ? "Cross-reference verified; CREATE2 has code. 137 ETH still proof-ledger only."
      : verdict === "EVIDENCE_ONLY"
        ? input.probe.predictedHasCode
          ? `Cross-reference binds Tetra-PoW tip ${tipHash.slice(0, 16)}… → CREATE2 ${predictedL1.slice(0, 10)}… (L1 live) → stateSig → ${CANONICAL_BOOTY_ETH} ETH proof ledger. No PoS block mined.`
          : `Cross-reference binds Tetra-PoW tip ${tipHash.slice(0, 16)}… → CREATE2 ${predictedL1.slice(0, 10)}… → stateSig → ${CANONICAL_BOOTY_ETH} ETH proof ledger. No PoS block mined; CREATE2 not live.`
        : `Evidence chain documented but L1 anchor fail-closed — operator unfunded${input.probe.predictedHasCode ? "" : ", CREATE2 undeployed"}. ${CANONICAL_BOOTY_ETH} ETH not on L1.`;

  const next: string[] = [
    "npm run pos:evidence — refresh cross-reference artifact",
    "npm run tetra:mine — advance Tetra-PoW origin ledger",
    "npm run excal:create2 — probe CREATE2 (dry-run default)",
    "Fund operator L1 wallet with real ETH for gas before EXCAL_LIVE=1 CREATE2 broadcast.",
  ];
  if (!input.probe.live) {
    next.push("Set POS_EVIDENCE_LIVE=1 to attempt live anchor probe (still fail-closed without gas).");
  }

  return {
    kind: "pos-evidence",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode: input.probe.live ? "live" : "dry-run",
    verdict,
    honestSummary,
    tetraPow: {
      tipHash,
      height: input.tetra.height,
      quantumRoot: input.tetra.tip.quantumRoot,
      predictedL1InNodes: excalNodeAnchor,
      artifact: TETRA_POW_PATH,
    },
    predictedL1: {
      create2Address: predictedL1,
      create2Salt,
      factory: CREATE2_FACTORY,
      hasCode: input.probe.predictedHasCode,
      wei: input.probe.predictedWei.toString(),
      predictedBeaconSlot,
      predictedExecutionBlock,
      predictedAttestationHash,
      liveExecutionBlock: input.probe.liveExecutionBlock,
    },
    booty137: {
      canonicalEth: CANONICAL_BOOTY_ETH,
      classification: "proof_ledger_only",
      spendableOnL1: false,
      stateSig,
      skyntLedger: SKYNT_LEDGER_ADDR,
      vault: TREASURE_VAULT,
      artifact: PROVENANCE_CHAIN_PATH,
      provenanceVerdict: input.provenance.verdict,
    },
    crossReference: {
      attestationHash,
      links,
      tipHashAnchorsExcalNode,
      excalNodeMatchesCreate2,
      stateSigMatchesProvenance,
    },
    posMine: {
      attempted: true,
      blockProposed: false,
      attestationBroadcast: false,
      operatorFunded,
      operatorAddress: input.probe.operatorAddress,
      blockers,
    },
    honesty: {
      doesNotMint137Eth: true,
      notSpendableL1Eth: true,
      create2NotDeployed,
      note: "PoS evidence cross-references Tetra-PoW tip to predicted L1 CREATE2 and 137 ETH proof ledger. No validator attestation was broadcast. No mainnet ETH was mined or claimed.",
    },
    next,
  };
}

/** Trace lines for /chipset PoS evidence lab run. */
export function posEvidenceTraceLines(evidence: PosEvidence): string[] {
  return [
    "PoS EVIDENCE — Tetra-PoW tip → predicted L1 → 137 ETH proof ledger",
    `verdict:     ${evidence.verdict}`,
    `mode:        ${evidence.mode}`,
    `tip hash:    ${evidence.tetraPow.tipHash}`,
    `height:      ${evidence.tetraPow.height}`,
    `CREATE2:     ${evidence.predictedL1.create2Address}  code=${evidence.predictedL1.hasCode}`,
    `pred slot:   ${evidence.predictedL1.predictedBeaconSlot} (prediction only)`,
    `pred block:  ${evidence.predictedL1.predictedExecutionBlock}`,
    `attest hash: ${evidence.crossReference.attestationHash}`,
    `pos hash:    ${evidence.predictedL1.predictedAttestationHash}`,
    `stateSig:    ${evidence.booty137.stateSig.slice(0, 22)}…`,
    `137 ETH:     ${evidence.booty137.canonicalEth} — ${evidence.booty137.classification} (NOT spendable L1)`,
    `PoS mined:   no — blockProposed=false attestationBroadcast=false`,
    ...evidence.crossReference.links.map(
      (l) => `${l.verified ? "✓" : "⊘"} ${l.label}: ${l.detail.slice(0, 72)}…`,
    ),
    evidence.honesty.note,
  ];
}
