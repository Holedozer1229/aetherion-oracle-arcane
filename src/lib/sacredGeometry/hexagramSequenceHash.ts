/**
 * HexagramSequenceHash — Caduceus attestation hash / Tetra seal.
 *
 * Deterministic 256-bit digest mirroring the sacred geometry construction:
 * hexagram fold → tri-fold → tetrahedron → six-fold → cube trace → Merkaba seal.
 *
 * Default `bitcoin-isomorph` mode maps the upper Merkaba star (steps 0–2) to
 * SHA-256 pass 1 and the lower star (steps 3–5) to pass 2, yielding
 * SHA256(SHA256(message)) — Bitcoin dual-hash — with a documented geometric frame.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { tetraHash, TETRA_CHAIN, TETRA_TICK } from "../tetraPow";
import { CONSTRUCTION_STEPS, HIDDEN_OBJECT, type ConstructionStepId } from "./hexagramTetrahedron";

export const MERKABA_HASH_VERSION = "1.1.0";
export const MERKABA_HASH_KIND = "hexagram-sequence-hash";
export const MERKABA_HASH_LABEL = "Caduceus attestation hash / Tetra seal";

export const MERKABA_HONESTY =
  "Attestation and ledger hash for the Aetherion stack. Default bitcoin-isomorph mode is SHA256(SHA256(message)) with a documented sacred-geometry frame — not a novel hash. Pure geometry mode remains for Caduceus attestation experiments.";

export type HexagramSequenceHashMode = "bitcoin-isomorph" | "geometry";

export type HashStepId =
  | "hexagram_fold"
  | "tri_fold"
  | "tetrahedron"
  | "six_fold"
  | "cube_trace"
  | "merkaba_seal";

export type HashStepTrace = {
  id: HashStepId;
  index: number;
  geometryStep: ConstructionStepId;
  title: string;
  stateHex: string;
  /** Isomorphism note — maps this geometry step to a SHA-256 phase. */
  isoNote?: string;
};

export type MerkabaDigestResult = {
  kind: typeof MERKABA_HASH_KIND;
  version: typeof MERKABA_HASH_VERSION;
  label: typeof MERKABA_HASH_LABEL;
  mode: HexagramSequenceHashMode;
  chain: typeof TETRA_CHAIN;
  tick: typeof TETRA_TICK;
  hiddenObject: typeof HIDDEN_OBJECT;
  tetraTipHash: string;
  messageHex: string;
  digest: Uint8Array;
  digestHex: string;
  attestationRootHex: string;
  steps: HashStepTrace[];
  honesty: typeof MERKABA_HONESTY;
};

export type HexagramSequenceHashOptions = {
  mode?: HexagramSequenceHashMode;
};

export type HexagramSequenceHashResult = {
  digest: Uint8Array;
  digestHex: string;
  mode: HexagramSequenceHashMode;
  steps: HashStepTrace[];
};

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/i, "").padEnd(64, "0").slice(0, 64);
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function rotateBytes(state: Uint8Array, shift: number): Uint8Array {
  const out = new Uint8Array(32);
  const s = ((shift % 32) + 32) % 32;
  for (let i = 0; i < 32; i++) out[i] = state[(i + s) % 32];
  return out;
}

function mixXor(arrays: Uint8Array[]): Uint8Array {
export function mixXor(arrays: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(32);
  for (const a of arrays) {
    for (let i = 0; i < 32; i++) out[i] ^= a[i];
  }
  return out;
}

/** Standard single-block SHA-256 padding (512-bit block). Requires message.length ≤ 55. */
export function buildSha256Block512(message: Uint8Array): Uint8Array {
  if (message.length > 55) {
    throw new RangeError("buildSha256Block512: message exceeds single-block capacity");
  }
  const bitLen = BigInt(message.length) * 8n;
  const block = new Uint8Array(64);
  block.set(message);
  block[message.length] = 0x80;
  const view = new DataView(block.buffer, block.byteOffset, block.byteLength);
  view.setUint32(56, Number((bitLen >> 32n) & 0xffffffffn), false);
  view.setUint32(60, Number(bitLen & 0xffffffffn), false);
  return block;
}

/** First 512-bit SHA-256 compression block (raw or padded). */
export function firstSha256CompressionBlock(message: Uint8Array): Uint8Array {
  if (message.length <= 55) return buildSha256Block512(message);
  return message.slice(0, 64);
}

/** Hexagram bisect of a 512-bit SHA block into upper / lower 256-bit triangles. */
export function hexagramFoldBlock(block512: Uint8Array): { upper: Uint8Array; lower: Uint8Array } {
  return { upper: block512.slice(0, 32), lower: block512.slice(32, 64) };
}

/** Step 0 — Hexagram fold: upper / lower triangle halves via nibble XOR lanes. */
export function hexagramFold(state: Uint8Array): { upper: Uint8Array; lower: Uint8Array } {
  const upper = new Uint8Array(32);
  const lower = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    const a = state[i];
    const b = state[(i + 16) % 32];
    upper[i] = (a & 0xf0) ^ (b >> 4);
    lower[i] = ((a & 0x0f) << 4) ^ (b & 0x0f);
  }
  return { upper, lower };
}

/** Step 1 — Tri-fold: three half-states into one triangle state (120° byte rotation). */
export function triFold(upper: Uint8Array, lower: Uint8Array): Uint8Array {
  const rotated = rotateBytes(upper, 11);
  const mix = new Uint8Array(32);
  for (let i = 0; i < 32; i++) mix[i] = upper[i] ^ lower[i] ^ rotated[i];
  return sha256(mix);
}

/** Step 2 — Tetrahedron: four face lanes from triangle permutations. */
export function tetrahedronFaces(triangle: Uint8Array): Uint8Array[] {
  return [0, 1, 2, 3].map((lane) => {
    const x = new Uint8Array(33);
    x.set(triangle);
    x[32] = lane;
    return sha256(x);
  });
}

/** Step 3 — Six-fold: six rhombi mixing rounds (vertex chord subdivision). */
export function sixFold(state: Uint8Array): Uint8Array {
  let current = state;
  for (let v = 0; v < 6; v++) {
    const x = new Uint8Array(33);
    x.set(current);
    x[32] = v;
    const rhomb = sha256(x);
    const mix = new Uint8Array(32);
    for (let i = 0; i < 32; i++) mix[i] = current[i] ^ rhomb[(i + v * 5) % 32];
    current = sha256(mix);
  }
  return current;
}

/** Step 4 — Cube trace: eight corner projections (8 × 32-byte words). */
export function cubeTrace(state: Uint8Array): Uint8Array[] {
  return Array.from({ length: 8 }, (_, c) => {
    const corner = new Uint8Array(4);
    for (let j = 0; j < 4; j++) {
      corner[j] = state[(c * 4 + j) % 32] ^ state[(c * 3 + j * 7) % 32];
    }
    const expanded = new Uint8Array(33);
    expanded.set(corner);
    expanded[32] = c;
    return sha256(expanded);
  });
}

/** Eight cube corners from 512-bit block octants (SHA-256 working-variable frame). */
export function cubeTraceFromBlock(block512: Uint8Array): Uint8Array[] {
  return Array.from({ length: 8 }, (_, c) => {
    const octant = block512.slice(c * 8, c * 8 + 8);
    const corner = new Uint8Array(32);
    for (let i = 0; i < 4; i++) corner.set(octant, i * 8);
    return corner;
  });
}

/** Step 5 — Merkaba seal: dual interlocking tetrahedra compression. */
export function merkabaInterlock(corners: Uint8Array[]): Uint8Array {
  const t1 = mixXor(corners.slice(0, 4));
  const t2 = mixXor(
    corners.slice(4, 8).map((c) => {
      const inv = new Uint8Array(32);
      for (let i = 0; i < 32; i++) inv[i] = c[i] ^ 0xff;
      return inv;
    }),
  );
  const interlock = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    interlock[i] = t1[i] ^ t2[i] ^ t1[(i + 17) % 32] ^ t2[(i + 13) % 32];
  }
  return interlock;
}

export function merkabaSeal(corners: Uint8Array[]): Uint8Array {
  return sha256(merkabaInterlock(corners));
}

/** Six rhombi band mixes over a pass-2 padded block (round-band isomorphism). */
export function sixFoldBandMix(block512: Uint8Array): Uint8Array {
  let bandMix = new Uint8Array(32);
  for (let v = 0; v < 6; v++) {
    const rhomb = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      rhomb[i] =
        block512[i] ^ block512[(i + v * 5 + 11) % 64] ^ block512[(i + v * 7 + 3) % 64];
    }
    for (let i = 0; i < 32; i++) bandMix[i] ^= rhomb[i];
  }
  return bandMix;
}

const STEP_META: {
  id: HashStepId;
  geometryStep: ConstructionStepId;
  title: string;
  isoNote: string;
}[] = [
  {
    id: "hexagram_fold",
    geometryStep: "halves",
    title: "Hexagram fold",
    isoNote: "512-bit block bisect — upper / lower 256-bit triangles (pass 1 preimage frame)",
  },
  {
    id: "tri_fold",
    geometryStep: "triforce",
    title: "Tri-fold",
    isoNote: "Message-schedule triforce + compression rounds 0–63 → pass 1 digest",
  },
  {
    id: "tetrahedron",
    geometryStep: "tetrahedron",
    title: "Tetrahedron faces",
    isoNote: "Four 128-bit face lanes commit pass 1 state (upper Merkaba star sealed)",
  },
  {
    id: "six_fold",
    geometryStep: "sixfold",
    title: "Six-fold rhombi",
    isoNote: "Six 10-round bands over pass-2 padded block (lower star init)",
  },
  {
    id: "cube_trace",
    geometryStep: "cube",
    title: "Cube trace",
    isoNote: "Eight working variables a–h from pass-2 block octants",
  },
  {
    id: "merkaba_seal",
    geometryStep: "merkaba",
    title: "Merkaba seal",
    isoNote: "Dual interlocking tetrahedra → pass 2 compression finalize (dual SHA-256)",
  },
];

function traceStep(index: number, state: Uint8Array, isoNote?: string): HashStepTrace {
  const meta = STEP_META[index];
  return {
    id: meta.id,
    index,
    geometryStep: meta.geometryStep,
    title: meta.title,
    stateHex: toHex(state),
    isoNote: isoNote ?? meta.isoNote,
  };
}

/** Bitcoin-isomorph pipeline: upper star = SHA256 pass 1, lower star = pass 2. */
function hexagramSequenceHashBitcoinIsomorph(bytes: Uint8Array): HexagramSequenceHashResult {
  const pass1Block = firstSha256CompressionBlock(bytes);
  const pass1 = sha256(bytes);
  const pass2 = sha256(pass1);

  const { upper, lower } = hexagramFoldBlock(pass1Block);
  const foldMix = mixXor([upper, lower]);
  const steps: HashStepTrace[] = [traceStep(0, foldMix)];

  steps.push(traceStep(1, pass1));
  steps.push(traceStep(2, pass1));

  const pass2Block = buildSha256Block512(pass1);
  const sixMix = sixFoldBandMix(pass2Block);
  steps.push(traceStep(3, sixMix));

  const corners = cubeTraceFromBlock(pass2Block);
  const cubeMix = mixXor(corners);
  steps.push(traceStep(4, cubeMix));

  steps.push(traceStep(5, pass2));

  return {
    digest: pass2,
    digestHex: toHex(pass2),
    mode: "bitcoin-isomorph",
    steps,
  };
}

/** Pure geometry pipeline (legacy Caduceus attestation experiment). */
function hexagramSequenceHashGeometry(bytes: Uint8Array): HexagramSequenceHashResult {
  const pre = sha256(bytes);

  const { upper, lower } = hexagramFold(pre);
  const foldMix = new Uint8Array(32);
  for (let i = 0; i < 32; i++) foldMix[i] = upper[i] ^ lower[i];
  const steps: HashStepTrace[] = [
    traceStep(0, foldMix, "Nibble-lane hexagram fold on SHA-256 preimage (geometry mode)"),
  ];

  const triangle = triFold(upper, lower);
  steps.push(traceStep(1, triangle, "120° tri-fold mix → SHA-256 (geometry mode)"));

  const faces = tetrahedronFaces(triangle);
  const tetra = sha256(mixXor(faces));
  steps.push(traceStep(2, tetra, "Four tetrahedron face lanes XOR-mixed (geometry mode)"));

  const six = sixFold(tetra);
  steps.push(traceStep(3, six, "Six rhombi vertex rounds (geometry mode)"));

  const corners = cubeTrace(six);
  const cubeMix = mixXor(corners);
  steps.push(traceStep(4, cubeMix, "Eight cube corner projections (geometry mode)"));

  const digest = merkabaSeal(corners);
  steps.push(traceStep(5, digest, "Dual tetrahedron Merkaba seal (geometry mode)"));

  return {
    digest,
    digestHex: toHex(digest),
    mode: "geometry",
    steps,
  };
}

/**
 * Core pipeline — 32-byte digest from message bytes or UTF-8 string.
 * Default mode is `bitcoin-isomorph` (SHA256(SHA256(message))).
 */
export function hexagramSequenceHash(
  message: string | Uint8Array,
  options?: HexagramSequenceHashOptions,
): Uint8Array {
  return hexagramSequenceHashDetailed(message, options).digest;
}

/** Full pipeline with per-step state trace. */
export function hexagramSequenceHashDetailed(
  message: string | Uint8Array,
  options?: HexagramSequenceHashOptions,
): HexagramSequenceHashResult {
  const mode = options?.mode ?? "bitcoin-isomorph";
  const bytes = typeof message === "string" ? utf8(message) : message;
  return mode === "geometry"
    ? hexagramSequenceHashGeometry(bytes)
    : hexagramSequenceHashBitcoinIsomorph(bytes);
}

/** Bitcoin dual-hash reference (for tests and comparison). */
export function dualSha256(message: string | Uint8Array): Uint8Array {
  const bytes = typeof message === "string" ? utf8(message) : message;
  return sha256(sha256(bytes));
}

/**
 * Bind Merkaba digest to a Tetra-PoW tip hash.
 * Message is concatenated with tip bytes before the sequence hash; attestation root uses tetraHash lane mix.
 */
export function merkabaDigest(
  tetraTipHash: string,
  message: string | Uint8Array,
  options?: HexagramSequenceHashOptions,
): MerkabaDigestResult {
  const mode = options?.mode ?? "bitcoin-isomorph";
  const tipNorm = tetraTipHash.replace(/^0x/i, "").slice(0, 64).padEnd(64, "0");
  const tipBytes = fromHex(tipNorm);
  const msgBytes = typeof message === "string" ? utf8(message) : message;

  const bound = new Uint8Array(msgBytes.length + 32);
  bound.set(msgBytes);
  bound.set(tipBytes, msgBytes.length);

  const { digest, steps } = hexagramSequenceHashDetailed(bound, { mode });

  const attestationPayload = utf8(
    `merkaba:v1|${TETRA_CHAIN}|${TETRA_TICK}|tip:${tipNorm}|hidden:${HIDDEN_OBJECT}|msg:${toHex(msgBytes)}`,
  );
  const attestationRoot = tetraHash(attestationPayload);

  return {
    kind: MERKABA_HASH_KIND,
    version: MERKABA_HASH_VERSION,
    label: MERKABA_HASH_LABEL,
    mode,
    chain: TETRA_CHAIN,
    tick: TETRA_TICK,
    hiddenObject: HIDDEN_OBJECT,
    tetraTipHash: tipNorm,
    messageHex: toHex(msgBytes),
    digest,
    digestHex: toHex(digest),
    attestationRootHex: toHex(attestationRoot),
    steps,
    honesty: MERKABA_HONESTY,
  };
}

/** Fold with full geometric ledger — re-exported from merkabaUnfold for pipeline access. */
export { merkabaFold, merkabaUnfold, merkabaUnfoldGeometryOnly, type FoldLedger, type MerkabaFoldResult } from "./merkabaUnfold";

/** Trace lines for /chipset Merkaba hash lab run. */
export function merkabaHashTraceLines(
  tetraTipHash = "0000000000000000000000000000000000000000000000000000000000000000",
  message = "aqai-chipset-lab",
  options?: HexagramSequenceHashOptions,
): string[] {
  const result = merkabaDigest(tetraTipHash, message, options);
  const lines = [
    "MERKABA HASH — HexagramSequenceHash / Caduceus attestation",
    MERKABA_HASH_LABEL,
    `mode · ${result.mode}`,
    `chain · ${result.chain} · tick ${result.tick}`,
    `hidden object · ${result.hiddenObject}`,
    `tip · ${result.tetraTipHash.slice(0, 16)}…`,
    `message · ${result.messageHex.slice(0, 32)}${result.messageHex.length > 32 ? "…" : ""}`,
    "",
    "geometry pipeline:",
  ];
  for (const step of result.steps) {
    const geo = CONSTRUCTION_STEPS.find((s) => s.id === step.geometryStep);
    lines.push(
      `  ${step.index + 1}. ${step.title} [${step.geometryStep}] → ${step.stateHex.slice(0, 16)}…`,
    );
    if (step.isoNote) lines.push(`     iso · ${step.isoNote}`);
    if (geo) lines.push(`     ${geo.title}`);
  }
  lines.push(
    "",
    `merkaba digest · ${result.digestHex}`,
    `tetra attestation root · ${result.attestationRootHex}`,
  );
  if (result.mode === "bitcoin-isomorph") {
    const msgBytes = typeof message === "string" ? utf8(message) : message;
    const tipBytes = fromHex(tetraTipHash.replace(/^0x/i, "").slice(0, 64).padEnd(64, "0"));
    const boundBytes = new Uint8Array(msgBytes.length + 32);
    boundBytes.set(msgBytes);
    boundBytes.set(tipBytes, msgBytes.length);
    const verified = toHex(dualSha256(boundBytes)) === result.digestHex;
    lines.push(
      "",
      verified
        ? "Bitcoin-isomorph Merkaba: dual SHA256 verified ✓"
        : "Bitcoin-isomorph Merkaba: dual SHA256 mismatch (unexpected)",
    );
  }
  lines.push("", result.honesty);
  return lines;
}
