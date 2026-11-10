/**
 * Starknet / SKYNT claim evidence — EVIDENCE_ONLY cross-ref for 137 ETH booty bundle.
 * Does NOT assert spendability; binds ledger proofs to canonical public inputs.
 */

import { isHex, keccak256, toHex, type Hex } from "viem";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "../pirateTreasureFunding";
import {
  SKYNT_LEDGER_ADDR,
  SKYNT_SOURCE_WALLET,
  STARK_BRIDGE_CLAIM_PATH,
  validateStarkBridgeClaim,
  type StarkBridgeClaimInput,
} from "../zkStarknetClaim";

export const STARKNET_CLAIM_EVIDENCE_PATH = "/treasure/starknet-claim-evidence.json";

export type StarknetEvidenceVerdict = "EVIDENCE_ONLY" | "INCONSISTENT" | "MISSING";

export type StarknetClaimEvidence = {
  kind: "starknet-claim-evidence";
  version: "1.0.0";
  generatedAt: string;
  verdict: StarknetEvidenceVerdict;
  spendable: false;
  honesty: string;
  canonicalEthBooty: number;
  bootyWei: string;
  vault: string;
  skyntLedger: string;
  evmSource: string;
  stateSig: Hex;
  lockCommitment: Hex;
  traceRoot: Hex;
  nonce: number;
  starkBridgeArtifact: string;
  crossRefs: {
    skyntProvenance: string;
    tetraPow: string;
    posEvidence: string;
    zkClaimPipeline: string;
  };
  validationErrors: string[];
  publicInputBinding: Hex;
};

function asBytes32(hex: string): Hex {
  const h = hex.startsWith("0x") ? hex : `0x${hex}`;
  if (!isHex(h) || h.length !== 66) {
    throw new Error(`invalid bytes32: ${hex.slice(0, 18)}…`);
  }
  return h as Hex;
}

/** Deterministic digest tying SKYNT public inputs — shared with zkClaimPipeline. */
export function skyntPublicInputBinding(input: {
  stateSig: Hex;
  lockCommitment: Hex;
  bootyWei: string;
  traceRoot: Hex;
  nonce: number;
}): Hex {
  const payload = [
    input.stateSig,
    input.lockCommitment,
    input.bootyWei,
    input.traceRoot,
    String(input.nonce),
  ].join("|");
  return keccak256(toHex(new TextEncoder().encode(payload)));
}

export function buildStarknetClaimEvidence(
  stark: StarkBridgeClaimInput | null,
  opts?: { generatedAt?: string },
): StarknetClaimEvidence {
  const errors: string[] = [];
  let verdict: StarknetEvidenceVerdict = "MISSING";

  if (!stark) {
    return {
      kind: "starknet-claim-evidence",
      version: "1.0.0",
      generatedAt: opts?.generatedAt ?? new Date().toISOString(),
      verdict: "MISSING",
      spendable: false,
      honesty:
        "137 ETH is proof-ledger only — NOT spendable unless bridge contract holds balance and claimStarkProof preconditions are met.",
      canonicalEthBooty: CANONICAL_BOOTY_ETH,
      bootyWei: "137190325000000000000",
      vault: TREASURE_VAULT,
      skyntLedger: SKYNT_LEDGER_ADDR,
      evmSource: SKYNT_SOURCE_WALLET,
      stateSig: `0x${"00".repeat(32)}` as Hex,
      lockCommitment: `0x${"00".repeat(32)}` as Hex,
      traceRoot: `0x${"00".repeat(32)}` as Hex,
      nonce: 0,
      starkBridgeArtifact: STARK_BRIDGE_CLAIM_PATH,
      crossRefs: {
        skyntProvenance: "/treasure/skynt-provenance-chain.json",
        tetraPow: "/treasure/tetra-pow.json",
        posEvidence: "/treasure/tetra-pow.json",
        zkClaimPipeline: "/treasure/zk-claim-pipeline.json",
      },
      validationErrors: ["stark bridge artifact missing"],
      publicInputBinding: `0x${"00".repeat(32)}` as Hex,
    };
  }

  errors.push(...validateStarkBridgeClaim(stark));
  verdict = errors.length ? "INCONSISTENT" : "EVIDENCE_ONLY";

  const stateSig = asBytes32(stark.stateSig);
  const lockCommitment = asBytes32(stark.lock.commitment);
  const traceRoot = asBytes32(stark.starkProof.traceRoot);

  return {
    kind: "starknet-claim-evidence",
    version: "1.0.0",
    generatedAt: opts?.generatedAt ?? new Date().toISOString(),
    verdict,
    spendable: false,
    honesty:
      "137 ETH is proof-ledger only — NOT spendable unless SphinxBootyBridge is deployed with booty balance and operator broadcasts claimStarkProof (value 0).",
    canonicalEthBooty: CANONICAL_BOOTY_ETH,
    bootyWei: stark.lock.amountWei,
    vault: TREASURE_VAULT,
    skyntLedger: stark.vaa.sourceAddr,
    evmSource: stark.lock.source,
    stateSig,
    lockCommitment,
    traceRoot,
    nonce: stark.vaa.nonce,
    starkBridgeArtifact: STARK_BRIDGE_CLAIM_PATH,
    crossRefs: {
      skyntProvenance: "/treasure/skynt-provenance-chain.json",
      tetraPow: "/treasure/tetra-pow.json",
      posEvidence: "/treasure/tetra-pow.json",
      zkClaimPipeline: "/treasure/zk-claim-pipeline.json",
    },
    validationErrors: errors,
    publicInputBinding: skyntPublicInputBinding({
      stateSig,
      lockCommitment,
      bootyWei: stark.lock.amountWei,
      traceRoot,
      nonce: stark.vaa.nonce,
    }),
  };
}

export function starknetEvidenceTraceLines(evidence: StarknetClaimEvidence): string[] {
  return [
    "STARKNET CLAIM EVIDENCE — EVIDENCE_ONLY",
    evidence.honesty,
    `verdict: ${evidence.verdict}`,
    `stateSig: ${evidence.stateSig.slice(0, 18)}…`,
    `lockCommitment: ${evidence.lockCommitment.slice(0, 18)}…`,
    `traceRoot: ${evidence.traceRoot.slice(0, 18)}…`,
    `nonce: ${evidence.nonce}`,
    `bootyWei: ${evidence.bootyWei}`,
    `publicInputBinding: ${evidence.publicInputBinding.slice(0, 18)}…`,
    evidence.validationErrors.length
      ? `errors: ${evidence.validationErrors.join("; ")}`
      : "stark bridge validation: ok",
    `artifact → ${evidence.starkBridgeArtifact}`,
  ];
}
