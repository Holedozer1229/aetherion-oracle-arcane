/**
 * Chronoloan disbursement rails — EIP-712 attestation, L1 registry, BTC anchor stub.
 *
 * Integrates transmutation137 proof-ledger + AetherionBridge claimStarkProof path.
 * Never marks LOAN_DISBURSED without on-chain proof.
 */

import {
  encodeFunctionData,
  encodePacked,
  keccak256,
  padHex,
  stringToHex,
  type Hex,
} from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "../pirateTreasureFunding";
import { CREATE2_SALT, UNIFIED_STATE_SIG } from "../skyntProvenance";
import { CLAIM_STARK_PROOF_ABI, encodeZkStarknetClaimCalldata, ZKSTARKNET_CLAIM_PATH } from "../zkStarknetClaim";
import { opReturnScriptHex } from "../skyntBitcoinWitness";
import {
  CHRONOLOAN_BTC500_PATH,
  type ChronoloanBtc500Evidence,
  NOMINAL_BTC_SATOSHI,
} from "./chronoloanBtc500";

export const CHRONOLOAN_DISBURSEMENT_RAILS_PATH = "/treasure/chronoloan-disbursement-rails.json";
export const CHRONOLOAN_REGISTRY_BYTECODE_PATH =
  "build/contracts/contracts_ChronoloanDisbursementRegistry_sol_ChronoloanDisbursementRegistry.bin";

export const CHRONOLOAN_EIP712_DOMAIN_NAME = "ChronoloanDisbursement";
export const CHRONOLOAN_EIP712_DOMAIN_VERSION = "1";
export const ETHEREUM_MAINNET_CHAIN_ID = 1;

export const CHRONOLOAN_REGISTRY_ABI = [
  {
    type: "function",
    name: "registerAttestation",
    stateMutability: "nonpayable",
    inputs: [
      { name: "attestationRoot", type: "bytes32" },
      { name: "loanCommitmentMerkleRoot", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "claimLoan",
    stateMutability: "nonpayable",
    inputs: [
      { name: "attestationRoot", type: "bytes32" },
      { name: "loanCommitmentMerkleRoot", type: "bytes32" },
    ],
    outputs: [{ name: "payout", type: "uint256" }],
  },
  {
    type: "function",
    name: "isAttested",
    stateMutability: "view",
    inputs: [{ name: "attestationRoot", type: "bytes32" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "contractBalance",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "deposit",
    stateMutability: "payable",
    inputs: [],
    outputs: [],
  },
] as const;

export const CHRONOLOAN_ATTESTATION_EIP712_TYPES = {
  ChronoloanAttestation: [
    { name: "attestationRoot", type: "bytes32" },
    { name: "loanCommitmentMerkleRoot", type: "bytes32" },
    { name: "nominalSatoshi", type: "uint256" },
    { name: "stateSig", type: "bytes32" },
    { name: "evidenceKind", type: "string" },
    { name: "proofLedgerWei", type: "uint256" },
  ],
} as const;

export type RailReadiness = "ready" | "blocked" | "partial";

export type DisbursementRailStatus = {
  id: "btc" | "l1-registry" | "aetherion-bridge" | "proof-ledger-137";
  label: string;
  readiness: RailReadiness;
  detail: string;
};

export type ChronoloanAttestationBroadcast = {
  network: "ethereum-mainnet";
  chainId: number;
  /** Predicted or deployed registry address. */
  registry: Hex | null;
  functionName: "registerAttestation";
  calldata: Hex;
  eip712: {
    domain: {
      name: typeof CHRONOLOAN_EIP712_DOMAIN_NAME;
      version: typeof CHRONOLOAN_EIP712_DOMAIN_VERSION;
      chainId: number;
      verifyingContract: Hex;
    };
    types: typeof CHRONOLOAN_ATTESTATION_EIP712_TYPES;
    primaryType: "ChronoloanAttestation";
    message: {
      attestationRoot: Hex;
      loanCommitmentMerkleRoot: Hex;
      nominalSatoshi: string;
      stateSig: Hex;
      evidenceKind: string;
      proofLedgerWei: string;
    };
  };
  signature: Hex | null;
  status: "DRY_RUN" | "READY_TO_BROADCAST" | "BROADCAST" | "FAIL_CLOSED";
  txHash?: Hex;
  signedTx?: Hex;
  broadcastAt?: string;
  blockers: string[];
};

export type ChronoloanClaimPreconditions = {
  evidenceVerified: boolean;
  attestationRegisteredOnChain: boolean;
  registryHasBalance: boolean;
  bridgeFunded: boolean;
  btcDisbursementPossible: boolean;
  canClaimLoan: boolean;
  blockers: string[];
};

export type ChronoloanDisbursementRails = {
  kind: "chronoloan-disbursement-rails";
  version: "1.0.0";
  updatedAt: string;
  mode: "dry-run" | "live";
  evidencePath: typeof CHRONOLOAN_BTC500_PATH;
  evidenceVerdict: ChronoloanBtc500Evidence["verdict"] | null;
  attestationRoot: Hex | null;
  loanCommitmentMerkleRoot: Hex | null;
  honestSummary: string;
  rails: DisbursementRailStatus[];
  proofLedger: {
    proofLedgerEth: number;
    bridgeClaimPath: typeof ZKSTARKNET_CLAIM_PATH;
    note: string;
  };
  btcRail: {
    kind: "op_return-anchor-stub";
    opReturnScriptHex: string;
    anchorPayloadHex: string;
    note: string;
    psbtReady: boolean;
    lightningInvoiceStub: string | null;
  };
  l1Rail: {
    registryBytecodePath: typeof CHRONOLOAN_REGISTRY_BYTECODE_PATH;
    predictedRegistry: Hex | null;
    vault: typeof TREASURE_VAULT;
    create2Salt: typeof CREATE2_SALT;
  };
  aetherionBridge: {
    vault: typeof TREASURE_VAULT;
    claimFunction: "claimStarkProof";
    claimCalldata: Hex | null;
    valueWei: "0";
    note: string;
  };
  attestationBroadcast: ChronoloanAttestationBroadcast;
  claimPreconditions: ChronoloanClaimPreconditions;
  claimLoan: {
    functionName: "claimLoan";
    calldata: Hex | null;
    registry: Hex | null;
  };
  verdict: "RAILS_READY" | "BROADCAST_READY" | "ATTESTATION_BROADCAST" | "FAIL_CLOSED";
  honesty: {
    notDisbursed: true;
    noFakeLender: true;
    noFakeBtc: true;
    requiresOnChainProof: true;
    note: string;
  };
};

export function buildChronoloanEip712Domain(registry: Hex): ChronoloanAttestationBroadcast["eip712"]["domain"] {
  return {
    name: CHRONOLOAN_EIP712_DOMAIN_NAME,
    version: CHRONOLOAN_EIP712_DOMAIN_VERSION,
    chainId: ETHEREUM_MAINNET_CHAIN_ID,
    verifyingContract: registry,
  };
}

export function buildChronoloanAttestationMessage(
  evidence: ChronoloanBtc500Evidence,
): ChronoloanAttestationBroadcast["eip712"]["message"] {
  return {
    attestationRoot: evidence.attestationRoot,
    loanCommitmentMerkleRoot: evidence.loanCommitmentMerkleRoot,
    nominalSatoshi: evidence.loanTerms.nominalSatoshi,
    stateSig: padHex(evidence.cryptographicBundle.stateSig as Hex, { size: 32 }),
    evidenceKind: evidence.kind,
    proofLedgerWei: String(Math.floor(CANONICAL_BOOTY_ETH * 1e18)),
  };
}

export function buildBtcAnchorPayload(attestationRoot: Hex): string {
  const tag = "CL500";
  const root = attestationRoot.replace(/^0x/i, "").slice(0, 32);
  return tag + root;
}

export function buildBtcOpReturnAnchor(attestationRoot: Hex): { scriptHex: string; payloadHex: string } {
  const payloadHex = buildBtcAnchorPayload(attestationRoot);
  const scriptHex = opReturnScriptHex(stringToHex(payloadHex).slice(2));
  return { scriptHex, payloadHex };
}

export function encodeRegisterAttestationCalldata(input: {
  attestationRoot: Hex;
  loanCommitmentMerkleRoot: Hex;
}): Hex {
  return encodeFunctionData({
    abi: CHRONOLOAN_REGISTRY_ABI,
    functionName: "registerAttestation",
    args: [input.attestationRoot, input.loanCommitmentMerkleRoot],
  });
}

export function encodeClaimLoanCalldata(input: {
  attestationRoot: Hex;
  loanCommitmentMerkleRoot: Hex;
}): Hex {
  return encodeFunctionData({
    abi: CHRONOLOAN_REGISTRY_ABI,
    functionName: "claimLoan",
    args: [input.attestationRoot, input.loanCommitmentMerkleRoot],
  });
}

/** Predict registry CREATE2 address from init code (same salt as Sphinx bridge). */
export function predictChronoloanRegistryAddress(initCode: Hex): Hex {
  const salt = padHex(CREATE2_SALT, { size: 32 });
  const factory = "0x4e59b44847b379578588920cA78FbF26c0B4956C" as Hex;
  const hash = keccak256(
    encodePacked(
      ["bytes1", "address", "bytes32", "bytes32"],
      ["0xff", factory, salt, keccak256(initCode)],
    ),
  );
  return `0x${hash.slice(-40)}` as Hex;
}

export function buildDisbursementRailStatuses(input: {
  evidence: ChronoloanBtc500Evidence | null;
  registryDeployed: boolean;
  registryBalanceWei: bigint;
  attestationOnChain: boolean;
  bridgeCalldataReady: boolean;
  operatorFunded: boolean;
}): DisbursementRailStatus[] {
  const evidenceOk = input.evidence?.verdict === "EVIDENCE_VERIFIED";
  return [
    {
      id: "btc",
      label: "BTC rail (OP_RETURN anchor)",
      readiness: evidenceOk ? "partial" : "blocked",
      detail: evidenceOk
        ? "Micro OP_RETURN witness anchor ready — 500 BTC requires real lender UTXO, not minted."
        : "Evidence not verified — BTC rail blocked.",
    },
    {
      id: "l1-registry",
      label: "L1 ETH registry",
      readiness: input.attestationOnChain
        ? "ready"
        : input.registryDeployed || input.operatorFunded
          ? "partial"
          : "blocked",
      detail: input.attestationOnChain
        ? "Attestation root registered on Ethereum mainnet."
        : input.operatorFunded
          ? "Operator funded — registerAttestation broadcast available."
          : "Operator unfunded — mempool-ready signed payload in artifact.",
    },
    {
      id: "aetherion-bridge",
      label: "AetherionBridge claimStarkProof",
      readiness: input.bridgeCalldataReady ? "partial" : "blocked",
      detail: input.bridgeCalldataReady
        ? "claimStarkProof calldata bound — release from bridge balance only (valueWei=0)."
        : "Missing zkStarknet claim artifact — run npm run claim:zkstarknet.",
    },
    {
      id: "proof-ledger-137",
      label: "transmutation137 proof-ledger",
      readiness: evidenceOk ? "ready" : "blocked",
      detail: evidenceOk
        ? CANONICAL_BOOTY_ETH + " ETH proof-ledger bound - excluded until bridge balance."
        : "Proof-ledger cross-ref incomplete.",
    },
  ];
}

export function evaluateClaimPreconditions(input: {
  evidence: ChronoloanBtc500Evidence | null;
  attestationOnChain: boolean;
  registryBalanceWei: bigint;
  bridgeHasContract: boolean;
}): ChronoloanClaimPreconditions {
  const evidenceVerified = input.evidence?.verdict === "EVIDENCE_VERIFIED";
  const registryHasBalance = input.registryBalanceWei > 0n;
  const bridgeFunded = input.bridgeHasContract;
  const btcDisbursementPossible = false;
  const blockers: string[] = [];

  if (!evidenceVerified) blockers.push("Evidence bundle not EVIDENCE_VERIFIED.");
  if (!input.attestationOnChain) blockers.push("Attestation root not registered on-chain.");
  if (!registryHasBalance) blockers.push("Registry contract holds 0 ETH — deposit or fund bridge first.");
  if (!bridgeFunded) blockers.push("AetherionBridge (SphinxBootyBridge) not deployed at vault.");
  blockers.push("500 BTC requires real lender BTC — Chronoloan void has no UTXO.");

  const canClaimLoan =
    evidenceVerified && input.attestationOnChain && registryHasBalance && !btcDisbursementPossible;

  return {
    evidenceVerified,
    attestationRegisteredOnChain: input.attestationOnChain,
    registryHasBalance,
    bridgeFunded,
    btcDisbursementPossible,
    canClaimLoan,
    blockers,
  };
}

export function resolveDisbursementVerdict(input: {
  broadcastStatus: ChronoloanAttestationBroadcast["status"];
  claimPreconditions: ChronoloanClaimPreconditions;
  operatorFunded: boolean;
  evidenceVerified: boolean;
}): ChronoloanDisbursementRails["verdict"] {
  if (input.broadcastStatus === "BROADCAST") return "ATTESTATION_BROADCAST";
  if (input.claimPreconditions.canClaimLoan) return "RAILS_READY";
  if (input.evidenceVerified && input.operatorFunded) return "BROADCAST_READY";
  if (input.evidenceVerified) return "BROADCAST_READY";
  return "FAIL_CLOSED";
}

export function buildChronoloanDisbursementRails(input: {
  evidence: ChronoloanBtc500Evidence;
  mode: "dry-run" | "live";
  registryInitCode?: Hex | null;
  registryAddress?: Hex | null;
  bridgeClaimCalldata?: Hex | null;
  attestationOnChain?: boolean;
  registryBalanceWei?: bigint;
  bridgeHasContract?: boolean;
  operatorFunded?: boolean;
  signature?: Hex | null;
  broadcast?: Partial<ChronoloanAttestationBroadcast>;
  updatedAt?: string;
}): ChronoloanDisbursementRails {
  const registry =
    input.registryAddress ??
    (input.registryInitCode ? predictChronoloanRegistryAddress(input.registryInitCode) : null);
  const calldata = encodeRegisterAttestationCalldata({
    attestationRoot: input.evidence.attestationRoot,
    loanCommitmentMerkleRoot: input.evidence.loanCommitmentMerkleRoot,
  });

  const eip712Domain = registry
    ? buildChronoloanEip712Domain(registry)
    : buildChronoloanEip712Domain("0x0000000000000000000000000000000000000000");

  const btcAnchor = buildBtcOpReturnAnchor(input.evidence.attestationRoot);

  const rails = buildDisbursementRailStatuses({
    evidence: input.evidence,
    registryDeployed: Boolean(input.registryAddress),
    registryBalanceWei: input.registryBalanceWei ?? 0n,
    attestationOnChain: input.attestationOnChain ?? false,
    bridgeCalldataReady: Boolean(input.bridgeClaimCalldata),
    operatorFunded: input.operatorFunded ?? false,
  });

  const claimPreconditions = evaluateClaimPreconditions({
    evidence: input.evidence,
    attestationOnChain: input.attestationOnChain ?? false,
    registryBalanceWei: input.registryBalanceWei ?? 0n,
    bridgeHasContract: input.bridgeHasContract ?? false,
  });

  const broadcastStatus =
    input.broadcast?.status ??
    (input.mode === "live" && input.operatorFunded ? "READY_TO_BROADCAST" : "DRY_RUN");

  const attestationBroadcast: ChronoloanAttestationBroadcast = {
    network: "ethereum-mainnet",
    chainId: ETHEREUM_MAINNET_CHAIN_ID,
    registry,
    functionName: "registerAttestation",
    calldata,
    eip712: {
      domain: eip712Domain,
      types: CHRONOLOAN_ATTESTATION_EIP712_TYPES,
      primaryType: "ChronoloanAttestation",
      message: buildChronoloanAttestationMessage(input.evidence),
    },
    signature: input.signature ?? null,
    status: broadcastStatus,
    txHash: input.broadcast?.txHash,
    signedTx: input.broadcast?.signedTx,
    broadcastAt: input.broadcast?.broadcastAt,
    blockers: input.broadcast?.blockers ?? [],
  };

  const verdict = resolveDisbursementVerdict({
    broadcastStatus: attestationBroadcast.status,
    claimPreconditions,
    operatorFunded: input.operatorFunded ?? false,
    evidenceVerified: input.evidence.verdict === "EVIDENCE_VERIFIED",
  });

  const txPreview = attestationBroadcast.txHash
    ? attestationBroadcast.txHash.slice(0, 18)
    : "unknown";
  const honestSummary =
    attestationBroadcast.status === "BROADCAST"
      ? "Attestation broadcast on L1 - tx " + txPreview + "... 500 BTC NOT disbursed - registry release requires contract balance."
      : claimPreconditions.canClaimLoan
        ? "Rails ready - claimLoan available from registry balance. 500 BTC still requires real lender."
        : "Disbursement rails built - " + (claimPreconditions.blockers[0] ?? "awaiting operator funding") + ". NOT disbursed.";

  return {
    kind: "chronoloan-disbursement-rails",
    version: "1.0.0",
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode: input.mode,
    evidencePath: CHRONOLOAN_BTC500_PATH,
    evidenceVerdict: input.evidence.verdict,
    attestationRoot: input.evidence.attestationRoot,
    loanCommitmentMerkleRoot: input.evidence.loanCommitmentMerkleRoot,
    honestSummary,
    rails,
    proofLedger: {
      proofLedgerEth: CANONICAL_BOOTY_ETH,
      bridgeClaimPath: ZKSTARKNET_CLAIM_PATH,
      note:
        "transmutation137 binds " +
        String(CANONICAL_BOOTY_ETH) +
        " ETH proof-ledger to claimStarkProof release path.",
    },
    btcRail: {
      kind: "op_return-anchor-stub",
      opReturnScriptHex: btcAnchor.scriptHex,
      anchorPayloadHex: btcAnchor.payloadHex,
      note: "Honest micro-anchor — attestation root in OP_RETURN. Does NOT move 500 BTC.",
      psbtReady: false,
      lightningInvoiceStub: null,
    },
    l1Rail: {
      registryBytecodePath: CHRONOLOAN_REGISTRY_BYTECODE_PATH,
      predictedRegistry: registry,
      vault: TREASURE_VAULT,
      create2Salt: CREATE2_SALT,
    },
    aetherionBridge: {
      vault: TREASURE_VAULT,
      claimFunction: "claimStarkProof",
      claimCalldata: input.bridgeClaimCalldata ?? null,
      valueWei: "0",
      note: "AetherionBridge / SphinxBootyBridge — releases booty from contract balance, msg.value=0.",
    },
    attestationBroadcast,
    claimPreconditions,
    claimLoan: {
      functionName: "claimLoan",
      calldata: registry
        ? encodeClaimLoanCalldata({
            attestationRoot: input.evidence.attestationRoot,
            loanCommitmentMerkleRoot: input.evidence.loanCommitmentMerkleRoot,
          })
        : null,
      registry,
    },
    verdict,
    honesty: {
      notDisbursed: true,
      noFakeLender: true,
      noFakeBtc: true,
      requiresOnChainProof: true,
      note: "500 BTC Chronoloan disbursement requires real lender UTXO + on-chain tx hash. Registry releases ETH from contract balance only.",
    },
  };
}

/** Client-side claim flow helper — verify evidence + registry preconditions. */
export function claimChronoloanLoan(input: {
  evidence: ChronoloanBtc500Evidence;
  rails: ChronoloanDisbursementRails;
}): { ok: boolean; calldata: Hex | null; blockers: string[] } {
  const pre = input.rails.claimPreconditions;
  if (!pre.canClaimLoan) {
    return { ok: false, calldata: null, blockers: pre.blockers };
  }
  if (input.evidence.verdict !== "EVIDENCE_VERIFIED") {
    return { ok: false, calldata: null, blockers: ["Evidence not EVIDENCE_VERIFIED."] };
  }
  return {
    ok: true,
    calldata: input.rails.claimLoan.calldata,
    blockers: [],
  };
}

/** Bind AetherionBridge claim calldata from stark-bridge artifact fields. */
export function bindAetherionClaimCalldata(input: {
  lockCommitment: Hex;
  nonce: bigint;
  stateSig: Hex;
  traceRoot: Hex;
}): Hex {
  return encodeZkStarknetClaimCalldata(input);
}

export { CLAIM_STARK_PROOF_ABI, NOMINAL_BTC_SATOSHI, UNIFIED_STATE_SIG };

export function serializeChronoloanDisbursementRails(rails: ChronoloanDisbursementRails): string {
  return `${JSON.stringify(rails, null, 2)}\n`;
}

export function chronoloanDisbursementTraceLines(rails: ChronoloanDisbursementRails): string[] {
  return [
    "CHRONOLOAN DISBURSEMENT RAILS",
    "",
    `verdict:              ${rails.verdict}`,
    `evidence:             ${rails.evidenceVerdict}`,
    `attestation root:     ${rails.attestationRoot}`,
    `broadcast status:     ${rails.attestationBroadcast.status}`,
    rails.attestationBroadcast.txHash ? `tx hash:              ${rails.attestationBroadcast.txHash}` : "",
    "",
    "RAIL READINESS",
    ...rails.rails.map((r) => `  [${r.readiness.padEnd(7)}] ${r.label}`),
    "",
    "CLAIM PRECONDITIONS",
    `  canClaimLoan:         ${rails.claimPreconditions.canClaimLoan}`,
    ...rails.claimPreconditions.blockers.map((b) => `  ⊘ ${b}`),
    "",
    rails.honestSummary,
  ].filter(Boolean);
}
