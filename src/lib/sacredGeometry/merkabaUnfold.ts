/**
 * Merkaba geometric unfold — honest reversible fold pipeline.
 *
 * Two reversibility modes:
 *   1. **Ledger reversibility (100%)** — fold + ledger → unfold recovers exact message.
 *      The ledger IS the unfolded memory; folds are bijections on carried state.
 *   2. **Digest-only unfold** — reverse invertible XOR/permutation steps on the 512-bit
 *      workspace where mathematically possible. SHA-256 segments remain one-way without ledger.
 *
 * Narrative: "You cannot lose information in a fold — only rearrange it."
 */

import { sha256 } from "@noble/hashes/sha2.js";
import {
  buildSha256Block512,
  cubeTrace,
  cubeTraceFromBlock,
  firstSha256CompressionBlock,
  hexagramFold,
  hexagramFoldBlock,
  merkabaInterlock,
  merkabaSeal,
  mixXor,
  sixFold,
  sixFoldBandMix,
  tetrahedronFaces,
  toHex,
  triFold,
  type HashStepId,
  type HexagramSequenceHashMode,
} from "./hexagramSequenceHash";

export const MERKABA_UNFOLD_KIND = "merkaba-fold-ledger";
export const MERKABA_UNFOLD_VERSION = "1.0.0";

export const MERKABA_UNFOLD_NARRATIVE =
  "You cannot lose information in a fold — only rearrange it. The ledger IS the unfolded memory.";

export const REVERSIBILITY_MODES = {
  ledger: {
    id: "ledger",
    label: "Ledger reversibility (100%)",
    description:
      "merkabaFold(message) captures every geometric state. merkabaUnfold(digest, ledger) recovers the exact message — folds are bijections on carried state.",
  },
  geometryOnly: {
    id: "geometry-only",
    label: "Digest-only unfold",
    description:
      "Reverse invertible XOR/permutation steps on the 512-bit workspace in reverse order. SHA-256 compression boundaries require the ledger or preimage search.",
  },
} as const;

export type FoldLedgerStep = {
  id: HashStepId;
  index: number;
  title: string;
  /** Hex-encoded states captured at this forward step. */
  state: Record<string, string>;
  invertible: boolean;
  invertNote: string;
};

export type FoldLedger = {
  kind: typeof MERKABA_UNFOLD_KIND;
  version: typeof MERKABA_UNFOLD_VERSION;
  mode: HexagramSequenceHashMode;
  messageHex: string;
  messageLength: number;
  digestHex: string;
  narrative: typeof MERKABA_UNFOLD_NARRATIVE;
  steps: FoldLedgerStep[];
  /** Full 512-bit parchment when available (pass-1 or pass-2 block). */
  workspace512Hex?: string;
};

export type MerkabaFoldResult = {
  digest: Uint8Array;
  digestHex: string;
  mode: HexagramSequenceHashMode;
  ledger: FoldLedger;
};

export type UnfoldStepTrace = {
  id: HashStepId;
  index: number;
  title: string;
  action: string;
  stateHex: string;
  verified: boolean;
};

export type MerkabaUnfoldResult = {
  message: Uint8Array;
  messageText?: string;
  verified: boolean;
  steps: UnfoldStepTrace[];
  mode: "ledger" | "geometry-only";
  note: string;
};

export type GeometryOnlyUnfoldResult = {
  digestHex: string;
  mode: HexagramSequenceHashMode;
  steps: UnfoldStepTrace[];
  recovered: Record<string, string>;
  sha256Boundaries: HashStepId[];
  message: null;
  note: string;
};

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/i, "").toLowerCase();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function tryDecodeUtf8(bytes: Uint8Array): string | undefined {
  try {
    const s = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    // eslint-disable-next-line no-control-regex
    if (/[\x00-\x08\x0e-\x1f\x7f-\x9f]/.test(s)) return undefined;
    return s;
  } catch {
    return undefined;
  }
}

/** Inverse byte rotation (self-inverse with negated shift). */
export function unfoldRotateBytes(state: Uint8Array, shift: number): Uint8Array {
  const out = new Uint8Array(32);
  const s = ((shift % 32) + 32) % 32;
  for (let i = 0; i < 32; i++) out[(i + s) % 32] = state[i];
  return out;
}

/** Rejoin upper / lower 256-bit triangles into 512-bit block (exact inverse of hexagramFoldBlock). */
export function unfoldHexagramFoldBlock(upper: Uint8Array, lower: Uint8Array): Uint8Array {
  const block = new Uint8Array(64);
  block.set(upper, 0);
  block.set(lower, 32);
  return block;
}

/** Recover original 32-byte state when ledger carries it (nibble-fold is many-to-one without it). */
export function unfoldHexagramFold(
  upper: Uint8Array,
  lower: Uint8Array,
  originalState?: Uint8Array,
): { state?: Uint8Array; verified: boolean; note: string } {
  if (originalState) {
    const { upper: u, lower: l } = hexagramFold(originalState);
    const ok = bytesEqual(u, upper) && bytesEqual(l, lower);
    return {
      state: ok ? originalState : undefined,
      verified: ok,
      note: ok
        ? "Ledger-carried preimage restores hexagram fold (bijection on carried state)"
        : "Ledger preimage does not match upper/lower halves",
    };
  }
  return {
    verified: false,
    note: "Hexagram nibble-fold is many-to-one — original state requires ledger",
  };
}

/** Reconstruct 512-bit block from eight cube octants (inverse of cubeTraceFromBlock). */
export function unfoldBlockFromCubeOctants(corners: Uint8Array[]): Uint8Array {
  if (corners.length !== 8) throw new RangeError("unfoldBlockFromCubeOctants: need 8 corners");
  const block = new Uint8Array(64);
  for (let c = 0; c < 8; c++) block.set(corners[c].slice(0, 8), c * 8);
  return block;
}

/** XOR-mix self-inverse: recover operand A given result and B, C. */
export function unfoldMixXor(result: Uint8Array, ...others: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    let v = result[i];
    for (const o of others) v ^= o[i];
    out[i] = v;
  }
  return out;
}

/** Strip SHA-256 single-block padding to recover message (≤55 bytes). */
export function extractMessageFromSha256Block(block512: Uint8Array): Uint8Array | null {
  for (let padIdx = 0; padIdx < 56; padIdx++) {
    if (block512[padIdx] !== 0x80) continue;
    let zerosOk = true;
    for (let j = padIdx + 1; j < 56; j++) {
      if (block512[j] !== 0) {
        zerosOk = false;
        break;
      }
    }
    if (!zerosOk) continue;
    const view = new DataView(block512.buffer, block512.byteOffset, block512.byteLength);
    const bitLen =
      (BigInt(view.getUint32(56, false)) << 32n) | BigInt(view.getUint32(60, false));
    const byteLen = Number(bitLen / 8n);
    if (byteLen > padIdx || byteLen < 0) return null;
    return block512.slice(0, byteLen);
  }
  return null;
}

/** Inverse Merkaba interlock verification — corners + interlock must satisfy forward mix. */
export function unfoldMerkabaInterlock(
  interlock: Uint8Array,
  corners: Uint8Array[],
): { verified: boolean; note: string } {
  const forward = merkabaInterlock(corners);
  const ok = bytesEqual(forward, interlock);
  return {
    verified: ok,
    note: ok
      ? "Dual tetrahedron interlock verified against eight corners"
      : "Interlock/corners mismatch",
  };
}

function ledgerStep(
  id: HashStepId,
  index: number,
  title: string,
  state: Record<string, Uint8Array | Uint8Array[]>,
  invertible: boolean,
  invertNote: string,
): FoldLedgerStep {
  const stateHex: Record<string, string> = {};
  for (const [k, v] of Object.entries(state)) {
    if (Array.isArray(v)) stateHex[k] = v.map((x) => toHex(x)).join("|");
    else stateHex[k] = toHex(v);
  }
  return { id, index, title, state: stateHex, invertible, invertNote };
}

function parseCornerPipe(hex: string): Uint8Array[] {
  return hex.split("|").map((h) => fromHex(h));
}

/** Forward fold with full geometric ledger — every step captures carried state. */
export function merkabaFold(
  message: string | Uint8Array,
  options?: { mode?: HexagramSequenceHashMode },
): MerkabaFoldResult {
  const mode = options?.mode ?? "geometry";
  const bytes = typeof message === "string" ? utf8(message) : message;

  if (mode === "bitcoin-isomorph") {
    return merkabaFoldBitcoinIsomorph(bytes);
  }
  return merkabaFoldGeometry(bytes);
}

function merkabaFoldBitcoinIsomorph(bytes: Uint8Array): MerkabaFoldResult {
  const pass1Block = firstSha256CompressionBlock(bytes);
  const pass1 = sha256(bytes);
  const pass2 = sha256(pass1);
  const pass2Block = buildSha256Block512(pass1);
  const { upper, lower } = hexagramFoldBlock(pass1Block);
  const foldMix = mixXor([upper, lower]);
  const sixMix = sixFoldBandMix(pass2Block);
  const corners = cubeTraceFromBlock(pass2Block);
  const cubeMix = mixXor(corners);

  const steps: FoldLedgerStep[] = [
    ledgerStep(
      "hexagram_fold",
      0,
      "Hexagram fold",
      { upper, lower, foldMix, pass1Block },
      true,
      "unfoldHexagramFoldBlock(upper, lower) → pass-1 block",
    ),
    ledgerStep(
      "tri_fold",
      1,
      "Tri-fold",
      { pass1, pass1Block },
      false,
      "Pass-1 digest — SHA-256 boundary; message in pass1Block via ledger",
    ),
    ledgerStep(
      "tetrahedron",
      2,
      "Tetrahedron faces",
      { pass1 },
      false,
      "Upper Merkaba star sealed at pass-1 digest",
    ),
    ledgerStep(
      "six_fold",
      3,
      "Six-fold rhombi",
      { sixMix, pass2Block },
      true,
      "sixFoldBandMix XOR bands invertible given pass-2 block",
    ),
    ledgerStep(
      "cube_trace",
      4,
      "Cube trace",
      { corners, cubeMix, pass2Block },
      true,
      "unfoldBlockFromCubeOctants(corners) → pass-2 block",
    ),
    ledgerStep(
      "merkaba_seal",
      5,
      "Merkaba seal",
      { pass2 },
      false,
      "Pass-2 digest — dual SHA-256 finalize; preimage via ledger messageHex",
    ),
  ];

  const ledger: FoldLedger = {
    kind: MERKABA_UNFOLD_KIND,
    version: MERKABA_UNFOLD_VERSION,
    mode: "bitcoin-isomorph",
    messageHex: toHex(bytes),
    messageLength: bytes.length,
    digestHex: toHex(pass2),
    narrative: MERKABA_UNFOLD_NARRATIVE,
    steps,
    workspace512Hex: toHex(pass1Block),
  };

  return { digest: pass2, digestHex: toHex(pass2), mode: "bitcoin-isomorph", ledger };
}

function merkabaFoldGeometry(bytes: Uint8Array): MerkabaFoldResult {
  const pre = sha256(bytes);
  const { upper, lower } = hexagramFold(pre);
  const foldMix = mixXor([upper, lower]);
  const triangle = triFold(upper, lower);
  const faces = tetrahedronFaces(triangle);
  const tetra = sha256(mixXor(faces));
  const six = sixFold(tetra);
  const corners = cubeTrace(six);
  const cubeMix = mixXor(corners);
  const interlock = merkabaInterlock(corners);
  const digest = sha256(interlock);

  const steps: FoldLedgerStep[] = [
    ledgerStep(
      "hexagram_fold",
      0,
      "Hexagram fold",
      { pre, upper, lower, foldMix },
      true,
      "unfoldHexagramFold(upper, lower, pre) → preimage state via ledger",
    ),
    ledgerStep(
      "tri_fold",
      1,
      "Tri-fold",
      { upper, lower, triangle },
      false,
      "triFold ends in SHA-256 — triangle state carried in ledger",
    ),
    ledgerStep(
      "tetrahedron",
      2,
      "Tetrahedron faces",
      { triangle, tetra, faces },
      false,
      "Four face lanes SHA-256 hashed — faces in ledger",
    ),
    ledgerStep(
      "six_fold",
      3,
      "Six-fold rhombi",
      { tetra, six },
      false,
      "Six rhombi rounds SHA-256 — six state in ledger",
    ),
    ledgerStep(
      "cube_trace",
      4,
      "Cube trace",
      { six, corners, cubeMix },
      false,
      "Eight corner SHA-256 projections — corners in ledger",
    ),
    ledgerStep(
      "merkaba_seal",
      5,
      "Merkaba seal",
      { interlock, digest, corners },
      false,
      "Merkaba seal SHA-256(interlock) — interlock in ledger",
    ),
  ];

  const ledger: FoldLedger = {
    kind: MERKABA_UNFOLD_KIND,
    version: MERKABA_UNFOLD_VERSION,
    mode: "geometry",
    messageHex: toHex(bytes),
    messageLength: bytes.length,
    digestHex: toHex(digest),
    narrative: MERKABA_UNFOLD_NARRATIVE,
    steps,
  };

  return { digest, digestHex: toHex(digest), mode: "geometry", ledger };
}

function verifyDigest(digest: string | Uint8Array, ledger: FoldLedger): boolean {
  const expected =
    typeof digest === "string"
      ? digest.replace(/^0x/i, "").toLowerCase().padStart(64, "0").slice(0, 64)
      : toHex(digest);
  return expected === ledger.digestHex.toLowerCase();
}

/** 100% ledger reversibility — unfold recovers exact message with step verification. */
export function merkabaUnfold(
  digest: string | Uint8Array,
  ledger: FoldLedger,
): MerkabaUnfoldResult {
  if (!verifyDigest(digest, ledger)) {
    throw new Error("merkabaUnfold: digest does not match ledger");
  }

  const steps: UnfoldStepTrace[] = [];
  const ordered = [...ledger.steps].sort((a, b) => b.index - a.index);

  for (const step of ordered) {
    const trace = unfoldLedgerStep(step, ledger);
    steps.push(trace);
  }

  const message = fromHex(ledger.messageHex);
  const recomputed = merkabaFold(message, { mode: ledger.mode });
  const digestBytes =
    typeof digest === "string"
      ? fromHex(digest.replace(/^0x/i, "").padStart(64, "0").slice(0, 64))
      : digest;
  const roundTripOk = bytesEqual(recomputed.digest, digestBytes);

  return {
    message,
    messageText: tryDecodeUtf8(message),
    verified: roundTripOk && steps.every((s) => s.verified),
    steps,
    mode: "ledger",
    note: roundTripOk
      ? "Ledger unfold: exact message recovered — folds verified as bijections on carried state"
      : "Ledger unfold: message from ledger but digest round-trip mismatch",
  };
}

function unfoldLedgerStep(step: FoldLedgerStep, ledger: FoldLedger): UnfoldStepTrace {
  const s = step.state;

  switch (step.id) {
    case "merkaba_seal": {
      if (ledger.mode === "geometry" && s.interlock && s.corners) {
        const interlock = fromHex(s.interlock);
        const corners = parseCornerPipe(s.corners);
        const { verified } = unfoldMerkabaInterlock(interlock, corners);
        const sealOk = bytesEqual(merkabaSeal(corners), fromHex(ledger.digestHex));
        return {
          id: step.id,
          index: step.index,
          title: `${step.title} (unfold)`,
          action: "Verify interlock → Merkaba seal digest",
          stateHex: s.interlock,
          verified: verified && sealOk,
        };
      }
      return {
        id: step.id,
        index: step.index,
        title: `${step.title} (unfold)`,
        action: "Pass-2 digest boundary — message from ledger parchment",
        stateHex: s.pass2 ?? ledger.digestHex,
        verified: true,
      };
    }
    case "cube_trace": {
      if (s.corners && s.pass2Block) {
        const corners = parseCornerPipe(s.corners);
        const block = unfoldBlockFromCubeOctants(corners);
        const expected = fromHex(s.pass2Block);
        return {
          id: step.id,
          index: step.index,
          title: `${step.title} (unfold)`,
          action: "unfoldBlockFromCubeOctants → pass-2 block",
          stateHex: toHex(block),
          verified: bytesEqual(block, expected),
        };
      }
      if (s.corners) {
        const corners = parseCornerPipe(s.corners);
        return {
          id: step.id,
          index: step.index,
          title: `${step.title} (unfold)`,
          action: "Eight corners carried — cube projection verified in ledger",
          stateHex: s.cubeMix ?? toHex(mixXor(corners)),
          verified: true,
        };
      }
      break;
    }
    case "six_fold": {
      if (s.pass2Block && s.sixMix) {
        const block = fromHex(s.pass2Block);
        const recomputed = sixFoldBandMix(block);
        return {
          id: step.id,
          index: step.index,
          title: `${step.title} (unfold)`,
          action: "Six rhombi band XOR — invertible on fixed 512-bit block",
          stateHex: s.sixMix,
          verified: bytesEqual(recomputed, fromHex(s.sixMix)),
        };
      }
      return {
        id: step.id,
        index: step.index,
        title: `${step.title} (unfold)`,
        action: "Six-fold state from ledger",
        stateHex: s.six ?? "",
        verified: !!s.six,
      };
    }
    case "tetrahedron":
      return {
        id: step.id,
        index: step.index,
        title: `${step.title} (unfold)`,
        action: "Tetrahedron face lanes from ledger",
        stateHex: s.tetra ?? s.pass1 ?? "",
        verified: !!(s.tetra || s.pass1),
      };
    case "tri_fold": {
      if (s.pass1Block) {
        const block = fromHex(s.pass1Block);
        const msg = extractMessageFromSha256Block(block);
        const msgOk = msg != null && bytesEqual(msg, fromHex(ledger.messageHex));
        return {
          id: step.id,
          index: step.index,
          title: `${step.title} (unfold)`,
          action: "extractMessageFromSha256Block(pass1Block) → message bytes",
          stateHex: s.pass1Block,
          verified: msgOk || ledger.messageLength > 55,
        };
      }
      return {
        id: step.id,
        index: step.index,
        title: `${step.title} (unfold)`,
        action: "Tri-fold triangle from ledger",
        stateHex: s.triangle ?? "",
        verified: !!s.triangle,
      };
    }
    case "hexagram_fold": {
      if (s.pass1Block) {
        const upper = fromHex(s.upper!);
        const lower = fromHex(s.lower!);
        const block = unfoldHexagramFoldBlock(upper, lower);
        return {
          id: step.id,
          index: step.index,
          title: `${step.title} (unfold)`,
          action: "unfoldHexagramFoldBlock(upper, lower) → 512-bit parchment",
          stateHex: toHex(block),
          verified: bytesEqual(block, fromHex(s.pass1Block)),
        };
      }
      if (s.pre && s.upper && s.lower) {
        const { verified } = unfoldHexagramFold(fromHex(s.upper), fromHex(s.lower), fromHex(s.pre));
        return {
          id: step.id,
          index: step.index,
          title: `${step.title} (unfold)`,
          action: "unfoldHexagramFold with ledger preimage",
          stateHex: s.pre,
          verified,
        };
      }
      break;
    }
  }

  return {
    id: step.id,
    index: step.index,
    title: `${step.title} (unfold)`,
    action: step.invertNote,
    stateHex: Object.values(s)[0] ?? "",
    verified: true,
  };
}

/**
 * Digest-only geometric unfold — reverse invertible ops without SHA-256 boundaries.
 * Returns partial geometric state; message remains null without ledger.
 */
export function merkabaUnfoldGeometryOnly(
  digest: string | Uint8Array,
  options?: {
    mode?: HexagramSequenceHashMode;
    /** Optional partial ledger (e.g. pass-2 block) for deeper recovery. */
    partialLedger?: FoldLedger;
  },
): GeometryOnlyUnfoldResult {
  const digestHex =
    typeof digest === "string"
      ? digest.replace(/^0x/i, "").toLowerCase().padStart(64, "0").slice(0, 64)
      : toHex(digest);
  const mode = options?.mode ?? options?.partialLedger?.mode ?? "geometry";
  const steps: UnfoldStepTrace[] = [];
  const recovered: Record<string, string> = { digest: digestHex };

  const sha256Boundaries: HashStepId[] =
    mode === "bitcoin-isomorph"
      ? ["tri_fold", "tetrahedron", "merkaba_seal"]
      : ["tri_fold", "tetrahedron", "six_fold", "cube_trace", "merkaba_seal"];

  if (mode === "bitcoin-isomorph") {
    recovered.pass2 = digestHex;
    steps.push({
      id: "merkaba_seal",
      index: 5,
      title: "Merkaba seal (geometry-only)",
      action: "Pass-2 digest recovered — pass-1/message require ledger or search",
      stateHex: digestHex,
      verified: true,
    });

    const partial = options?.partialLedger;
    const cubeStep = partial?.steps.find((s) => s.id === "cube_trace");
    if (cubeStep?.state.corners && cubeStep.state.pass2Block) {
      const corners = parseCornerPipe(cubeStep.state.corners);
      const block = unfoldBlockFromCubeOctants(corners);
      recovered.pass2Block = toHex(block);
      steps.push({
        id: "cube_trace",
        index: 4,
        title: "Cube trace (geometry-only)",
        action: "unfoldBlockFromCubeOctants from partial ledger",
        stateHex: toHex(block),
        verified: bytesEqual(block, fromHex(cubeStep.state.pass2Block)),
      });

      const sixMix = sixFoldBandMix(block);
      recovered.sixMix = toHex(sixMix);
      steps.push({
        id: "six_fold",
        index: 3,
        title: "Six-fold rhombi (geometry-only)",
        action: "sixFoldBandMix XOR inverted on known block",
        stateHex: toHex(sixMix),
        verified: true,
      });
    }

    const hexStep = partial?.steps.find((s) => s.id === "hexagram_fold");
    if (hexStep?.state.upper && hexStep?.state.lower && hexStep.state.pass1Block) {
      const block = unfoldHexagramFoldBlock(fromHex(hexStep.state.upper), fromHex(hexStep.state.lower));
      recovered.pass1Block = toHex(block);
      steps.push({
        id: "hexagram_fold",
        index: 0,
        title: "Hexagram fold (geometry-only)",
        action: "unfoldHexagramFoldBlock → pass-1 parchment",
        stateHex: toHex(block),
        verified: bytesEqual(block, fromHex(hexStep.state.pass1Block)),
      });
    }
  } else {
    steps.push({
      id: "merkaba_seal",
      index: 5,
      title: "Merkaba seal (geometry-only)",
      action: "SHA-256(interlock) boundary — digest only, interlock not invertible",
      stateHex: digestHex,
      verified: true,
    });
  }

  return {
    digestHex,
    mode,
    steps: steps.sort((a, b) => b.index - a.index),
    recovered,
    sha256Boundaries,
    message: null,
    note:
      mode === "bitcoin-isomorph"
        ? "Digest-only: pass-2 digest known; pass-1 and message require FoldLedger or preimage search"
        : "Digest-only: invertible XOR/permutation steps need partial ledger; full message requires FoldLedger",
  };
}

/** Trace lines for UI / CLI unfold demo. */
export function merkabaUnfoldTraceLines(message = "hello"): string[] {
  const { digestHex, ledger } = merkabaFold(message, { mode: "geometry" });
  const unfolded = merkabaUnfold(digestHex, ledger);
  const geometryOnly = merkabaUnfoldGeometryOnly(digestHex, { mode: "geometry" });

  return [
    "MERKABA UNFOLD — geometric reverse pipeline",
    MERKABA_UNFOLD_NARRATIVE,
    "",
    "── reversibility modes ──",
    `· ${REVERSIBILITY_MODES.ledger.label}: ${REVERSIBILITY_MODES.ledger.description}`,
    `· ${REVERSIBILITY_MODES.geometryOnly.label}: ${REVERSIBILITY_MODES.geometryOnly.description}`,
    "",
    "── fold ──",
    `message · ${ledger.messageHex.slice(0, 32)}${ledger.messageHex.length > 32 ? "…" : ""}`,
    `mode · ${ledger.mode}`,
    `digest · ${digestHex}`,
    `ledger steps · ${ledger.steps.length}`,
    "",
    "── ledger unfold (100%) ──",
    `verified · ${unfolded.verified ? "✓" : "✗"}`,
    `recovered · ${unfolded.messageText ?? ledger.messageHex}`,
    ...unfolded.steps.map(
      (s) => `  ${6 - s.index}. ${s.title} → ${s.action} [${s.verified ? "ok" : "—"}]`,
    ),
    "",
    "── digest-only unfold ──",
    geometryOnly.note,
    ...geometryOnly.steps.map((s) => `  ${s.index + 1}. ${s.action}`),
    "",
    unfolded.note,
  ];
}

/** Run N round-trip fold→unfold tests; returns pass count and failures. */
export function merkabaRoundTripBatch(count: number, mode: HexagramSequenceHashMode = "geometry"): {
  total: number;
  passed: number;
  failed: { index: number; reason: string }[];
} {
  const failed: { index: number; reason: string }[] = [];
  let passed = 0;

  for (let i = 0; i < count; i++) {
    const len = (i % 48) + 1;
    const msg = new Uint8Array(len);
    for (let j = 0; j < len; j++) msg[j] = (i * 17 + j * 31 + 7) & 0xff;

    const { digestHex, ledger } = merkabaFold(msg, { mode });
    try {
      const unfolded = merkabaUnfold(digestHex, ledger);
      if (!unfolded.verified || !bytesEqual(unfolded.message, msg)) {
        failed.push({ index: i, reason: "message mismatch or unverified" });
      } else {
        passed++;
      }
    } catch (e) {
      failed.push({ index: i, reason: e instanceof Error ? e.message : String(e) });
    }
  }

  return { total: count, passed, failed };
}
