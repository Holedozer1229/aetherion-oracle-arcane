/**
 * Canonical StarkNet / SNARK claim evidence — binds PoS cross-ref, SKYNT provenance,
 * spendability paths, and claimStarkProof preconditions into one honest bundle.
 *
 * 137.190325 ETH = SKYNT / stark-bridge PROOF-LEDGER only — NOT spendable L1 unless
 * real on-chain preconditions are met. No fake txs or simulated successful claims.
 */

import { keccak256, stringToHex, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "../pirateTreasureFunding";
import { EXCAL_CREATE2_PREDICTED } from "../eip7949Excal";
import { PROVENANCE_CHAIN_PATH, UNIFIED_STATE_SIG } from "../skyntProvenance";
import {
  CLAIM_TX_VALUE_WEI,
  SKYNT_LEDGER_ADDR,
  validateStarkBridgeClaim,
  ZKSTARKNET_BRIDGE_CONTRACT,
  ZKSYNC_ERA_CHAIN_ID,
  type StarkBridgeClaimInput,
  type ZkStarknetMainnetClaim,
} from "../zkStarknetClaim";
import { TETRA_POW_PATH } from "../tetraPow";
import {
  POS_ATTESTATION_PREFIX,
  POS_EVIDENCE_PATH,
  buildPosAttestationHash,
  type PosEvidence,
} from "./posEvidence";
import {
  SPENDABILITY_PLAYBOOK_PATH,
  type SpendabilityPath,
  type SpendabilityPathId,
  type SpendabilityPlaybook,
} from "./spendabilityPlaybook";

export const STARKNET_CLAIM_EVIDENCE_PATH = "/treasure/starknet-claim-evidence.json";
export const CADUCEUS_SEAL_PREFIX = "caduceus.seal.v1";
export const STARKNET_CLAIM_PREFIX = "starknet-claim-evidence-v1";

export type StarknetClaimVerdict = "CLAIMABLE" | "EVIDENCE_ONLY" | "NOT_SPENDABLE";

export type ClaimPrecondition = {
  id: string;
  label: string;
  met: boolean;
  required: boolean;
  detail: string;
  spendabilityPathId?: SpendabilityPathId;
  artifact?: string;
};

export type StarknetClaimEvidence = {
  kind: "starknet-claim-evidence";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  verdict: StarknetClaimVerdict;
  honestSummary: string;
  posEvidence: {
    artifact: typeof POS_EVIDENCE_PATH;
    verdict: PosEvidence["verdict"] | "MISSING";
    attestationHash: Hex | null;
    tipHash: string | null;
    create2Address: string;
    excalNodeMatchesCreate2: boolean;
  };
  caduceusSeal: {
    prefix: typeof CADUCEUS_SEAL_PREFIX;
    sealHash: Hex;
    binds: string[];
    note: string;
  };
  tetraPow: {
    artifact: typeof TETRA_POW_PATH;
    tipHash: string | null;
    predictedL1: string;
  };
  predictedL1: {
    create2Address: typeof EXCAL_CREATE2_PREDICTED;
    hasCode: boolean;
    wei: string;
  };
  skyntProvenance: {
    artifact: typeof PROVENANCE_CHAIN_PATH;
    stateSig: string;
    skyntLedger: string;
    onChainL1TxFound: number;
    provenanceVerdict: string;
    linkCount: number;
  };
  starkClaim: {
    artifact: string;
    starkBridgeArtifact: string;
    amountEth: number;
    contract: string;
    chainId: number;
    function: "claimStarkProof";
    valueWei: string;
    calldataPresent: boolean;
    guardianQuorumMet: boolean;
    queriesVerified: number;
    starkProofValid: boolean;
    vaultIsEoa: boolean;
    vaultHasContractCode: boolean;
    contractBalanceEth: number;
    claimStatus: ZkStarknetMainnetClaim["mainnetClaim"]["status"] | "MISSING";
  };
  spendabilityCrossRef: {
    artifact: typeof SPENDABILITY_PLAYBOOK_PATH;
    playbookVerdict: SpendabilityPlaybook["verdict"] | "MISSING";
    starkBridgePathFeasibility: SpendabilityPath["feasibility"] | "MISSING";
    pathSummary: {
      total: number;
      viableWithRealFunds: number;
      microDustOnly: number;
      attestationOnly: number;
      blocked: number;
      refused: number;
    };
  };
  preconditions: ClaimPrecondition[];
  preconditionsMet: number;
  preconditionsRequired: number;
  honesty: {
    doesNotMint137Eth: true;
    notSpendableL1Eth: boolean;
    proofLedgerOnly: true;
    bitcoinGenesisAttestationOnly: true;
    noFakeSuccessfulClaim: true;
    note: string;
  };
  next: string[];
};

export type StarknetClaimEvidenceInput = {
  posEvidence: PosEvidence | null;
  spendability: SpendabilityPlaybook | null;
  provenance: {
    stateSig: string;
    verdict: string;
    onChainL1TxFound?: number;
    links?: unknown[];
  };
  starkBridge: StarkBridgeClaimInput | null;
  zkClaim: ZkStarknetMainnetClaim | null;
  probe: {
    vaultHasCode: boolean;
    vaultIsEoa: boolean;
    vaultBalanceEth: number;
    vaultZkBalanceEth: number;
    operatorFunded: boolean;
    create2HasCode: boolean;
    create2Wei: bigint;
    simulationPassed?: boolean;
    live?: boolean;
  };
  tetra?: {
    tipHash: string;
    predictedL1: string;
  } | null;
  updatedAt?: string;
};

/** Caduceus seal digest binding PoS attestation → Stark claim → canonical booty. */
export function buildCaduceusSealHash(input: {
  posAttestationHash: Hex;
  stateSig: string;
  lockCommitment: string;
  canonicalEth?: number;
}): Hex {
  const payload = [
    CADUCEUS_SEAL_PREFIX,
    input.posAttestationHash.toLowerCase(),
    input.stateSig.toLowerCase(),
    input.lockCommitment.toLowerCase().replace(/^0x/, ""),
    String(input.canonicalEth ?? CANONICAL_BOOTY_ETH),
  ].join("|");
  return keccak256(stringToHex(payload));
}

/** Canonical bundle digest for the evidence artifact. */
export function buildStarknetClaimBundleHash(input: {
  caduceusSealHash: Hex;
  preconditionsMet: number;
  preconditionsRequired: number;
  verdict: StarknetClaimVerdict;
}): Hex {
  const payload = [
    STARKNET_CLAIM_PREFIX,
    input.caduceusSealHash.toLowerCase(),
    `${input.preconditionsMet}/${input.preconditionsRequired}`,
    input.verdict,
  ].join("|");
  return keccak256(stringToHex(payload));
}

export function buildClaimPreconditions(input: StarknetClaimEvidenceInput): ClaimPrecondition[] {
  const starkErrors = input.starkBridge ? validateStarkBridgeClaim(input.starkBridge) : ["missing stark bridge"];
  const starkProofValid = starkErrors.length === 0;
  const guardianQuorumMet = input.starkBridge?.guardianQuorum?.met ?? false;
  const queriesVerified =
    input.starkBridge?.starkProof?.queries?.filter((q) => q.verified).length ?? 0;
  const stateSigMatches =
    (input.provenance.stateSig ?? "").toLowerCase() === UNIFIED_STATE_SIG.toLowerCase();
  const contractBalanceOk =
    input.probe.vaultBalanceEth >= CANONICAL_BOOTY_ETH - 0.001 ||
    input.probe.vaultZkBalanceEth >= CANONICAL_BOOTY_ETH - 0.001;
  const vaultIsContract = input.probe.vaultHasCode && !input.probe.vaultIsEoa;

  return [
    {
      id: "stark-proof-valid",
      label: "Stark bridge proof validates (guardian quorum + queries)",
      met: starkProofValid && guardianQuorumMet && queriesVerified >= 5,
      required: true,
      detail:
        starkProofValid && guardianQuorumMet
          ? `${queriesVerified} queries verified; guardian quorum met`
          : `Validation errors: ${starkErrors.join("; ") || "guardian/queries fail"}`,
      spendabilityPathId: "stark-bridge-claim",
      artifact: "/treasure/stark-bridge-claim-1814332222_88b0.json",
    },
    {
      id: "statesig-provenance",
      label: "stateSig matches SKYNT provenance chain",
      met: stateSigMatches,
      required: true,
      detail: stateSigMatches
        ? `Unified stateSig ${UNIFIED_STATE_SIG.slice(0, 18)}… verified`
        : "stateSig mismatch vs canonical provenance",
      artifact: PROVENANCE_CHAIN_PATH,
    },
    {
      id: "vault-is-contract",
      label: "Vault address holds bridge contract code (not bare EOA)",
      met: vaultIsContract,
      required: true,
      detail: input.probe.vaultIsEoa
        ? `${TREASURE_VAULT} is EOA — claimStarkProof reverts without deployed bridge`
        : vaultIsContract
          ? "Vault has contract bytecode"
          : "Vault has no contract code",
      spendabilityPathId: "stark-bridge-claim",
    },
    {
      id: "contract-holds-137",
      label: "Bridge contract balance ≥ 137.190325 ETH",
      met: contractBalanceOk,
      required: true,
      detail: `Vault L1 ${input.probe.vaultBalanceEth.toFixed(6)} ETH; zkSync ${input.probe.vaultZkBalanceEth.toFixed(6)} ETH — need ${CANONICAL_BOOTY_ETH} ETH in contract`,
      spendabilityPathId: "stark-bridge-claim",
    },
    {
      id: "claim-calldata-ready",
      label: "claimStarkProof calldata generated (valueWei=0)",
      met: Boolean(input.zkClaim?.mainnetClaim?.calldata) && input.zkClaim?.mainnetClaim?.valueWei === CLAIM_TX_VALUE_WEI,
      required: true,
      detail: input.zkClaim?.mainnetClaim?.calldata
        ? `Calldata ready; valueWei=${CLAIM_TX_VALUE_WEI} — release FROM contract balance`
        : "Missing zkstarknet-mainnet-claim.json calldata",
      artifact: "/treasure/zkstarknet-mainnet-claim.json",
    },
    {
      id: "operator-gas",
      label: "Operator EOA funded for zkSync Era tx gas",
      met: input.probe.operatorFunded,
      required: true,
      detail: input.probe.operatorFunded
        ? "Operator has L1/zkSync gas for broadcast"
        : "Operator unfunded — dry-run only",
      spendabilityPathId: "external-operator-funding",
    },
    {
      id: "pos-crossref",
      label: "PoS evidence cross-ref (Tetra tip → CREATE2 → stateSig)",
      met:
        (input.posEvidence?.crossReference.links.filter((l) => l.verified).length ?? 0) >= 3 ||
        Boolean(input.tetra?.tipHash && input.probe.create2HasCode === false),
      required: false,
      detail: input.posEvidence
        ? `PoS verdict ${input.posEvidence.verdict}; ${input.posEvidence.crossReference.links.filter((l) => l.verified).length} links verified`
        : "PoS evidence artifact missing — run npm run pos:evidence",
      artifact: POS_EVIDENCE_PATH,
    },
    {
      id: "create2-anchor",
      label: "EXCAL CREATE2 L1 anchor deployed",
      met: input.probe.create2HasCode,
      required: false,
      detail: input.probe.create2HasCode
        ? `CREATE2 ${EXCAL_CREATE2_PREDICTED} has code`
        : "CREATE2 predicted address has no code — evidence anchor only",
      spendabilityPathId: "excal-create2-deploy",
    },
    {
      id: "simulation-pass",
      label: "eth_call simulation of claimStarkProof succeeds",
      met: input.probe.simulationPassed === true,
      required: true,
      detail:
        input.probe.simulationPassed === true
          ? "Simulation returned success"
          : input.probe.simulationPassed === false
            ? "Simulation reverted — claim not live-viable"
            : "Simulation not run (dry-run default)",
    },
    {
      id: "proof-ledger-not-collateral",
      label: "137 ETH proof-ledger NOT accepted as on-chain collateral",
      met: true,
      required: true,
      detail: "Honesty rail — attestation JSON is never DeFi collateral",
      spendabilityPathId: "proof-ledger-as-collateral",
    },
    {
      id: "no-genesis-sweep",
      label: "Bitcoin genesis attestation only — never sweep",
      met: true,
      required: true,
      detail: "1A1zP1… is unspendable by consensus; BIP-322 attestation only",
      spendabilityPathId: "bitcoin-genesis-sweep",
    },
  ];
}

function summarizeSpendabilityPaths(
  playbook: SpendabilityPlaybook | null,
): StarknetClaimEvidence["spendabilityCrossRef"]["pathSummary"] {
  const paths = playbook?.paths ?? [];
  return {
    total: paths.length,
    viableWithRealFunds: paths.filter((p) => p.feasibility === "viable-with-real-funds").length,
    microDustOnly: paths.filter((p) => p.feasibility === "micro-dust-only").length,
    attestationOnly: paths.filter((p) => p.feasibility === "attestation-only").length,
    blocked: paths.filter((p) => p.feasibility === "blocked").length,
    refused: paths.filter((p) => p.feasibility === "refused").length,
  };
}

export function deriveStarknetClaimVerdict(
  preconditions: ClaimPrecondition[],
  spendability: SpendabilityPlaybook | null,
): StarknetClaimVerdict {
  const required = preconditions.filter((p) => p.required);
  const requiredMet = required.filter((p) => p.met).length;
  const allRequiredMet = requiredMet === required.length;

  if (allRequiredMet) {
    return "CLAIMABLE";
  }

  const proofArtifactsOk = preconditions
    .filter((p) => p.id === "stark-proof-valid" || p.id === "statesig-provenance" || p.id === "claim-calldata-ready")
    .every((p) => p.met);

  if (proofArtifactsOk) {
    return "EVIDENCE_ONLY";
  }

  if (spendability?.verdict === "NOT_SPENDABLE" || spendability?.proofLedger.spendableOnL1 === false) {
    return "NOT_SPENDABLE";
  }

  return "EVIDENCE_ONLY";
}

export function buildStarknetClaimEvidence(input: StarknetClaimEvidenceInput): StarknetClaimEvidence {
  const preconditions = buildClaimPreconditions(input);
  const preconditionsRequired = preconditions.filter((p) => p.required).length;
  const preconditionsMet = preconditions.filter((p) => p.met).length;
  const verdict = deriveStarknetClaimVerdict(preconditions, input.spendability);

  const tipHash =
    input.posEvidence?.tetraPow.tipHash ?? input.tetra?.tipHash ?? null;
  const predictedL1 =
    input.posEvidence?.predictedL1.create2Address ??
    input.tetra?.predictedL1 ??
    EXCAL_CREATE2_PREDICTED;

  const posAttestationHash =
    input.posEvidence?.crossReference.attestationHash ??
    (tipHash
      ? buildPosAttestationHash({
          tipHash,
          predictedL1,
          stateSig: input.provenance.stateSig,
        })
      : null);

  const lockCommitment = input.starkBridge?.lock?.commitment ?? input.zkClaim?.lock?.commitment ?? "0x0";
  const caduceusSealHash = buildCaduceusSealHash({
    posAttestationHash: posAttestationHash ?? (`0x${"00".repeat(32)}` as Hex),
    stateSig: input.provenance.stateSig,
    lockCommitment: lockCommitment.startsWith("0x") ? lockCommitment : `0x${lockCommitment}`,
  });

  buildStarknetClaimBundleHash({
    caduceusSealHash,
    preconditionsMet,
    preconditionsRequired,
    verdict,
  });

  const starkBridgePath = input.spendability?.paths.find((p) => p.id === "stark-bridge-claim");
  const pathSummary = summarizeSpendabilityPaths(input.spendability);

  const honestSummary =
    verdict === "CLAIMABLE"
      ? "All required claimStarkProof preconditions met on-chain. Operator may broadcast with explicit live flag."
      : verdict === "EVIDENCE_ONLY"
        ? `Stark/SKYNT proof artifacts validate and cross-reference Tetra-PoW → CREATE2 → stateSig → ${CANONICAL_BOOTY_ETH} ETH proof ledger. Vault is EOA / contract unfunded — claimStarkProof NOT live-viable. ${preconditionsMet}/${preconditions.length} preconditions met.`
        : `${CANONICAL_BOOTY_ETH} ETH remains proof-ledger only. No on-chain path unlocks canonical booty. Spendability verdict: ${input.spendability?.verdict ?? "UNKNOWN"}.`;

  const notSpendableL1 =
    verdict !== "CLAIMABLE" || input.spendability?.proofLedger.spendableOnL1 === false;

  return {
    kind: "starknet-claim-evidence",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode: input.probe.live ? "live" : "dry-run",
    verdict,
    honestSummary,
    posEvidence: {
      artifact: POS_EVIDENCE_PATH,
      verdict: input.posEvidence?.verdict ?? "MISSING",
      attestationHash: posAttestationHash,
      tipHash,
      create2Address: predictedL1,
      excalNodeMatchesCreate2: input.posEvidence?.crossReference.excalNodeMatchesCreate2 ?? false,
    },
    caduceusSeal: {
      prefix: CADUCEUS_SEAL_PREFIX,
      sealHash: caduceusSealHash,
      binds: [
        POS_ATTESTATION_PREFIX,
        CADUCEUS_SEAL_PREFIX,
        "claimStarkProof",
        String(CANONICAL_BOOTY_ETH),
      ],
      note: "Caduceus seal binds PoS attestation to Stark claim preconditions — evidence only unless all required checks pass.",
    },
    tetraPow: {
      artifact: TETRA_POW_PATH,
      tipHash,
      predictedL1,
    },
    predictedL1: {
      create2Address: EXCAL_CREATE2_PREDICTED,
      hasCode: input.probe.create2HasCode,
      wei: input.probe.create2Wei.toString(),
    },
    skyntProvenance: {
      artifact: PROVENANCE_CHAIN_PATH,
      stateSig: input.provenance.stateSig,
      skyntLedger: SKYNT_LEDGER_ADDR,
      onChainL1TxFound: input.provenance.onChainL1TxFound ?? 0,
      provenanceVerdict: input.provenance.verdict,
      linkCount: input.provenance.links?.length ?? 0,
    },
    starkClaim: {
      artifact: "/treasure/zkstarknet-mainnet-claim.json",
      starkBridgeArtifact: "/treasure/stark-bridge-claim-1814332222_88b0.json",
      amountEth: input.zkClaim?.amountEth ?? CANONICAL_BOOTY_ETH,
      contract: ZKSTARKNET_BRIDGE_CONTRACT,
      chainId: ZKSYNC_ERA_CHAIN_ID,
      function: "claimStarkProof",
      valueWei: CLAIM_TX_VALUE_WEI,
      calldataPresent: Boolean(input.zkClaim?.mainnetClaim?.calldata),
      guardianQuorumMet: input.starkBridge?.guardianQuorum?.met ?? false,
      queriesVerified: input.starkBridge?.starkProof?.queries?.filter((q) => q.verified).length ?? 0,
      starkProofValid: input.starkBridge ? validateStarkBridgeClaim(input.starkBridge).length === 0 : false,
      vaultIsEoa: input.probe.vaultIsEoa,
      vaultHasContractCode: input.probe.vaultHasCode && !input.probe.vaultIsEoa,
      contractBalanceEth: Math.max(input.probe.vaultBalanceEth, input.probe.vaultZkBalanceEth),
      claimStatus: input.zkClaim?.mainnetClaim?.status ?? "MISSING",
    },
    spendabilityCrossRef: {
      artifact: SPENDABILITY_PLAYBOOK_PATH,
      playbookVerdict: input.spendability?.verdict ?? "MISSING",
      starkBridgePathFeasibility: starkBridgePath?.feasibility ?? "MISSING",
      pathSummary,
    },
    preconditions,
    preconditionsMet,
    preconditionsRequired,
    honesty: {
      doesNotMint137Eth: true,
      notSpendableL1Eth: notSpendableL1,
      proofLedgerOnly: true,
      bitcoinGenesisAttestationOnly: true,
      noFakeSuccessfulClaim: true,
      note:
        verdict === "CLAIMABLE"
          ? "Live claim requires explicit INJECT_LIVE=1 / funded operator — artifact records preconditions only."
          : `${CANONICAL_BOOTY_ETH} ETH is documented in proof artifacts only. claimStarkProof releases FROM contract balance (valueWei=0). Vault EOA + zero contract balance = NOT_SPENDABLE on L1.`,
    },
    next: [
      "npm run starknet:claim-evidence — refresh canonical bundle",
      "npm run spendability:audit — refresh L1 path rankings",
      "npm run pos:evidence — refresh PoS cross-reference",
      "npm run claim:zkstarknet — simulate claim (dry-run default)",
      "Fund operator + deploy bridge (npm run inject:booty) before any live claim",
      "Do NOT sweep Bitcoin genesis — attestation only",
    ],
  };
}

/** Trace lines for /chipset lab or CLI. */
export function starknetClaimEvidenceTraceLines(evidence: StarknetClaimEvidence): string[] {
  return [
    "STARKNET CLAIM EVIDENCE — canonical PoS + SKYNT + claimStarkProof bundle",
    `verdict:     ${evidence.verdict}`,
    `mode:        ${evidence.mode}`,
    `137 ETH:     ${evidence.starkClaim.amountEth} — proof-ledger (${evidence.honesty.notSpendableL1Eth ? "NOT spendable L1" : "preconditions met"})`,
    `PoS:         ${evidence.posEvidence.verdict}  tip=${evidence.posEvidence.tipHash?.slice(0, 16) ?? "—"}…`,
    `Caduceus:    ${evidence.caduceusSeal.sealHash.slice(0, 22)}…`,
    `CREATE2:     ${evidence.predictedL1.create2Address}  code=${evidence.predictedL1.hasCode}`,
    `Vault:       ${evidence.starkClaim.contract}  EOA=${evidence.starkClaim.vaultIsEoa}  bal=${evidence.starkClaim.contractBalanceEth.toFixed(6)} ETH`,
    `claimStark:  valueWei=${evidence.starkClaim.valueWei}  calldata=${evidence.starkClaim.calldataPresent}  proof=${evidence.starkClaim.starkProofValid}`,
    `Spend paths: ${evidence.spendabilityCrossRef.pathSummary.total} total · ${evidence.spendabilityCrossRef.pathSummary.blocked} blocked · ${evidence.spendabilityCrossRef.pathSummary.refused} refused`,
    `Preconds:    ${evidence.preconditionsMet}/${evidence.preconditions.length} met (${evidence.preconditionsRequired} required)`,
    ...evidence.preconditions
      .filter((p) => p.required)
      .map((p) => `  ${p.met ? "✓" : "⊘"} ${p.label}`),
    evidence.honesty.note,
  ];
}
