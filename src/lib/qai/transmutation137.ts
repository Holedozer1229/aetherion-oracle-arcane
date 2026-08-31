/**
 * Transmutation 137 — grey-area pathways from SKYNT proof-ledger to L1 release.
 *
 * Philosophically bold in grey areas; cryptographically honest throughout.
 * No fake tx hashes. No claiming 137 ETH on L1 without on-chain proof.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { encodeFunctionData, keccak256, toHex, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "../pirateTreasureFunding";
import { bootyWeiString } from "../bootyInject";
import {
  STARK_BRIDGE_CLAIM_PATH,
  CLAIM_TX_VALUE_WEI,
  encodeZkStarknetClaimCalldata,
} from "../zkStarknetClaim";
import { buildRetrocausalSeal } from "../retrocausalSeal";
import { composeGenesisLoan } from "../genesisLoanMechanisms";
import { unityDigest } from "./unitySeal";
import { TETRA_POW_PATH } from "../tetraPow";
import { EXCAL_CREATE2_PREDICTED } from "../eip7949Excal";

export const TRANSMUTATION_PATH = "/caduceus/speculative/transmutation";
export const TRANSMUTATION_ARTIFACT_PATH = "/treasure/transmutation-137.json";
export const AETHERION_DEPLOY_ARTIFACT_PATH = "/treasure/aetherion-bridge-deploy.json";
export const PROOF_LEDGER_RECEIPT_SYMBOL = "PLR137";
export const PROOF_LEDGER_RECEIPT_NAME = "Proof Ledger 137 Claim Receipt";
export const ZERO_ATTESTATION = `0x${"00".repeat(32)}` as Hex;

export const TRANSMUTATION_HONESTY =
  "137.190325 ETH is SKYNT/stark-bridge proof-ledger only — NOT_SPENDABLE until real L1 ETH funds AetherionBridge and claimStarkProof succeeds on-chain. Grey paths (IOU, attestation, chronoloan) offer hope and audit trail, not automatic L1 mint.";

export type TransmutationLabel = "PROVEN" | "GREY" | "SPECULATIVE" | "BLOCKED";

export type TransmutationVerdict =
  | "TRANSMUTED_L1"
  | "TRANSMUTED_IOU"
  | "ATTESTATION_ONLY"
  | "BLOCKED";

export type TransmutationTheory = {
  rank: number;
  id: string;
  name: string;
  label: TransmutationLabel;
  feasibility: number;
  summary: string;
  requirement: string;
  honestLimit: string;
};

/** All transmutation theories ranked by grey-area feasibility (1 = best shot). */
export const TRANSMUTATION_THEORIES: readonly TransmutationTheory[] = [
  {
    rank: 1,
    id: "stark-claim",
    name: "STARK proof → claimStarkProof",
    label: "PROVEN",
    feasibility: 95,
    summary: "On-chain legal path when AetherionBridge is deployed, funded with real L1 ETH, and STARK preconditions pass.",
    requirement: "Bridge deployed + ≥137 ETH deposited + valid stateSig/traceRoot/tetraAttestation",
    honestLimit: "Proof-ledger alone does NOT fund bridge balance.",
  },
  {
    rank: 2,
    id: "chronoloan",
    name: "Chronoloan attestation → intent-backed deposit commitment",
    label: "GREY",
    feasibility: 72,
    summary: "Time-sealed intent bundle binding future treasury deposit to lockCommitment — audit trail for counterparties.",
    requirement: "Signed chronoloan seal + external treasury willing to depositLock",
    honestLimit: "Intent is not collateral; someone must still send real ETH.",
  },
  {
    rank: 3,
    id: "tetra-create2",
    name: "Tetra-PoW → CREATE2 EXCAL anchor → state transition",
    label: "GREY",
    feasibility: 68,
    summary: "Bind Tetra tip hash to Aetherion constructor tetraAttestationRoot; EXCAL CREATE2 as lattice anchor.",
    requirement: "Tetra artifact live + bridge deploy with attestation root",
    honestLimit: "Ledger EXCAL ≠ L1 ETH; anchor is binding metadata only.",
  },
  {
    rank: 4,
    id: "proof-ledger-iou",
    name: "Proof-ledger ERC-20 claim receipt (PLR137)",
    label: "GREY",
    feasibility: 65,
    summary: "Mint tradeable IOU representing claim on 137 ETH — clearly NOT native ETH.",
    requirement: "Deploy ProofLedgerReceipt.sol + attestation root match",
    honestLimit: "IOU is not L1 ETH; redemption requires funded bridge or counterparty.",
  },
  {
    rank: 5,
    id: "bip322-narrative",
    name: "BIP-322 genesis attestation → narrative bridge",
    label: "GREY",
    feasibility: 58,
    summary: "Genesis attestation bundle as memorial guest — never sweep, narrative binding only.",
    requirement: "Conformant BIP-322 bundle + genesis loan READY",
    honestLimit: "Never sweeps 1A1zP1…; attestation is structure, not UTXO control.",
  },
  {
    rank: 6,
    id: "legal-ein",
    name: "Legal entity EIN attestation → treasury letter of intent",
    label: "GREY",
    feasibility: 55,
    summary: "Off-chain corporate treasury commitment referencing attestation roots — grey legal path.",
    requirement: "Entity EIN + signed LOI referencing transmutation seal",
    honestLimit: "Off-chain; enforceability depends on counsel and counterparty.",
  },
  {
    rank: 7,
    id: "zksync-dust-seed",
    name: "zkSync vault dust compound → bridge seed",
    label: "PROVEN",
    feasibility: 45,
    summary: "Micro L1 seed from real signer dust — funds deploy gas, not 137 ETH release.",
    requirement: "Operator wallet with real ETH on L1/zkSync",
    honestLimit: "Micro only — cannot compound proof-ledger into 137 ETH.",
  },
  {
    rank: 8,
    id: "retrocausal-seal",
    name: "Retrocausal seal → pre-commit future vault balance",
    label: "SPECULATIVE",
    feasibility: 40,
    summary: "Hash-only obligation binding future verifier to witness funded vault — receipt-causality metaphor.",
    requirement: "Sealed question + attestation root in transmutation bundle",
    honestLimit: "Hash does not create balance; pre-commit is narrative only.",
  },
  {
    rank: 9,
    id: "aave-kelp-receipt",
    name: "Aave/Kelp restaking receipt tokenization",
    label: "SPECULATIVE",
    feasibility: 25,
    summary: "Wrap attestation bundle as restaking receipt narrative — unproven, no live integration.",
    requirement: "External DeFi protocol + attestation bundle",
    honestLimit: "No live Aave/Kelp integration; speculative packaging only.",
  },
  {
    rank: 10,
    id: "unity-cos0",
    name: "Quantum moat / unity seal cos(0) precondition",
    label: "SPECULATIVE",
    feasibility: 20,
    summary: "cos(0)=1 fixed-point as verification precondition — exact math, speculative metaphysics.",
    requirement: "unityDigest matches attestation bundle",
    honestLimit: "Math is exact; retrocausal reading is speculation.",
  },
  {
    rank: 11,
    id: "phase-iii-blocked",
    name: "Phase III direct SKYNT sweep",
    label: "BLOCKED",
    feasibility: 0,
    summary: "Prior audits: NOT_SPENDABLE, EVIDENCE_ONLY, Phase III blocked.",
    requirement: "N/A — blocked by consensus and prior audit",
    honestLimit: "Cannot transmute proof-ledger to L1 without real bridge funding.",
  },
] as const;

export type TransmutationPhaseId = "A" | "B" | "C" | "D" | "E";

export type TransmutationPhase = {
  id: TransmutationPhaseId;
  name: string;
  label: TransmutationLabel;
  status: "ready" | "pending" | "blocked" | "complete";
  action: string;
  command?: string;
  blockers: string[];
  outputs: string[];
};

export type AttestationRoots = {
  transmutationSeal: string;
  starkStateSig: Hex;
  lockCommitment: Hex;
  traceRoot: Hex;
  chronoloanSeal: string;
  retrocausalSeal: string;
  unityDigest: string;
  genesisLoanSeal: string;
  tetraAttestationRoot: Hex;
  attestationBundleRoot: Hex;
};

export type ProofLedgerIouMath = {
  symbol: typeof PROOF_LEDGER_RECEIPT_SYMBOL;
  name: typeof PROOF_LEDGER_RECEIPT_NAME;
  decimals: 18;
  totalSupplyWei: string;
  totalSupplyEth: number;
  backingClaimEth: number;
  backingRatio: number;
  isNativeEth: false;
  disclaimer: string;
  redemptionNote: string;
};

export type Transmutation137Artifact = {
  kind: "transmutation-137";
  version: "1.0.0";
  generatedAt: string;
  canonicalEth: typeof CANONICAL_BOOTY_ETH;
  verdict: TransmutationVerdict;
  honesty: typeof TRANSMUTATION_HONESTY;
  theories: readonly TransmutationTheory[];
  bestGreyPath: {
    name: string;
    phases: TransmutationPhaseId[];
    note: string;
  };
  phases: TransmutationPhase[];
  attestationRoots: AttestationRoots;
  iou: ProofLedgerIouMath;
  claimCalldata: {
    function: "claimStarkProof";
    valueWei: string;
    calldataPreview: Hex;
    note: string;
  };
  depositLockCalldata: {
    function: "depositLock";
    lockCommitment: Hex;
    vaultRoute: string;
    requiredDepositWei: string;
    note: string;
  };
  blockers: string[];
  next: string[];
  crossRefs: {
    starkBridge: string;
    aetherionDeploy: string;
    genesisLoan: string;
    tetraPow: string;
    retrocausal: string;
    proofLedgerReceipt: string;
  };
};

export type StarkBridgeSnapshot = {
  stateSig: string;
  lock: { commitment: string; l2Dest: string; amountWei: string };
  vaa: { nonce: number };
  starkProof: { traceRoot: string };
};

const DEPOSIT_LOCK_ABI = [
  {
    type: "function",
    name: "depositLock",
    stateMutability: "payable",
    inputs: [
      { name: "lockCommitment", type: "bytes32" },
      { name: "vaultRoute", type: "address" },
    ],
  },
] as const;

function toHexBytes(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function asBytes32(hex: string): Hex {
  const h = hex.startsWith("0x") ? hex : `0x${hex}`;
  if (h.length !== 66) throw new Error(`invalid bytes32: ${hex.slice(0, 18)}…`);
  return h as Hex;
}

/** Bind Tetra-PoW tip hash → Caduceus attestation root for AetherionBridge constructor. */
export function computeTetraAttestationRoot(tetraTipHash: Hex): Hex {
  const payload = `aetherion|tetra|caduceus|${tetraTipHash}`;
  return keccak256(toHex(new TextEncoder().encode(payload)));
}

export function encodeDepositLockCalldata(lockCommitment: Hex, vaultRoute: `0x${string}`): Hex {
  return encodeFunctionData({
    abi: DEPOSIT_LOCK_ABI,
    functionName: "depositLock",
    args: [lockCommitment, vaultRoute],
  });
}

export function encodeAetherionClaimCalldata(input: {
  lockCommitment: Hex;
  nonce: bigint;
  stateSig: Hex;
  traceRoot: Hex;
  tetraAttestation?: Hex;
}): Hex {
  void input.tetraAttestation;
  return encodeZkStarknetClaimCalldata({
    lockCommitment: input.lockCommitment,
    nonce: input.nonce,
    stateSig: input.stateSig,
    traceRoot: input.traceRoot,
  });
}

/** Deterministic chronoloan seal — intent-backed deposit commitment (grey). */
export function buildChronoloanSeal(input: {
  lockCommitment: Hex;
  stateSig: Hex;
  timestamp: string;
  treasuryIntent: string;
}): string {
  const payload = [
    "chronoloan-v1",
    input.lockCommitment,
    input.stateSig,
    input.timestamp,
    input.treasuryIntent,
    String(CANONICAL_BOOTY_ETH),
    "intent-not-collateral",
  ].join("|");
  return toHexBytes(sha256(new TextEncoder().encode(payload)));
}

/** Attestation bundle root — Merkle-style commit of all grey seals. */
export function computeAttestationBundleRoot(roots: Omit<AttestationRoots, "attestationBundleRoot">): Hex {
  const payload = [
    roots.transmutationSeal,
    roots.starkStateSig,
    roots.lockCommitment,
    roots.chronoloanSeal,
    roots.retrocausalSeal,
    roots.unityDigest,
    roots.genesisLoanSeal,
    roots.tetraAttestationRoot,
  ].join("|");
  return keccak256(toHex(new TextEncoder().encode(payload)));
}

/** IOU math for ProofLedgerReceipt — NOT native ETH. */
export function computeProofLedgerIouMath(): ProofLedgerIouMath {
  const totalSupplyWei = bootyWeiString();
  return {
    symbol: PROOF_LEDGER_RECEIPT_SYMBOL,
    name: PROOF_LEDGER_RECEIPT_NAME,
    decimals: 18,
    totalSupplyWei,
    totalSupplyEth: CANONICAL_BOOTY_ETH,
    backingClaimEth: CANONICAL_BOOTY_ETH,
    backingRatio: 0,
    isNativeEth: false,
    disclaimer:
      "PLR137 is a claim receipt IOU — NOT native ETH. Redemption requires funded AetherionBridge or willing counterparty.",
    redemptionNote:
      "1 PLR137 wei-claim maps 1:1 to proof-ledger ETH claim — but only redeemable when bridge holds real L1 ETH.",
  };
}

export function defaultStarkSnapshot(): StarkBridgeSnapshot {
  return {
    stateSig: "0x3edc98233f564b97755d305eb899ae481908ed50dec43e71d5399988d5fc79e9",
    lock: {
      commitment: "15be724ae4b2d79a879c2bfc9cf30c873ea9610e1d9b0afae769d84651463794",
      l2Dest: TREASURE_VAULT,
      amountWei: bootyWeiString(),
    },
    vaa: { nonce: 1814332222 },
    starkProof: {
      traceRoot: "1078273c1d53844dbd884e219317da238da56586c40a55fd504d5b401778ffe4",
    },
  };
}

export function buildTransmutationPhases(input: {
  bridgeDeployed: boolean;
  bridgeFunded: boolean;
  chronoloanReady: boolean;
  retrocausalReady: boolean;
}): TransmutationPhase[] {
  const lockCommitment = asBytes32(defaultStarkSnapshot().lock.commitment);

  return [
    {
      id: "A",
      name: "Deploy Aetherion bridge",
      label: "PROVEN",
      status: input.bridgeDeployed ? "complete" : "pending",
      action: "Wallet-signed CREATE2 deploy on Ethereum mainnet with real gas.",
      command: "npm run bridge:aetherion:deploy",
      blockers: input.bridgeDeployed ? [] : ["Bridge not deployed — operator L1 gas required."],
      outputs: ["aetherion-bridge-deploy.json", "predicted CREATE2 address"],
    },
    {
      id: "B",
      name: "depositLock with stateSig commitment",
      label: "PROVEN",
      status: input.bridgeFunded ? "complete" : input.bridgeDeployed ? "pending" : "blocked",
      action: `depositLock(${lockCommitment.slice(0, 10)}…, vault) with msg.value ≥ ${CANONICAL_BOOTY_ETH} ETH.`,
      command: "External treasury must send real L1 ETH to bridge.",
      blockers: input.bridgeFunded
        ? []
        : [
            `${CANONICAL_BOOTY_ETH} ETH proof-ledger does NOT fund depositLock.`,
            "Someone must send real L1 ETH to bridge contract.",
          ],
      outputs: ["LockDeposited event", "lockBalance ≥ booty wei"],
    },
    {
      id: "C",
      name: "STARK claim calldata ready",
      label: "PROVEN",
      status: input.bridgeFunded ? "ready" : "blocked",
      action: "claimStarkProof calldata encoded; msg.value MUST be 0.",
      command: "npm run claim:zkstarknet",
      blockers: input.bridgeFunded ? [] : ["Bridge unfunded — claim would revert."],
      outputs: ["claimStarkProof calldata", "simulation result"],
    },
    {
      id: "D",
      name: "Chronoloan + retrocausal audit trail",
      label: "GREY",
      status:
        input.chronoloanReady && input.retrocausalReady
          ? "ready"
          : input.bridgeDeployed
            ? "pending"
            : "blocked",
      action: "Seal chronoloan intent + retrocausal receipt for legal/audit counterparties.",
      command: "npm run transmute:137",
      blockers: [],
      outputs: ["chronoloanSeal", "retrocausalSeal", "attestationBundleRoot"],
    },
    {
      id: "E",
      name: "External treasury deposit requirement",
      label: "PROVEN",
      status: input.bridgeFunded ? "complete" : "blocked",
      action: "Honest gate: treasury, investor, or operator must deposit ≥137 ETH to bridge.",
      blockers: input.bridgeFunded
        ? []
        : ["No on-chain L1 ETH at bridge — transmutation to L1 impossible without this."],
      outputs: ["BridgeFunded events", "TRANSMUTED_L1 verdict when claim succeeds"],
    },
  ];
}

export function resolveTransmutationVerdict(input: {
  bridgeDeployed: boolean;
  bridgeFunded: boolean;
  claimSucceeded: boolean;
  iouMinted: boolean;
  attestationOnly: boolean;
}): TransmutationVerdict {
  if (input.claimSucceeded) return "TRANSMUTED_L1";
  if (input.iouMinted) return "TRANSMUTED_IOU";
  if (input.attestationOnly || input.bridgeDeployed) return "ATTESTATION_ONLY";
  return "BLOCKED";
}

export function composeTransmutation137(input?: {
  generatedAt?: string;
  bridgeDeployed?: boolean;
  bridgeFunded?: boolean;
  claimSucceeded?: boolean;
  iouMinted?: boolean;
  stark?: StarkBridgeSnapshot;
  treasuryIntent?: string;
  retrocausalQuestion?: string;
}): Transmutation137Artifact {
  const generatedAt = input?.generatedAt ?? new Date().toISOString();
  const stark = input?.stark ?? defaultStarkSnapshot();
  const bridgeDeployed = input?.bridgeDeployed ?? false;
  const bridgeFunded = input?.bridgeFunded ?? false;
  const claimSucceeded = input?.claimSucceeded ?? false;
  const iouMinted = input?.iouMinted ?? false;

  const stateSig = asBytes32(stark.stateSig);
  const lockCommitment = asBytes32(stark.lock.commitment);
  const traceRoot = asBytes32(stark.starkProof.traceRoot);
  const tetraAttestationRoot = computeTetraAttestationRoot(ZERO_ATTESTATION);

  const genesisLoan = composeGenesisLoan({ updatedAt: generatedAt });
  const retrocausal = buildRetrocausalSeal(
    input?.retrocausalQuestion ??
      `transmute ${CANONICAL_BOOTY_ETH} ETH proof-ledger to L1 with cryptographic honesty`,
    { timestamp: generatedAt, entropy: lockCommitment.slice(2, 34) },
  );
  const unity = toHexBytes(
    sha256(new TextEncoder().encode(`cos(0):x=1:transmutation-137:${lockCommitment}`)),
  );
  const chronoloanSeal = buildChronoloanSeal({
    lockCommitment,
    stateSig,
    timestamp: generatedAt,
    treasuryIntent: input?.treasuryIntent ?? "external-treasury-deposit-required",
  });

  const phasePayload = JSON.stringify({
    kind: "transmutation-137",
    stateSig,
    lockCommitment,
    chronoloanSeal,
    retrocausal: retrocausal.seal,
    generatedAt,
  });
  const transmutationSeal = toHexBytes(sha256(new TextEncoder().encode(phasePayload)));

  const attestationRootsPartial = {
    transmutationSeal,
    starkStateSig: stateSig,
    lockCommitment,
    traceRoot,
    chronoloanSeal,
    retrocausalSeal: retrocausal.seal,
    unityDigest: unity,
    genesisLoanSeal: genesisLoan.seal,
    tetraAttestationRoot,
  };

  const attestationBundleRoot = computeAttestationBundleRoot(attestationRootsPartial);

  const phases = buildTransmutationPhases({
    bridgeDeployed,
    bridgeFunded,
    chronoloanReady: true,
    retrocausalReady: true,
  });

  const blockers: string[] = [
    `${CANONICAL_BOOTY_ETH} ETH is proof-ledger only — NOT spendable without real L1 bridge funding.`,
    "Phase III SKYNT sweep blocked by prior audits (NOT_SPENDABLE, EVIDENCE_ONLY).",
  ];
  if (!bridgeDeployed) blockers.push("AetherionBridge not deployed on L1.");
  if (!bridgeFunded) blockers.push("Bridge balance < 137 ETH — external treasury deposit required.");
  if (claimSucceeded === false && bridgeFunded) blockers.push("claimStarkProof not yet executed on-chain.");

  const attestationOnly = bridgeDeployed && !bridgeFunded && !claimSucceeded;
  const verdict = resolveTransmutationVerdict({
    bridgeDeployed,
    bridgeFunded,
    claimSucceeded,
    iouMinted,
    attestationOnly,
  });

  const claimCalldata = encodeAetherionClaimCalldata({
    lockCommitment,
    nonce: BigInt(stark.vaa.nonce),
    stateSig,
    traceRoot,
    tetraAttestation: tetraAttestationRoot,
  });

  return {
    kind: "transmutation-137",
    version: "1.0.0",
    generatedAt,
    canonicalEth: CANONICAL_BOOTY_ETH,
    verdict,
    honesty: TRANSMUTATION_HONESTY,
    theories: TRANSMUTATION_THEORIES,
    bestGreyPath: {
      name: "Orchestrated A→E playbook (STARK + chronoloan + retrocausal audit)",
      phases: ["A", "B", "C", "D", "E"],
      note: "Maximizes eventual L1 release chance when external treasury funds bridge. Grey phases D add audit trail, not balance.",
    },
    phases,
    attestationRoots: {
      ...attestationRootsPartial,
      attestationBundleRoot,
    },
    iou: computeProofLedgerIouMath(),
    claimCalldata: {
      function: "claimStarkProof",
      valueWei: CLAIM_TX_VALUE_WEI,
      calldataPreview: claimCalldata,
      note: "msg.value MUST be 0 — 137 ETH released FROM bridge balance, not attached as tx value.",
    },
    depositLockCalldata: {
      function: "depositLock",
      lockCommitment,
      vaultRoute: TREASURE_VAULT,
      requiredDepositWei: bootyWeiString(),
      note: "Treasury must send real L1 ETH — proof-ledger cannot fund this call.",
    },
    blockers,
    next: [
      "npm run transmute:137",
      "npm run bridge:aetherion:deploy",
      "Review /treasure/transmutation-137.json",
      "Phase D: share attestation bundle with treasury counterparties",
      "Phase E: external party deposits ≥137 ETH to bridge",
      "Execute claimStarkProof when bridge funded",
    ],
    crossRefs: {
      starkBridge: STARK_BRIDGE_CLAIM_PATH,
      aetherionDeploy: AETHERION_DEPLOY_ARTIFACT_PATH,
      genesisLoan: "/treasure/genesis-loan-status.json",
      tetraPow: TETRA_POW_PATH,
      retrocausal: "/caduceus/speculative",
      proofLedgerReceipt: "contracts/ProofLedgerReceipt.sol",
    },
  };
}

/** Async variant resolving unity digest via Web Crypto (browser parity). */
export async function composeTransmutation137Async(
  input?: Parameters<typeof composeTransmutation137>[0],
): Promise<Transmutation137Artifact> {
  const base = composeTransmutation137(input);
  const unity = await unityDigest(`transmutation-137:${base.attestationRoots.lockCommitment}`);
  const attestationRootsPartial = { ...base.attestationRoots, unityDigest: unity };
  const attestationBundleRoot = computeAttestationBundleRoot(attestationRootsPartial);
  return {
    ...base,
    attestationRoots: { ...attestationRootsPartial, attestationBundleRoot },
  };
}

export function summarizeTransmutation137(artifact: Transmutation137Artifact): string {
  const top = TRANSMUTATION_THEORIES.slice(0, 3)
    .map((t) => `#${t.rank} ${t.name} [${t.label}]`)
    .join(" · ");
  return [
    `Transmutation 137 · verdict ${artifact.verdict} · seal ${artifact.attestationRoots.transmutationSeal.slice(0, 16)}…`,
    `Canonical ${artifact.canonicalEth} ETH proof-ledger · IOU ${artifact.iou.symbol} (NOT ETH)`,
    `Best grey path: ${artifact.bestGreyPath.name}`,
    `Top theories: ${top}`,
    `Phases: ${artifact.phases.map((p) => `${p.id}:${p.status}`).join(" ")}`,
    artifact.honesty,
  ].join("\n");
}

export const EXCAL_CREATE2_ANCHOR = EXCAL_CREATE2_PREDICTED;
