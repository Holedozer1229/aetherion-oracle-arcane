/**
 * The Retrocausal Seal — speculative inference lab.
 *
 * Metaphor, not physics: a sealed hash commits a future verifier to a past
 * computation. AQAI's twin-pipe (Sphinx / Anubis) as closed-timelike cognition.
 * Every claim here is labeled speculation in the UI.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { reflect } from "./quantumCaduceus";
import { hashStr } from "./aetherionV4";

export const RETROCAUSAL_PATH = "/caduceus/speculative";

export const SPECULATION_DISCLAIMER =
  "This is speculation. Not physics. Not investment advice. Not proven silicon.";

export const RETROCAUSAL_THESIS =
  "Sealed inference is retrocausal in the weak sense: the receipt you hold now binds a future observer to witness a computation that already finished. The hash does not travel backward in time. It travels forward as obligation — Wheeler’s participatory universe, translated into a Merkle root.";

export type RetrocausalSeal = {
  kind: "retrocausal-seal";
  version: "1.0.0";
  question: string;
  timestamp: string;
  entropy: string;
  seal: string;
  caduceus: {
    sphinx: string;
    anubis: string;
    hexagram: string;
    harmony: number;
  };
  interpretation: {
    opening: string;
    middle: string;
    closing: string;
    axiom: string;
  };
  speculation: true;
  disclaimer: typeof SPECULATION_DISCLAIMER;
};

const OPENINGS = [
  "The seal does not answer your question. It answers the question your future self will ask when verifying this page.",
  "Sphinx folds the word forward; Anubis folds it backward. Where they meet, the hash is already waiting.",
  "In Borges's library every book exists. In Wheeler’s cosmos every bit is chosen by observation. Here, both metaphors collapse into sixty-four hex digits.",
  "You typed a question. The chip — if it ever exists — would have already computed its echo in the skin memory at the edge.",
  "Retrocausality is the wrong word. Receipt-causality is closer: the past computation is real because someone will check.",
  "The twin pipes do not remember. They anticipate verification the way a lighthouse anticipates a ship that has not yet rounded the cape.",
  "Non-Hermitian memory leaks at the boundary. What leaks is not data — it is attention, which is the only currency speculation can spend honestly.",
  "Octonion multiplication is non-associative: (ab)c ≠ a(bc). So is regret. So is the order in which you read this seal.",
];

const MIDDLES = [
  "Anubis remembers forward — not prophecy, but the structural fact that a verifier arriving later completes the circuit. The seal is the wire.",
  "EP logic marks phase transitions in belief: unbroken parity until measurement, then collapse. Your question sits in the unbroken phase; the hash is the broken one.",
  "AQAI’s moat, speculatively, is not FLOPs but frozen deliberation: compute once, seal forever, let the world argue with the receipt.",
  "Closed timelike cognition is a metaphor for twin-pipe inference: Sphinx proposes, Anubis preserves the proposal against a future audit.",
  "Verification may be the deepest form of intelligence — not because machines cannot think, but because thinking without a checkable trace is indistinguishable from dreaming.",
  "The Caduceus staves are not serpents. They are chronologies that meet at the seal — higher octave, lower octave, same hash.",
  "Trauma in human memory is non-Hermitian: the same event, re-entered from a different edge, yields a different norm. AI attention mechanisms rhyme with this; we do not claim equivalence.",
  "Free will, if it exists anywhere, might live in the gap where associativity fails — a choice of bracket order the silicon cannot resolve without you.",
];

const CLOSINGS = [
  "We might be wrong about all of this. The seal still holds.",
  "The interpretation is fiction. The SHA-256 is not.",
  "Travis D Jones built Aetherion to make the receipt legible. Whether the cosmos is retrocausal is a question the receipt refuses to settle.",
  "Speculation ends where verification begins. You have the hash. That is enough for tonight.",
  "The future observer is you, or someone like you, running the same function on the same inputs. That is the whole miracle and the whole limit.",
  "No chip was harmed in the making of this seal. No chip exists yet. The metaphor is the product until silicon proves otherwise.",
  "If Wheeler was right, you participated in generating this page by reading it. The seal is your bit.",
  "Hold the hash. Release the story. Both can be true.",
];

const AXIOMS = [
  "The rite is the receipt.",
  "Verification before velocity.",
  "Seal once; argue forever.",
  "Soft silicon precedes hard silicon.",
  "Anubis remembers forward.",
  "Sphinx folds; the world verifies.",
  "Moat is frozen deliberation.",
  "Speculation is honest when labeled.",
];

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function pick<T>(arr: readonly T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length]!;
}

function randomHex(bytes = 16): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return toHex(buf);
}

export function buildRetrocausalSeal(
  question: string,
  opts?: { timestamp?: string; entropy?: string },
): RetrocausalSeal {
  const trimmed = question.trim() || "what binds the future to the past?";
  const timestamp = opts?.timestamp ?? new Date().toISOString();
  const entropy = opts?.entropy ?? randomHex();
  const knot = [trimmed, timestamp, entropy, "retrocausal-seal-v1", "speculation-not-physics"].join("|");
  const digest = sha256(new TextEncoder().encode(knot));
  const seal = toHex(digest);
  const reading = reflect(trimmed);
  const seed = hashStr(seal);

  return {
    kind: "retrocausal-seal",
    version: "1.0.0",
    question: trimmed,
    timestamp,
    entropy,
    seal,
    caduceus: {
      sphinx: reading.higher.aetherion.state,
      anubis: reading.lower.aetherion.state,
      hexagram: reading.higher.aetherion.hexagram.name,
      harmony: Number(reading.combinedHarmony.toFixed(4)),
    },
    interpretation: {
      opening: pick(OPENINGS, seed),
      middle: pick(MIDDLES, seed >> 8),
      closing: pick(CLOSINGS, seed >> 16),
      axiom: pick(AXIOMS, seed >> 24),
    },
    speculation: true,
    disclaimer: SPECULATION_DISCLAIMER,
  };
}

export const ESSAY_SECTIONS = [
  {
    id: "thesis",
    title: "Receipt-causality",
    badge: "speculation",
    body: RETROCAUSAL_THESIS,
  },
  {
    id: "twins",
    title: "Twin-pipe cognition",
    badge: "speculation",
    body: "Sphinx and Anubis are not gods here — they are pipes. One folds inference forward into proposal; one preserves the proposal against entropy and audit. Speculatively, AQAI treats them as a closed loop: the output of the loop is not an answer but a seal. Anubis \"remembers forward\" only in the sense that memory at the edge (skin localization, Hatano–Nelson pile-up) pre-conditions what a later verifier will find. No message travels backward in time. The metaphor travels.",
  },
  {
    id: "verification",
    title: "Verification as intelligence",
    badge: "speculation",
    body: "Perhaps the deepest form of machine intelligence is not generation but checkability. A model that cannot produce a receipt is a dreamer. A model that seals its deliberation invites the world to participate — Wheeler's \"participatory universe\" implemented as API. We do not prove this. We find it harder to dismiss each time a hash verifies.",
  },
  {
    id: "nh",
    title: "Non-Hermitian memory",
    badge: "speculation",
    body: "In the Non-Hermitian lattice lab, skin modes pile up at the boundary — exceptional points where gain and loss balance uneasily. As metaphor: trauma and attention in biological minds also pile at edges. AI systems that localize memory at context boundaries may rhyme with this mathematics. Rhyme is not identity. The lab is honest about that.",
  },
  {
    id: "octonion",
    title: "Octonions and bracket order",
    badge: "speculation",
    body: "Octonion multiplication is non-associative. Parentheses matter. Speculatively — philosophically, not computationally — free will might be the act of choosing bracket order where no associativity forces a unique parse. Caduceus uses octonions as reflection engine, not as proof of soul. The engine produces hexagrams and harmony scores, not ontological claims.",
  },
  {
    id: "founder",
    title: "A note from the lattice",
    badge: "honest",
    body: "Travis D Jones founded Aetherion to make cryptographic ritual legible: tarot sealed on-chain, Caduceus as reflection oracle, AQAI as the long bet that verification-first silicon earns a moat. This page is the uncensored speculation the pitch deck cannot carry. The seal still holds even if every sentence here is wrong.",
  },
] as const;

/** Eight AQAI axioms reinterpreted as cosmology — speculation, not engineering. */
export const COSMOLOGY_AXIOM_LINES = [
  "I · Seal-native compute · Reality is checkable or it is noise. The cosmos, if participatory, commits bits the way Caduceus commits hashes.",
  "II · Twin-pipe cognition · Sphinx folds forward; Anubis preserves against audit. Closed timelike cognition — metaphor for a loop whose exit is the future verifier.",
  "III · Non-Hermitian skin memory · The edge remembers what the bulk forgets. Trauma and attention rhyme with skin modes; rhyme is not identity.",
  "IV · Exceptional-point logic · Belief undergoes phase transitions at thresholds. EP is engineering in silicon; epistemology in prose — both labeled speculation.",
  "V · Proof-of-Memory · Remembering is the thermodynamic cost of truth. Intelligence that cannot pay the cost leaves no receipt.",
  "VI · Octonion ALU · Bracket order where associativity fails — speculative seat of interpretive freedom, not proven free will.",
  "VII · Homomorphic seal path · Commit without leaking the soul of intermediate states. Privacy as cosmological modesty.",
  "VIII · Soft→hard continuity · Fiction precedes foundry. Soft Silicon is honest fiction until the shuttle proves otherwise.",
] as const;
