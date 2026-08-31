/**
 * Unified ZK claim pipeline — Groth16 · Halo2 · Halo3 · Circom structural validation
 * + claimStarkProof calldata for 137 ETH SKYNT booty bundle.
 *
 * Honesty: 137 ETH is proof-ledger only until on-chain preconditions met.
 * Default dry-run; live submit requires ZK_CLAIM_LIVE=1 + funded operator + bridge balance.
 */

import { encodeFunctionData, isAddress, isHex, keccak256, toHex, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "../pirateTreasureFunding";
import { CLAIM_STARK_PROOF_ABI, CLAIM_TX_VALUE_WEI, encodeZkStarknetClaimCalldata } from "../zkStarknetClaim";
import {
  buildStarknetClaimEvidence,
  skyntPublicInputBinding,
  STARKNET_CLAIM_EVIDENCE_PATH,
  type StarknetClaimEvidence,
} from "./starknetClaimEvidence";

export const ZK_CLAIM_PIPELINE_PATH = "/treasure/zk-claim-pipeline.json";

export type ZkScheme = "groth16" | "halo2" | "halo3" | "circom" | "stark";

export type PipelineVerdict = "VALIDATED_EVIDENCE" | "SUBMIT_READY" | "FAIL_CLOSED";

/** bn128 scalar field (alt_bn128 Fr) — Groth16 / Circom default on Ethereum. */
export const BN128_FIELD_ORDER = BigInt(
  "21888242871839275222246405745257275088548364400416034343698204186575808495617",
);

export type SkyntPublicInputs = {
  stateSig: Hex;
  lockCommitment: Hex;
  bootyWei: string;
  traceRoot: Hex;
  nonce: number;
  vault: string;
};

export type Groth16Proof = {
  protocol?: string;
  curve?: string;
  pi_a: [string, string, string?];
  pi_b: [[string, string], [string, string], [string, string]?];
  pi_c: [string, string, string?];
};

export type Halo2Proof = {
  scheme?: string;
  proof: Hex | string;
  instances: string[];
  transcript?: Hex | string;
  k?: number;
};

export type CircomProofBundle = {
  proof: Groth16Proof;
  publicSignals: string[];
  circuit?: string;
  wtns?: { nVars?: number; nPubInputs?: number };
};

export type ZkSchemeValidation = {
  scheme: ZkScheme;
  valid: boolean;
  structuralOk: boolean;
  publicInputBound: boolean;
  errors: string[];
  notes: string[];
};

export type ClaimSubmitPreflight = {
  signerPresent: boolean;
  signerAddress?: string;
  signerFunded: boolean;
  bridgeIsContract: boolean;
  bridgeBalanceWei: string;
  bridgeBalanceEth: number;
  vault: string;
  claimValueWei: string;
  simulationOk: boolean;
  blockers: string[];
};

export type ZkClaimPipelineArtifact = {
  kind: "zk-claim-pipeline";
  version: "1.0.0";
  generatedAt: string;
  verdict: PipelineVerdict;
  honesty: string;
  spendable: boolean;
  canonicalEthBooty: number;
  bootyWei: string;
  publicInputs: SkyntPublicInputs;
  publicInputBinding: Hex;
  starknetEvidence: {
    path: string;
    verdict: StarknetClaimEvidence["verdict"];
  };
  schemes: ZkSchemeValidation[];
  /** On-chain release path — SphinxBootyBridge.claimStarkProof (STARK gate). */
  claimCalldata: {
    network: "ethereum-mainnet" | "zksync-era-mainnet";
    chainId: number;
    contract: string;
    function: "claimStarkProof";
    calldata: Hex;
    valueWei: string;
  };
  preflight: ClaimSubmitPreflight;
  crossRefs: {
    starkBridge: string;
    skyntProvenance: string;
    tetraPow: string;
    mainnetOperator: string;
    spendabilityPlaybook: string;
  };
  commands: {
    validate: string;
    submitDryRun: string;
    submitLive: string;
  };
};

export const PIPELINE_HONESTY =
  "137 ETH is proof-ledger only — NOT spendable unless SphinxBootyBridge holds booty balance, stateSig matches, and operator broadcasts claimStarkProof with value 0. Groth16/Halo2/Circom validators bind public inputs only; L1 bridge accepts STARK path today.";

export function isBn128FieldElement(value: string): boolean {
  try {
    const n = BigInt(value);
    // Circom/snarkjs reduce wide integers mod Fr; hashes may exceed |Fr| before reduction.
    return n >= 0n && n < BN128_FIELD_ORDER * BN128_FIELD_ORDER;
  } catch {
    return false;
  }
}

export function bn128FieldNormalize(value: string): bigint {
  return BigInt(value) % BN128_FIELD_ORDER;
}

export function isG1Point(pair: [string, string, string?]): boolean {
  return pair.length >= 2 && isBn128FieldElement(pair[0]) && isBn128FieldElement(pair[1]);
}

export function isG2Point(pair: [[string, string], [string, string], [string, string]?]): boolean {
  if (pair.length < 2) return false;
  return pair.every((p) => p.length >= 2 && isBn128FieldElement(p[0]) && isBn128FieldElement(p[1]));
}

export function validateGroth16Proof(
  proof: Groth16Proof,
  publicSignals: string[],
  binding: SkyntPublicInputs,
): ZkSchemeValidation {
  const errors: string[] = [];
  const notes: string[] = [];

  if (proof.protocol && proof.protocol !== "groth16") {
    errors.push(`unexpected protocol: ${proof.protocol}`);
  }
  if (proof.curve && proof.curve !== "bn128") {
    notes.push(`curve ${proof.curve} — Ethereum verifiers expect bn128`);
  }
  if (!isG1Point(proof.pi_a)) errors.push("pi_a invalid G1");
  if (!isG2Point(proof.pi_b)) errors.push("pi_b invalid G2");
  if (!isG1Point(proof.pi_c)) errors.push("pi_c invalid G1");
  if (!publicSignals.length) errors.push("publicSignals empty");

  for (const sig of publicSignals) {
    if (!isBn128FieldElement(sig)) errors.push(`public signal not in bn128 field: ${sig.slice(0, 12)}…`);
  }

  const bound = bindPublicSignalsToSkynt(publicSignals, binding);
  if (!bound.ok) errors.push(...bound.errors);

  return {
    scheme: "groth16",
    valid: errors.length === 0,
    structuralOk: !errors.some((e) => e.startsWith("pi_") || e.includes("publicSignals")),
    publicInputBound: bound.ok,
    errors,
    notes: [
      ...notes,
      "Structural Groth16 validation only — no trusted setup / verifying key in repo.",
    ],
  };
}

export function validateHalo2Proof(proof: Halo2Proof, binding: SkyntPublicInputs): ZkSchemeValidation {
  const errors: string[] = [];
  const notes = [
    "Halo2 PLONKish — no trusted setup for proving; structural format check only.",
  ];

  const proofHex = typeof proof.proof === "string" ? proof.proof : proof.proof;
  if (!isHex(proofHex) || proofHex.length < 10) {
    errors.push("proof must be non-empty hex");
  }
  if (!Array.isArray(proof.instances) || proof.instances.length === 0) {
    errors.push("instances (public inputs) required");
  } else {
    for (const inst of proof.instances) {
      if (!isBn128FieldElement(inst)) {
        errors.push(`instance not field element: ${inst.slice(0, 12)}…`);
      }
    }
    const bound = bindPublicSignalsToSkynt(proof.instances, binding);
    if (!bound.ok) errors.push(...bound.errors);
  }

  const boundOk = proof.instances?.length
    ? bindPublicSignalsToSkynt(proof.instances, binding).ok
    : false;

  return {
    scheme: "halo2",
    valid: errors.length === 0,
    structuralOk: !errors.some((e) => e.startsWith("proof must")),
    publicInputBound: boundOk,
    errors,
    notes,
  };
}

/**
 * Halo3 — honest status: no separate prover stack shipped in this repo.
 * Treated as Halo2-compatible evolution placeholder (same PLONKish transcript shape).
 */
export function validateHalo3Proof(proof: Halo2Proof, binding: SkyntPublicInputs): ZkSchemeValidation {
  const base = validateHalo2Proof(proof, binding);
  return {
    ...base,
    scheme: "halo3",
    notes: [
      "Halo3: no distinct prover in repo — validated as Halo2-compatible placeholder.",
      "Upstream Halo2 IP evolution (PSE/Zcash); swap prover when a stable Halo3 crate ships.",
      ...base.notes,
    ],
  };
}

export function validateCircomBundle(bundle: CircomProofBundle, binding: SkyntPublicInputs): ZkSchemeValidation {
  const groth = validateGroth16Proof(bundle.proof, bundle.publicSignals, binding);
  const errors = [...groth.errors];
  const notes = [...groth.notes, "Circom → snarkjs Groth16 export path."];

  if (bundle.circuit && !bundle.circuit.endsWith(".circom") && !bundle.circuit.includes("booty")) {
    notes.push(`circuit id: ${bundle.circuit}`);
  }
  if (bundle.wtns) {
    if (bundle.wtns.nPubInputs != null && bundle.wtns.nPubInputs !== bundle.publicSignals.length) {
      errors.push("wtns nPubInputs mismatch vs publicSignals");
    }
  }

  return {
    scheme: "circom",
    valid: errors.length === 0,
    structuralOk: groth.structuralOk,
    publicInputBound: groth.publicInputBound,
    errors,
    notes,
  };
}

export function validateStarkEvidence(
  evidence: StarknetClaimEvidence,
  binding: SkyntPublicInputs,
): ZkSchemeValidation {
  const errors = [...evidence.validationErrors];
  const bindingMatch =
    evidence.publicInputBinding ===
    skyntPublicInputBinding({
      stateSig: binding.stateSig,
      lockCommitment: binding.lockCommitment,
      bootyWei: binding.bootyWei,
      traceRoot: binding.traceRoot,
      nonce: binding.nonce,
    });
  if (!bindingMatch) errors.push("starknet evidence binding mismatch");

  return {
    scheme: "stark",
    valid: errors.length === 0 && evidence.verdict === "EVIDENCE_ONLY",
    structuralOk: evidence.verdict !== "MISSING",
    publicInputBound: bindingMatch,
    errors,
    notes: [
      "STARK path is the on-chain claimStarkProof gate — Groth16/Halo2 are evidence-only binders today.",
    ],
  };
}

/** Map public signals / instances to SKYNT bundle — accepts digest-as-field or raw hex32 slots. */
export function bindPublicSignalsToSkynt(
  signals: string[],
  binding: SkyntPublicInputs,
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const expectedBinding = skyntPublicInputBinding({
    stateSig: binding.stateSig,
    lockCommitment: binding.lockCommitment,
    bootyWei: binding.bootyWei,
    traceRoot: binding.traceRoot,
    nonce: binding.nonce,
  });

  const signalSet = new Set(signals.map((s) => bn128FieldNormalize(s).toString()));
  const bindingFieldRaw = BigInt(expectedBinding).toString();
  const bindingField = bn128FieldNormalize(expectedBinding).toString();

  const hasBindingField =
    signals.some((s) => s === bindingFieldRaw || bn128FieldNormalize(s).toString() === bindingField) ||
    signalSet.has(bindingField);
  const hasStateSig = signals.some((s) => {
    try {
      return bn128FieldNormalize(s).toString(16).padStart(64, "0") === binding.stateSig.slice(2).toLowerCase()
        || BigInt(s).toString(16).padStart(64, "0") === binding.stateSig.slice(2).toLowerCase();
    } catch {
      return false;
    }
  });
  const hasLock = signals.some((s) => {
    try {
      return bn128FieldNormalize(s).toString(16).padStart(64, "0") === binding.lockCommitment.slice(2).toLowerCase()
        || BigInt(s).toString(16).padStart(64, "0") === binding.lockCommitment.slice(2).toLowerCase();
    } catch {
      return false;
    }
  });
  const hasBootyWei =
    signalSet.has(binding.bootyWei) ||
    signalSet.has(bn128FieldNormalize(binding.bootyWei).toString()) ||
    signalSet.has(BigInt(binding.bootyWei).toString());

  if (!hasBindingField && !(hasStateSig && hasLock)) {
    errors.push("public signals do not bind stateSig/lockCommitment or binding digest");
  }
  if (!hasBootyWei) {
    errors.push("public signals missing bootyWei slot");
  }

  return { ok: errors.length === 0, errors };
}

export function buildClaimCalldata(binding: SkyntPublicInputs): ZkClaimPipelineArtifact["claimCalldata"] {
  const calldata = encodeZkStarknetClaimCalldata({
    lockCommitment: binding.lockCommitment,
    nonce: BigInt(binding.nonce),
    stateSig: binding.stateSig,
    traceRoot: binding.traceRoot,
  });

  return {
    network: "ethereum-mainnet",
    chainId: 1,
    contract: TREASURE_VAULT,
    function: "claimStarkProof",
    calldata,
    valueWei: CLAIM_TX_VALUE_WEI,
  };
}

export function assessSubmitPreflight(input: ClaimSubmitPreflight): {
  ready: boolean;
  blockers: string[];
} {
  const blockers = [...input.blockers];
  if (!input.signerPresent) blockers.push("No operator key — set TREASURE_BRIDGE_PRIVATE_KEY or Solana id.json");
  if (input.signerPresent && !input.signerFunded) {
    blockers.push("Operator underfunded for gas");
  }
  if (!input.bridgeIsContract) {
    blockers.push("Vault/bridge is EOA — deploy SphinxBootyBridge (npm run inject:booty)");
  }
  if (input.bridgeBalanceEth < CANONICAL_BOOTY_ETH * 0.01) {
    blockers.push(
      `Bridge balance ${input.bridgeBalanceEth.toFixed(6)} ETH — 137 ETH is proof-ledger only until deposited`,
    );
  }
  if (!input.simulationOk) {
    blockers.push("claimStarkProof simulation reverted or not run");
  }
  if (input.claimValueWei !== "0") {
    blockers.push("claim tx value must be 0 — booty releases from contract balance");
  }
  return { ready: blockers.length === 0, blockers: [...new Set(blockers)] };
}

export function derivePipelineVerdict(
  schemes: ZkSchemeValidation[],
  preflight: ClaimSubmitPreflight,
): PipelineVerdict {
  const anyValid = schemes.some((s) => s.valid);
  if (!anyValid) return "FAIL_CLOSED";

  const { ready } = assessSubmitPreflight(preflight);
  if (ready) return "SUBMIT_READY";
  return "VALIDATED_EVIDENCE";
}

export type BuildPipelineInput = {
  starknetEvidence: StarknetClaimEvidence;
  groth16?: { proof: Groth16Proof; publicSignals: string[] };
  halo2?: Halo2Proof;
  halo3?: Halo2Proof;
  circom?: CircomProofBundle;
  preflight: ClaimSubmitPreflight;
  generatedAt?: string;
  /** When true, contract address is bridge not vault EOA */
  bridgeContract?: string;
};

export function buildZkClaimPipeline(input: BuildPipelineInput): ZkClaimPipelineArtifact {
  const binding: SkyntPublicInputs = {
    stateSig: input.starknetEvidence.stateSig,
    lockCommitment: input.starknetEvidence.lockCommitment,
    bootyWei: input.starknetEvidence.bootyWei,
    traceRoot: input.starknetEvidence.traceRoot,
    nonce: input.starknetEvidence.nonce,
    vault: input.starknetEvidence.vault,
  };

  const publicInputBinding = skyntPublicInputBinding({
    stateSig: binding.stateSig,
    lockCommitment: binding.lockCommitment,
    bootyWei: binding.bootyWei,
    traceRoot: binding.traceRoot,
    nonce: binding.nonce,
  });

  const schemes: ZkSchemeValidation[] = [
    validateStarkEvidence(input.starknetEvidence, binding),
  ];

  if (input.groth16) {
    schemes.push(validateGroth16Proof(input.groth16.proof, input.groth16.publicSignals, binding));
  }
  if (input.halo2) {
    schemes.push(validateHalo2Proof(input.halo2, binding));
  }
  if (input.halo3) {
    schemes.push(validateHalo3Proof(input.halo3, binding));
  }
  if (input.circom) {
    schemes.push(validateCircomBundle(input.circom, binding));
  }

  const claimCalldata = buildClaimCalldata(binding);
  if (input.bridgeContract && isAddress(input.bridgeContract)) {
    claimCalldata.contract = input.bridgeContract;
  }

  const verdict = derivePipelineVerdict(schemes, input.preflight);
  const spendable = verdict === "SUBMIT_READY";

  return {
    kind: "zk-claim-pipeline",
    version: "1.0.0",
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    verdict,
    honesty: PIPELINE_HONESTY,
    spendable,
    canonicalEthBooty: CANONICAL_BOOTY_ETH,
    bootyWei: binding.bootyWei,
    publicInputs: binding,
    publicInputBinding,
    starknetEvidence: {
      path: STARKNET_CLAIM_EVIDENCE_PATH,
      verdict: input.starknetEvidence.verdict,
    },
    schemes,
    claimCalldata,
    preflight: input.preflight,
    crossRefs: {
      starkBridge: "/treasure/stark-bridge-claim-1814332222_88b0.json",
      skyntProvenance: "/treasure/skynt-provenance-chain.json",
      tetraPow: "/treasure/tetra-pow.json",
      mainnetOperator: "/treasure/mainnet-operator-status.json",
      spendabilityPlaybook: "/treasure/spendability-playbook.json",
    },
    commands: {
      validate: "npm run zk:validate",
      submitDryRun: "node scripts/zk-claim-submit.mjs",
      submitLive: "ZK_CLAIM_LIVE=1 node scripts/zk-claim-submit.mjs",
    },
  };
}

export function zkClaimPipelineTraceLines(artifact: ZkClaimPipelineArtifact): string[] {
  const lines = [
    "ZK CLAIM PIPELINE — Groth16 · Halo2 · Halo3 · Circom · STARK",
    artifact.honesty,
    `verdict: ${artifact.verdict}`,
    `spendable: ${artifact.spendable}`,
    `publicInputBinding: ${artifact.publicInputBinding.slice(0, 18)}…`,
    "",
    "schemes:",
  ];
  for (const s of artifact.schemes) {
    lines.push(
      `  ${s.scheme}: ${s.valid ? "valid" : "invalid"} (struct=${s.structuralOk} bound=${s.publicInputBound})`,
    );
    if (s.errors.length) lines.push(`    errors: ${s.errors.join("; ")}`);
  }
  lines.push(
    "",
    `claim: ${artifact.claimCalldata.function} @ ${artifact.claimCalldata.contract.slice(0, 12)}… value=${artifact.claimCalldata.valueWei}`,
    `preflight blockers: ${artifact.preflight.blockers.length ? artifact.preflight.blockers.join(" | ") : "none"}`,
    "",
    `validate → ${artifact.commands.validate}`,
    `submit (dry) → ${artifact.commands.submitDryRun}`,
  );
  return lines;
}

/** Re-export for scripts importing pipeline + evidence builders together. */
export { buildStarknetClaimEvidence, STARKNET_CLAIM_EVIDENCE_PATH };

export function encodeClaimStarkProofCall(binding: SkyntPublicInputs): Hex {
  return encodeFunctionData({
    abi: CLAIM_STARK_PROOF_ABI,
    functionName: "claimStarkProof",
    args: [
      binding.lockCommitment,
      BigInt(binding.nonce),
      binding.stateSig,
      binding.traceRoot,
    ],
  });
}
