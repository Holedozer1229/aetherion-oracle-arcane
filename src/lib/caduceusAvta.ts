/**
 * AVTA v1 export bridge for Caduceus computations.
 *
 * Produces an unsigned envelope and the exact inputs/evidence objects whose
 * canonical SHA-256 digests are committed by that envelope. It deliberately
 * does not sign: issuer private keys belong in an independently controlled
 * signer, never in the browser or this computation module.
 */
import { sha256 } from "@noble/hashes/sha2.js";
import type { computeCaduceusHarmonic } from "./caduceusVerifiableHarmonic";

const AVTA_SCHEMA = "aetherion.avta.v1" as const;
const HEX64 = /^[0-9a-f]{64}$/;
const NONCE = /^[0-9a-f]{32,128}$/;

type CaduceusResult = ReturnType<typeof computeCaduceusHarmonic>;

function canonicalJson(value: unknown): string {
  const encoded = JSON.stringify(value, (_key, item) => {
    if (typeof item === "number" && !Number.isSafeInteger(item)) {
      throw new TypeError("AVTA canonical JSON forbids floating-point values.");
    }
    if (item && typeof item === "object" && !Array.isArray(item)) {
      return Object.fromEntries(
        Object.keys(item).sort().map((key) => [key, (item as Record<string, unknown>)[key]]),
      );
    }
    return item;
  });
  if (encoded === undefined) throw new TypeError("Value is not JSON serializable.");
  return encoded;
}

function digest(value: unknown): string {
  return Array.from(sha256(new TextEncoder().encode(canonicalJson(value))), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export interface CaduceusAvtaMetadata {
  /** SHA-256 of the exact reproducibility source-bundle bytes used for this run. */
  methodSourceSha256: string;
  issuedAt: number;
  expiresAt: number;
  /** Caller-generated unique 32-128 character lowercase hex nonce. */
  nonce: string;
  /** Resolved by the verifier against its local trusted issuer registry. */
  issuerId: string;
}

export interface CaduceusAvtaExport {
  payload: {
    schema: typeof AVTA_SCHEMA;
    claim: string;
    method: { id: string; version: string; sha256: string };
    inputs_sha256: string;
    result: "inconclusive";
    evidence_sha256: string;
    counterexample_sha256: null;
    issued_at: number;
    expires_at: number;
    nonce: string;
    issuer_id: string;
  };
  inputs: Record<string, unknown>;
  evidence: { computation: CaduceusResult };
  canonicalInputs: string;
  canonicalEvidence: string;
}

/**
 * Package a Caduceus result for AVTA v1. This is not a signed attestation.
 * The result remains inconclusive until an independent verifier reruns the
 * method and an authorized issuer signs the envelope.
 */
export function exportCaduceusAvta(
  computation: CaduceusResult,
  metadata: CaduceusAvtaMetadata,
): CaduceusAvtaExport {
  if (!computation || computation.schema !== "aetherion.caduceus.harmonic.v1") {
    throw new TypeError("Unsupported Caduceus computation schema.");
  }
  if (!HEX64.test(metadata.methodSourceSha256)) {
    throw new TypeError("methodSourceSha256 must be lowercase SHA-256 hex.");
  }
  if (!Number.isSafeInteger(metadata.issuedAt) || metadata.issuedAt < 0 ||
      !Number.isSafeInteger(metadata.expiresAt) || metadata.expiresAt <= metadata.issuedAt) {
    throw new TypeError("Invalid AVTA validity window.");
  }
  if (!NONCE.test(metadata.nonce)) throw new TypeError("nonce must be 32-128 lowercase hex characters.");
  if (!metadata.issuerId.trim()) throw new TypeError("issuerId must be non-empty.");

  const inputs = {
    schema: computation.schema,
    normalizedText: computation.input.normalizedText,
    kernelSymbols: computation.input.kernelSymbols,
    expandedKernel: computation.input.expandedKernel,
    engine: computation.engine,
  };
  const evidence = { computation };
  const canonicalInputs = canonicalJson(inputs);
  const canonicalEvidence = canonicalJson(evidence);

  return {
    payload: {
      schema: AVTA_SCHEMA,
      claim: "A Caduceus harmonic computation was produced from the committed inputs and method; independent reproduction is pending.",
      method: {
        id: "aetherion-caduceus-verifiable-harmonic",
        version: "1",
        sha256: metadata.methodSourceSha256,
      },
      inputs_sha256: digest(inputs),
      result: "inconclusive",
      evidence_sha256: digest(evidence),
      counterexample_sha256: null,
      issued_at: metadata.issuedAt,
      expires_at: metadata.expiresAt,
      nonce: metadata.nonce,
      issuer_id: metadata.issuerId,
    },
    inputs,
    evidence,
    canonicalInputs,
    canonicalEvidence,
  };
}
