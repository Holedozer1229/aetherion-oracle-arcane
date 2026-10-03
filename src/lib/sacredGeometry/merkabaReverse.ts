/**
 * Merkaba reversal lab — honest preimage search demo for HexagramSequenceHash.
 *
 * Default bitcoin-isomorph mode is SHA256(SHA256(message)). This module:
 *   1. Symbolically inverts the geometry pipeline labels (not the hash).
 *   2. Searches tiny preimage spaces (dictionary, ≤2-byte brute, Grover-lab ≤12 bits).
 *   3. Reports an explicit verdict: 256-bit dual-SHA256 preimage is infeasible.
 *
 * Does NOT claim to break SHA-256.
 */

import {
  hexagramSequenceHash,
  hexagramSequenceHashDetailed,
  MERKABA_HASH_KIND,
  MERKABA_HASH_VERSION,
  toHex,
  type HashStepId,
} from "./hexagramSequenceHash";
import {
  groverSearch,
  MAX_LAB_KEY_BITS,
  type GroverSearchResult,
} from "../qai/tetraGrover";

export const MERKABA_REVERSE_KIND = "merkaba-reverse-lab";
export const MERKABA_REVERSE_VERSION = "1.0.0";

export const DEFAULT_PREIMAGE_WORDLIST = [
  "",
  "hello",
  "a",
  "hi",
  "test",
  "x",
  "aqai-chipset-lab",
  "hexagram-tetra:v1|step:6|merkaba",
  "Bitcoin block header probe",
];

export type ReverseGeometryStep = {
  index: number;
  stepId: HashStepId;
  title: string;
  forwardLabel: string;
  inverseLabel: string;
  invertible: false;
  note: string;
};

export type MerkabaPreimageSearchMethod = "dictionary" | "brute" | "grover-lab";

export type MerkabaPreimageSearchOptions = {
  wordlist?: string[];
  maxBytes?: number;
  keyBits?: number;
  methods?: MerkabaPreimageSearchMethod[];
  maxBruteAttempts?: number;
};

export type MerkabaPreimageSearchResult = {
  targetDigestHex: string;
  status: "FOUND" | "NOT_FOUND" | "INFEASIBLE";
  preimage?: string;
  preimageHex?: string;
  method?: MerkabaPreimageSearchMethod;
  attempts: number;
  elapsedMs: number;
  grover?: Pick<
    GroverSearchResult,
    "keyBits" | "dimension" | "iterations" | "groverQueries" | "complexityNote"
  >;
  note: string;
};

export type MerkabaReverseVerdict = {
  kind: typeof MERKABA_REVERSE_KIND;
  version: typeof MERKABA_REVERSE_VERSION;
  algorithm: string;
  geometryInverse: string;
  preimageFeasibility: string;
  labScope: string;
  groverNote: string;
  rails: string[];
};

const INVERSE_STEP_META: {
  stepId: HashStepId;
  title: string;
  forwardLabel: string;
  inverseLabel: string;
  note: string;
}[] = [
  {
    stepId: "merkaba_seal",
    title: "Merkaba seal (inverse)",
    forwardLabel: "Dual interlocking tetrahedra → pass 2 compression finalize",
    inverseLabel: "Cannot invert SHA-256 compression finalize — 2^256 candidates per digest bit",
    note: "Lower Merkaba star output is pass-2 digest; one-way.",
  },
  {
    stepId: "cube_trace",
    title: "Cube trace (inverse)",
    forwardLabel: "Eight working variables a–h from pass-2 block octants",
    inverseLabel: "Octant projection is many-to-one — eight 32-byte lanes collapse to one digest",
    note: "Working-variable frame is informational, not reversible.",
  },
  {
    stepId: "six_fold",
    title: "Six-fold rhombi (inverse)",
    forwardLabel: "Six 10-round bands over pass-2 padded block",
    inverseLabel: "Round-band mixing XOR — cannot recover pass-1 digest from band state alone",
    note: "Six rhombi model SHA-256 round bands; not a bijection.",
  },
  {
    stepId: "tetrahedron",
    title: "Tetrahedron faces (inverse)",
    forwardLabel: "Four 128-bit face lanes commit pass 1 state",
    inverseLabel: "Four face lanes seal pass-1 digest — upper star already one-way hashed",
    note: "Pass 1 is SHA-256(message); preimage unknown at 256-bit scale.",
  },
  {
    stepId: "tri_fold",
    title: "Tri-fold (inverse)",
    forwardLabel: "Message-schedule triforce + compression rounds → pass 1 digest",
    inverseLabel: "Cannot unfold message schedule from pass-1 digest",
    note: "Tri-fold maps to SHA-256 pass 1 — standard preimage resistance.",
  },
  {
    stepId: "hexagram_fold",
    title: "Hexagram fold (inverse)",
    forwardLabel: "512-bit block bisect — upper / lower triangles",
    inverseLabel: "Block bisect needs preimage bytes — unavailable from digest-only",
    note: "Forward step needs message bytes, not digest.",
  },
];

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function normalizeDigestHex(digest: string | Uint8Array): string {
  if (typeof digest === "string") {
    return digest.replace(/^0x/i, "").padStart(64, "0").slice(0, 64).toLowerCase();
  }
  return toHex(digest);
}

function digestMatches(candidate: string | Uint8Array, targetHex: string): boolean {
  const d = hexagramSequenceHash(candidate);
  return toHex(d) === targetHex;
}

/** Symbolic inverse trace of the Merkaba geometry pipeline — labels only, not preimage recovery. */
export function reverseMerkabaGeometrySteps(digest: string | Uint8Array): ReverseGeometryStep[] {
  const digestHex = normalizeDigestHex(digest);
  const { steps } = hexagramSequenceHashDetailed("", { mode: "bitcoin-isomorph" });

  return INVERSE_STEP_META.map((meta, revIndex) => {
    const forwardIndex = 5 - revIndex;
    const forward = steps[forwardIndex];
    return {
      index: revIndex,
      stepId: meta.stepId,
      title: meta.title,
      forwardLabel: forward?.title ? `${forward.title}: ${meta.forwardLabel}` : meta.forwardLabel,
      inverseLabel: meta.inverseLabel,
      invertible: false as const,
      note: `${meta.note} Target digest ${digestHex.slice(0, 16)}…`,
    };
  });
}

function searchDictionary(
  targetHex: string,
  wordlist: string[],
): Omit<MerkabaPreimageSearchResult, "targetDigestHex" | "elapsedMs"> | null {
  let attempts = 0;
  for (const word of wordlist) {
    attempts++;
    if (digestMatches(word, targetHex)) {
      return {
        status: "FOUND",
        preimage: word,
        preimageHex: toHex(utf8(word)),
        method: "dictionary",
        attempts,
        note: `Dictionary hit on attempt ${attempts}`,
      };
    }
  }
  return null;
}

function searchBrute(
  targetHex: string,
  maxBytes: number,
  maxAttempts: number,
): Omit<MerkabaPreimageSearchResult, "targetDigestHex" | "elapsedMs"> | null {
  const cap = Math.min(maxAttempts, 256 ** Math.min(maxBytes, 2));
  let attempts = 0;

  for (let len = 1; len <= Math.min(maxBytes, 2); len++) {
    const counters = new Uint8Array(len);
    while (attempts < cap) {
      attempts++;
      const msg = String.fromCharCode(...counters);
      if (digestMatches(msg, targetHex)) {
        return {
          status: "FOUND",
          preimage: msg,
          preimageHex: toHex(utf8(msg)),
          method: "brute",
          attempts,
          note: `Brute force ${len}-byte space, attempt ${attempts}`,
        };
      }
      let carry = true;
      for (let i = len - 1; i >= 0 && carry; i--) {
        counters[i]++;
        if (counters[i] === 0) carry = true;
        else carry = false;
      }
      if (carry) break;
    }
  }
  return null;
}

function searchGroverLab(
  targetHex: string,
  keyBits: number,
): Omit<MerkabaPreimageSearchResult, "targetDigestHex" | "elapsedMs"> | null {
  const bits = Math.min(Math.max(1, keyBits), MAX_LAB_KEY_BITS);
  const predicate = (candidate: bigint) => {
    const byte = Number(candidate & 0xffn);
    return digestMatches(new Uint8Array([byte]), targetHex);
  };
  const grover = groverSearch({ keyBits: bits, predicate });
  if (grover.foundKey != null) {
    const byte = Number(grover.foundKey & 0xffn);
    const msg = String.fromCharCode(byte);
    return {
      status: "FOUND",
      preimage: msg,
      preimageHex: toHex(new Uint8Array([byte])),
      method: "grover-lab",
      attempts: grover.groverQueries,
      grover: {
        keyBits: grover.keyBits,
        dimension: grover.dimension,
        iterations: grover.iterations,
        groverQueries: grover.groverQueries,
        complexityNote: grover.complexityNote,
      },
      note: `Tetra Grover lab oracle found 1-byte preimage at keyBits=${bits}`,
    };
  }
  return {
    status: "NOT_FOUND",
    method: "grover-lab",
    attempts: grover.groverQueries,
    grover: {
      keyBits: grover.keyBits,
      dimension: grover.dimension,
      iterations: grover.iterations,
      groverQueries: grover.groverQueries,
      complexityNote: grover.complexityNote,
    },
    note: `Grover-lab search (≤${MAX_LAB_KEY_BITS} bits) did not mark a matching 1-byte preimage`,
  };
}

/**
 * Search for a Merkaba/bitcoin-isomorph preimage in a tiny lab space only.
 * Returns INFEASIBLE when no lab method applies (e.g. arbitrary 256-bit digest).
 */
export function merkabaPreimageSearch(
  targetDigest: string | Uint8Array,
  options: MerkabaPreimageSearchOptions = {},
): MerkabaPreimageSearchResult {
  const t0 = performance.now();
  const targetHex = normalizeDigestHex(targetDigest);
  const wordlist = options.wordlist ?? DEFAULT_PREIMAGE_WORDLIST;
  const maxBytes = options.maxBytes ?? 4;
  const methods = options.methods ?? ["dictionary", "brute", "grover-lab"];
  const maxBruteAttempts = options.maxBruteAttempts ?? 65536;
  const keyBits = options.keyBits ?? 8;

  let totalAttempts = 0;

  if (methods.includes("dictionary")) {
    const hit = searchDictionary(targetHex, wordlist);
    if (hit?.status === "FOUND") {
      return { targetDigestHex: targetHex, elapsedMs: performance.now() - t0, ...hit };
    }
    totalAttempts += hit?.attempts ?? wordlist.length;
  }

  if (methods.includes("brute") && maxBytes >= 1) {
    const hit = searchBrute(targetHex, maxBytes, maxBruteAttempts);
    if (hit?.status === "FOUND") {
      return { targetDigestHex: targetHex, elapsedMs: performance.now() - t0, ...hit };
    }
    totalAttempts += hit?.attempts ?? 0;
  }

  if (methods.includes("grover-lab")) {
    const hit = searchGroverLab(targetHex, keyBits);
    if (hit?.status === "FOUND") {
      return { targetDigestHex: targetHex, elapsedMs: performance.now() - t0, ...hit };
    }
    totalAttempts += hit?.attempts ?? 0;
  }

  const elapsedMs = performance.now() - t0;
  const labExhausted = methods.every((m) =>
    m === "dictionary" || m === "brute" || m === "grover-lab",
  );

  if (!labExhausted || methods.length === 0) {
    return {
      targetDigestHex: targetHex,
      status: "INFEASIBLE",
      attempts: totalAttempts,
      elapsedMs,
      note: "256-bit dual SHA-256 preimage — not searchable outside tiny lab spaces",
    };
  }

  return {
    targetDigestHex: targetHex,
    status: "NOT_FOUND",
    attempts: totalAttempts,
    elapsedMs,
    note: `Lab search exhausted (${methods.join(", ")}) — preimage not in dictionary/≤${Math.min(maxBytes, 2)}-byte brute/Grover ≤${MAX_LAB_KEY_BITS}-bit demo`,
  };
}

/** Honest assessment: bitcoin-isomorph Merkaba hash preimage is infeasible at 256-bit scale. */
export function merkabaReverseVerdict(): MerkabaReverseVerdict {
  return {
    kind: MERKABA_REVERSE_KIND,
    version: MERKABA_REVERSE_VERSION,
    algorithm: `${MERKABA_HASH_KIND} v${MERKABA_HASH_VERSION} · bitcoin-isomorph = SHA256(SHA256(message))`,
    geometryInverse:
      "Geometry pipeline labels can be traced forward; inverse steps are symbolic only — each stage maps through SHA-256 or XOR projections that are not invertible.",
    preimageFeasibility:
      "256-bit dual-SHA256 preimage for arbitrary digests: computationally infeasible (≈2^256 classical; even Grover at 2^128 queries remains astronomical).",
    labScope: `Lab demo only: dictionary wordlist, ≤2-byte brute (≤65536 attempts), Tetra Grover ≤${MAX_LAB_KEY_BITS}-bit single-byte oracle.`,
    groverNote: `Tetra Grover tie-in: O(√N) query-model demo for N≤2^${MAX_LAB_KEY_BITS}; does not accelerate 256-bit hash inversion.`,
    rails: [
      "This lab does NOT break SHA-256 or Bitcoin dual-hash",
      "FOUND results only when preimage is in the tiny search space by design",
      "INFEASIBLE is the expected verdict for random 256-bit digests",
      "Geometry reverse trace is pedagogical — not a cryptanalytic attack",
    ],
  };
}

export function merkabaReverseTraceLines(
  targetDigest?: string,
  searchMessage = "hello",
): string[] {
  const digestHex =
    targetDigest ?? toHex(hexagramSequenceHash(searchMessage));
  const reverse = reverseMerkabaGeometrySteps(digestHex);
  const search = merkabaPreimageSearch(digestHex);
  const verdict = merkabaReverseVerdict();

  return [
    "MERKABA REVERSE LAB — honest preimage search (does not break SHA-256)",
    verdict.algorithm,
    "",
    "── honesty rails ──",
    ...verdict.rails.map((r) => `· ${r}`),
    "",
    "── symbolic geometry inverse (digest-only) ──",
    ...reverse.map(
      (s) =>
        `${s.index + 1}. ${s.title} [${s.stepId}]`,
    ),
    ...reverse.map((s) => `   inverse · ${s.inverseLabel}`),
    "",
    "── preimage search ──",
    `target digest · ${digestHex}`,
    `status · ${search.status}`,
    search.preimage != null ? `preimage · "${search.preimage}" (${search.preimageHex})` : "preimage · —",
    search.method ? `method · ${search.method}` : "method · —",
    `attempts · ${search.attempts} · ${search.elapsedMs.toFixed(2)} ms`,
    `note · ${search.note}`,
    ...(search.grover
      ? [
          "",
          "── Tetra Grover lane ──",
          `keyBits ${search.grover.keyBits} · dim ${search.grover.dimension}`,
          search.grover.complexityNote,
        ]
      : []),
    "",
    "── verdict ──",
    verdict.preimageFeasibility,
    verdict.labScope,
  ];
}
