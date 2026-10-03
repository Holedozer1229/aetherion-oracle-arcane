/**
 * DLP break honesty analysis — formal separation of fold-ledger reversibility
 * from secp256k1 / ECDSA discrete logarithm.
 *
 * What WAS "broken": perceived information loss in the Merkaba fold pipeline —
 * with FoldLedger, fold → unfold round-trips recover the exact message.
 *
 * What was NOT broken: recovering a private scalar k from public key Q = k·G on
 * secp256k1 without the secret or a tiny lab search space.
 *
 * Caduceus attestation framing may say "DLP break" — that is narrative only unless
 * a mathematical attack on 256-bit ECDLP is demonstrated (this module does not).
 */

import { Point } from "@noble/secp256k1";
import { deriveSchnorrKeypair } from "../qai/caduceusSchnorr";
import {
  groverHonestyRails,
  groverLabKeySearch,
  MAX_LAB_KEY_BITS,
  SECP256K1_KEY_BITS,
  TETRA_GROVER_SPEC,
} from "../qai/tetraGrover";
import { merkabaFold, merkabaUnfold } from "./merkabaUnfold";
import { merkabaReverseVerdict } from "./merkabaReverse";

export const DLP_BREAK_ANALYSIS_KIND = "dlp-break-honesty";
export const DLP_BREAK_ANALYSIS_VERSION = "1.0.0";

export const DLP_BREAK_HEADLINE =
  "We broke fold-loss (ledger round-trip), not secp256k1 discrete log.";

export const DLP_BREAK_NARRATIVE =
  "Merkaba unfold with FoldLedger recovers message WITH the ledger — not the private key from a pubkey alone.";

export type DlpBreakVerdict = {
  headline: string;
  whatWasBroken: string[];
  whatWasNotBroken: string[];
  foldLedgerNote: string;
  secp256k1Note: string;
  groverNote: string;
  attestationNarrativeOnly: string;
};

export type FoldLedgerRoundTripDemo = {
  message: string;
  digestHex: string;
  recovered: string;
  verified: boolean;
  ledgerSteps: number;
  note: string;
};

export type PubkeyOnlyDlpAttempt = {
  seed: string;
  publicKeyHex: string;
  /** Always null — pubkey-only path is fail-closed. */
  secretKeyRecovered: null;
  status: "FAIL_CLOSED";
  searchSpaceBits: typeof SECP256K1_KEY_BITS;
  labGroverMaxBits: typeof MAX_LAB_KEY_BITS;
  groverLabFoundKey: string | null;
  note: string;
};

export type DlpBreakAnalysis = {
  kind: typeof DLP_BREAK_ANALYSIS_KIND;
  version: typeof DLP_BREAK_ANALYSIS_VERSION;
  generatedAt: string;
  verdict: DlpBreakVerdict;
  foldDemo: FoldLedgerRoundTripDemo;
  dlpAttempt: PubkeyOnlyDlpAttempt;
  merkabaReverseCrossRef: ReturnType<typeof merkabaReverseVerdict>;
  groverHonestyRails: string[];
  rails: string[];
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Static honesty verdict — no side effects. */
export function dlpBreakVerdict(): DlpBreakVerdict {
  return {
    headline: DLP_BREAK_HEADLINE,
    whatWasBroken: [
      "Perceived information loss in the Merkaba fold pipeline — folds rearrange state; FoldLedger is the unfolded memory.",
      "Ledger reversibility: merkabaFold(message) + merkabaUnfold(digest, ledger) → exact message (230+ round-trips verified in lab).",
      "Digest-only geometry steps invert where bijections apply — still bounded by SHA-256 one-way compression without ledger.",
    ],
    whatWasNotBroken: [
      "secp256k1 discrete logarithm: given Q = k·G, recover k without secret material.",
      "ECDSA / BIP340 Schnorr private-key recovery from x-only pubkey alone.",
      "256-bit dual-SHA256 preimage for arbitrary digests (see merkaba-reverse lab — INFEASIBLE).",
    ],
    foldLedgerNote:
      "Unfold recovers message WITH FoldLedger — the ledger is auxiliary data captured at fold time, not a hash inversion.",
    secp256k1Note: `Real ECDLP on ${SECP256K1_KEY_BITS}-bit curves: ~2^${SECP256K1_KEY_BITS} classical; ~2^128 Grover queries still astronomical.`,
    groverNote: `${TETRA_GROVER_SPEC} Lab ≤${MAX_LAB_KEY_BITS} bits only — sqrt speedup in query model, not a ${SECP256K1_KEY_BITS}-bit DLP break.`,
    attestationNarrativeOnly:
      'Caduceus / speculative "DLP break" attestation language is narrative framing unless a peer-reviewed attack on secp256k1 is published.',
  };
}

/** Demonstrates fold + ledger round-trip (what actually works). */
export function runFoldLedgerRoundTripDemo(
  message = "dlp-honesty-lab",
  mode: "geometry" | "bitcoin-isomorph" = "bitcoin-isomorph",
): FoldLedgerRoundTripDemo {
  const fold = merkabaFold(message, { mode });
  const unfold = merkabaUnfold(fold.digestHex, fold.ledger);
  return {
    message,
    digestHex: fold.digestHex,
    recovered: unfold.messageText ?? toHex(unfold.message),
    verified: unfold.verified,
    ledgerSteps: fold.ledger.steps.length,
    note: unfold.verified
      ? "Ledger round-trip verified — message recovered with auxiliary FoldLedger, not from digest alone."
      : "Round-trip mismatch — this should not happen with a valid ledger.",
  };
}

/**
 * Attempt to recover private key from pubkey only — always fail-closed.
 * Optionally runs Tetra Grover lab at ≤12 bits against a *different* tiny key space
 * to show Grover does not apply to mainnet scalars.
 */
export function attemptPubkeyOnlyDiscreteLog(seed = "dlp-break-honesty"): PubkeyOnlyDlpAttempt {
  const { secretKey, publicKey } = deriveSchnorrKeypair(seed);
  const publicKeyHex = toHex(publicKey);

  // Pubkey-only path: we deliberately withhold secretKey and do not search 2^256 space.
  void secretKey;
  void Point.fromHex("02" + publicKeyHex.slice(0, 64)); // sanity: valid curve point

  // Grover lab runs on seed-derived *lab* keys at ≤12 bits — not on the 256-bit secret above.
  const groverLab = groverLabKeySearch(`${seed}:grover-demo`, 8);

  return {
    seed,
    publicKeyHex,
    secretKeyRecovered: null,
    status: "FAIL_CLOSED",
    searchSpaceBits: SECP256K1_KEY_BITS,
    labGroverMaxBits: MAX_LAB_KEY_BITS,
    groverLabFoundKey: groverLab.foundKey?.toString(16) ?? null,
    note:
      "Pubkey-only discrete log: FAIL_CLOSED — no 256-bit search attempted. " +
      `Tetra Grover lab (≤${MAX_LAB_KEY_BITS} bits, separate seed) found ${groverLab.foundKey != null ? "a lab key" : "nothing"} — ` +
      "does not recover the secp256k1 Schnorr secret from publicKeyHex above.",
  };
}

/** Full analysis artifact for JSON export and UI panels. */
export function buildDlpBreakAnalysis(options?: {
  message?: string;
  seed?: string;
  mode?: "geometry" | "bitcoin-isomorph";
}): DlpBreakAnalysis {
  const message = options?.message ?? "dlp-honesty-lab";
  const seed = options?.seed ?? "dlp-break-honesty";
  const mode = options?.mode ?? "bitcoin-isomorph";

  return {
    kind: DLP_BREAK_ANALYSIS_KIND,
    version: DLP_BREAK_ANALYSIS_VERSION,
    generatedAt: new Date().toISOString(),
    verdict: dlpBreakVerdict(),
    foldDemo: runFoldLedgerRoundTripDemo(message, mode),
    dlpAttempt: attemptPubkeyOnlyDiscreteLog(seed),
    merkabaReverseCrossRef: merkabaReverseVerdict(),
    groverHonestyRails: groverHonestyRails(),
    rails: [
      DLP_BREAK_HEADLINE,
      "FoldLedger reversibility ≠ ECDSA / secp256k1 discrete log break",
      "Unfold needs ledger captured at fold time — not hash inversion from digest alone",
      "Tetra Grover: O(√N) lab demo for N ≤ 2^12 — not mainnet key recovery",
      "Caduceus attestation 'DLP break' is narrative unless mathematically demonstrated",
    ],
  };
}

/** Console / page trace lines. */
export function dlpBreakTraceLines(
  message = "dlp-honesty-lab",
  seed = "dlp-break-honesty",
): string[] {
  const v = dlpBreakVerdict();
  const fold = runFoldLedgerRoundTripDemo(message);
  const dlp = attemptPubkeyOnlyDiscreteLog(seed);

  return [
    "DLP BREAK HONESTY — fold-loss vs secp256k1 discrete log",
    "═".repeat(72),
    v.headline,
    "",
    "── What WAS broken (fold pipeline) ──",
    ...v.whatWasBroken.map((line) => `  · ${line}`),
    "",
    "── What was NOT broken ──",
    ...v.whatWasNotBroken.map((line) => `  · ${line}`),
    "",
    "── Fold + ledger demo ──",
    `message "${fold.message}" → digest ${fold.digestHex.slice(0, 32)}…`,
    `recovered "${fold.recovered}" · verified=${fold.verified} · ledgerSteps=${fold.ledgerSteps}`,
    fold.note,
    "",
    "── Pubkey-only DLP attempt (fail-closed) ──",
    `pubkey ${dlp.publicKeyHex.slice(0, 32)}…`,
    `secretKeyRecovered ${dlp.secretKeyRecovered} · status ${dlp.status}`,
    `searchSpace 2^${dlp.searchSpaceBits} · Grover lab max ${dlp.labGroverMaxBits} bits`,
    dlp.note,
    "",
    "── Tetra Grover honesty rails ──",
    ...groverHonestyRails().map((r) => `  · ${r}`),
    "",
    "── Caduceus attestation framing ──",
    v.attestationNarrativeOnly,
  ];
}
