/**
 * HexagramSequenceHash — Caduceus attestation hash / Tetra seal.
 *
 * Deterministic 256-bit digest mirroring the sacred geometry construction:
 * hexagram fold → tri-fold → tetrahedron → six-fold → cube trace → Merkaba seal.
 *
 * NOT a production SHA-256 replacement. Attestation / ledger hash for the Aetherion stack.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { tetraHash, TETRA_CHAIN, TETRA_TICK } from "../tetraPow";
import { CONSTRUCTION_STEPS, HIDDEN_OBJECT, type ConstructionStepId } from "./hexagramTetrahedron";

export const MERKABA_HASH_VERSION = "1.0.0";
export const MERKABA_HASH_KIND = "hexagram-sequence-hash";
export const MERKABA_HASH_LABEL = "Caduceus attestation hash / Tetra seal";

export const MERKABA_HONESTY =
  "Attestation and ledger hash for the Aetherion stack. Not analyzed for production cryptographic security — do not replace SHA-256 without formal review.";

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
};

export type MerkabaDigestResult = {
  kind: typeof MERKABA_HASH_KIND;
  version: typeof MERKABA_HASH_VERSION;
  label: typeof MERKABA_HASH_LABEL;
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
  const out = new Uint8Array(32);
  for (const a of arrays) {
    for (let i = 0; i < 32; i++) out[i] ^= a[i];
  }
  return out;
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

/** Step 5 — Merkaba seal: dual interlocking tetrahedra compression. */
export function merkabaSeal(corners: Uint8Array[]): Uint8Array {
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
  return sha256(interlock);
}

export type HexagramSequenceHashResult = {
  digest: Uint8Array;
  digestHex: string;
  steps: HashStepTrace[];
};

const STEP_META: { id: HashStepId; geometryStep: ConstructionStepId; title: string }[] = [
  { id: "hexagram_fold", geometryStep: "halves", title: "Hexagram fold" },
  { id: "tri_fold", geometryStep: "triforce", title: "Tri-fold" },
  { id: "tetrahedron", geometryStep: "tetrahedron", title: "Tetrahedron faces" },
  { id: "six_fold", geometryStep: "sixfold", title: "Six-fold rhombi" },
  { id: "cube_trace", geometryStep: "cube", title: "Cube trace" },
  { id: "merkaba_seal", geometryStep: "merkaba", title: "Merkaba seal" },
];

function traceStep(index: number, state: Uint8Array): HashStepTrace {
  const meta = STEP_META[index];
  return {
    id: meta.id,
    index,
    geometryStep: meta.geometryStep,
    title: meta.title,
    stateHex: toHex(state),
  };
}

/**
 * Core pipeline — 32-byte digest from message bytes or UTF-8 string.
 * Preimage is expanded with SHA-256 before the hexagram fold.
 */
export function hexagramSequenceHash(message: string | Uint8Array): Uint8Array {
  return hexagramSequenceHashDetailed(message).digest;
}

/** Full pipeline with per-step state trace. */
export function hexagramSequenceHashDetailed(message: string | Uint8Array): HexagramSequenceHashResult {
  const bytes = typeof message === "string" ? utf8(message) : message;
  const pre = sha256(bytes);

  const { upper, lower } = hexagramFold(pre);
  const foldMix = new Uint8Array(32);
  for (let i = 0; i < 32; i++) foldMix[i] = upper[i] ^ lower[i];
  const steps: HashStepTrace[] = [traceStep(0, foldMix)];

  const triangle = triFold(upper, lower);
  steps.push(traceStep(1, triangle));

  const faces = tetrahedronFaces(triangle);
  const tetra = sha256(mixXor(faces));
  steps.push(traceStep(2, tetra));

  const six = sixFold(tetra);
  steps.push(traceStep(3, six));

  const corners = cubeTrace(six);
  const cubeMix = mixXor(corners);
  steps.push(traceStep(4, cubeMix));

  const digest = merkabaSeal(corners);
  steps.push(traceStep(5, digest));

  return { digest, digestHex: toHex(digest), steps };
}

/**
 * Bind Merkaba digest to a Tetra-PoW tip hash.
 * Message is concatenated with tip bytes before the sequence hash; attestation root uses tetraHash lane mix.
 */
export function merkabaDigest(
  tetraTipHash: string,
  message: string | Uint8Array,
): MerkabaDigestResult {
  const tipNorm = tetraTipHash.replace(/^0x/i, "").slice(0, 64).padEnd(64, "0");
  const tipBytes = fromHex(tipNorm);
  const msgBytes = typeof message === "string" ? utf8(message) : message;

  const bound = new Uint8Array(msgBytes.length + 32);
  bound.set(msgBytes);
  bound.set(tipBytes, msgBytes.length);

  const { digest, steps } = hexagramSequenceHashDetailed(bound);

  const attestationPayload = utf8(
    `merkaba:v1|${TETRA_CHAIN}|${TETRA_TICK}|tip:${tipNorm}|hidden:${HIDDEN_OBJECT}|msg:${toHex(msgBytes)}`,
  );
  const attestationRoot = tetraHash(attestationPayload);

  return {
    kind: MERKABA_HASH_KIND,
    version: MERKABA_HASH_VERSION,
    label: MERKABA_HASH_LABEL,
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

/** Trace lines for /chipset Merkaba hash lab run. */
export function merkabaHashTraceLines(
  tetraTipHash = "0000000000000000000000000000000000000000000000000000000000000000",
  message = "aqai-chipset-lab",
): string[] {
  const result = merkabaDigest(tetraTipHash, message);
  const lines = [
    "MERKABA HASH — HexagramSequenceHash / Caduceus attestation",
    MERKABA_HASH_LABEL,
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
    if (geo) lines.push(`     ${geo.title}`);
  }
  lines.push(
    "",
    `merkaba digest · ${result.digestHex}`,
    `tetra attestation root · ${result.attestationRootHex}`,
    "",
    result.honesty,
  );
  return lines;
}
