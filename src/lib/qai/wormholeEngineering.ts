/**
 * Wormhole engineering — formal geometric lab for block-header traversal.
 *
 * NOT actual mining infrastructure. Routes a block header through:
 *   temporal wormhole traversal → Merkaba fold (bitcoin-isomorph) → unity anchor C=1=x
 *
 * Produces a reproducible wormhole receipt and attestation root — evidence only.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { merkabaFold } from "../sacredGeometry/merkabaUnfold";
import {
  hexagramSequenceHashDetailed,
  toHex,
  type HexagramSequenceHashMode,
} from "../sacredGeometry/hexagramSequenceHash";
import {
  traverseTemporalWormhole,
  UNITY_TEMPORAL_SLICE,
  type TemporalWormholeEvidence,
} from "./temporalWormholeTraversal";
import { verifyUnityField, type UnityFieldVerification } from "./unityField";

export const WORMHOLE_ENGINEERING_KIND = "wormhole-engineering";
export const WORMHOLE_ENGINEERING_VERSION = "1.0.0";

export const WORMHOLE_ENGINEERING_SPEC =
  "Wormhole engineering lab — header through temporal wormhole + Merkaba bitcoin-isomorph + unity anchor. Symbolic geometry, NOT spacetime mining.";

export type WormholeEngineeringResult = {
  kind: typeof WORMHOLE_ENGINEERING_KIND;
  version: typeof WORMHOLE_ENGINEERING_VERSION;
  seed: string;
  headerHex: string;
  headerLength: number;
  mode: HexagramSequenceHashMode;
  traversal: TemporalWormholeEvidence;
  merkabaDigestHex: string;
  merkabaSteps: number;
  foldDigestHex: string;
  unityAnchor: UnityFieldVerification;
  unityHolds: boolean;
  attestationRoot: string;
  solved: boolean;
  note: string;
  rails: string[];
};

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

/** Deterministic seed from header bytes — reproducible wormhole channel. */
export function wormholeSeedFromHeader(headerBytes: Uint8Array): string {
  return `wormhole-block|${toHex(sha256(headerBytes)).slice(0, 32)}`;
}

/**
 * Engineer a wormhole traversal for a block header.
 * Pipeline: temporal wormhole → Merkaba fold → Merkaba hash → unity anchor C=1=x.
 */
export function engineerWormhole(
  headerBytes: Uint8Array,
  options?: { mode?: HexagramSequenceHashMode; v?: number; u?: number },
): WormholeEngineeringResult {
  const mode = options?.mode ?? "bitcoin-isomorph";
  const seed = wormholeSeedFromHeader(headerBytes);
  const headerHex = toHex(headerBytes);

  const traversal = traverseTemporalWormhole({
    seed,
    v: options?.v ?? 0,
    u: options?.u ?? 0,
    x: UNITY_TEMPORAL_SLICE,
  });

  const fold = merkabaFold(headerHex, { mode });
  const merkaba = hexagramSequenceHashDetailed(headerBytes, { mode });
  const unityAnchor = verifyUnityField({
    x: UNITY_TEMPORAL_SLICE,
    v: options?.v ?? 0,
    u: options?.u ?? 0,
  });

  const attestationPayload = utf8(
    `wormhole-engineering|${seed}|fold:${fold.digestHex}|merkaba:${merkaba.digestHex}|anchor:C=1=x`,
  );
  const attestationRoot = toHex(sha256(attestationPayload));

  const unityHolds = unityAnchor.unityHolds && traversal.unityEmerge.unityHolds;
  const solved = traversal.solved && unityHolds && fold.ledger.steps.length > 0;

  return {
    kind: WORMHOLE_ENGINEERING_KIND,
    version: WORMHOLE_ENGINEERING_VERSION,
    seed,
    headerHex,
    headerLength: headerBytes.length,
    mode,
    traversal,
    merkabaDigestHex: merkaba.digestHex,
    merkabaSteps: merkaba.steps.length,
    foldDigestHex: fold.digestHex,
    unityAnchor,
    unityHolds,
    attestationRoot,
    solved,
    note: solved
      ? "Wormhole engineering pipeline complete — geometric receipt at unity anchor C=1=x."
      : "Wormhole pipeline incomplete — fail-closed (honest lab model).",
    rails: wormholeEngineeringHonestyRails(),
  };
}

export function wormholeEngineeringHonestyRails(): string[] {
  return [
    WORMHOLE_ENGINEERING_SPEC,
    "NOT real spacetime wormhole engineering — symbolic constraint-satisfaction lab",
    "Merkaba bitcoin-isomorph on header = SHA256(SHA256(header)) — matches BTC block hash shape only",
    "ETH block hash is keccak256(RLP header) — Merkaba hash will NOT match ETH block hash",
    "Unity anchor C=1=x is geometric verification, not a mining win",
    "Attestation root is evidence-only — not a block reward claim",
  ];
}
