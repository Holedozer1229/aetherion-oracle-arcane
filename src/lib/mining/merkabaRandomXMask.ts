/**
 * Merkaba × RandomX Mask — honest fail-closed investigation.
 *
 * Monero mainnet consensus requires RandomX (rx/0). Merkaba bitcoin-isomorph is
 * dual SHA-256 — a completely different function. No wrapper, alias, or
 * "isomorph" can make Merkaba bytes pass pool RandomX verification without
 * actually running the RandomX VM on blob+nonce.
 *
 * The ONLY honest path to real XMR:
 *   Merkaba seals/orchestrates the job (lanes, Grover, extradimensional fold)
 *   xmrig computes RandomX — Merkaba digest goes in worker pass/metadata ONLY.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { merkabaDigest } from "../sacredGeometry/hexagramSequenceHash";

export const MERKABA_RANDOMX_MASK_KIND = "merkaba-randomx-mask";
export const MERKABA_RANDOMX_MASK_VERSION = "1.0.0";

/** Fail-closed verdict when user asks to "mask Merkaba as RandomX". */
export type MerkabaRandomXMaskVerdict =
  | "CANNOT_MINE_MAINNET_WITH_MERKABA_HASH"
  | "USE_RANDOMX_DELEGATION";

export const MERKABA_RANDOMX_MASK_HONESTY =
  "Merkaba bitcoin-isomorph (dual SHA-256) cannot substitute RandomX on Monero mainnet. " +
  "Pools and full nodes re-run the RandomX VM on blob+nonce and reject any hash that is not " +
  "the canonical rx/0 output. Merkaba may mask the orchestration layer only; RandomX remains " +
  "the consensus layer. Real XMR requires xmrig (or compatible miner) running rx/0.";

export const CRYPTOGRAPHIC_IMPOSSIBILITY = {
  summary:
    "No wrapper can produce bytes that pass RandomX verification without running RandomX.",
  reasons: [
    "RandomX is a memory-hard VM hash (rx/0); Merkaba bitcoin-isomorph is SHA256(SHA256(x)) — unrelated functions with no known collision map.",
    "Monero pools verify shares by re-computing RandomX(blob, nonce, key) and comparing to submitted hash AND difficulty target — Merkaba output will mismatch ~always (probability ≈ 1 − 2⁻²⁵⁶ per attempt).",
    "RandomX uses a 2 MB scratchpad, 8 program registers, and dataset-dependent instructions; dual SHA-256 has none of this structure — output distributions are independent.",
    "The repo's bitcoin-isomorph mode is provably dual SHA-256 (see merkaba-vs-dual-sha256.json); it is Bitcoin-compatible, not Monero-compatible.",
    "Grover/extradimensional orchestration reorders nonce lanes — it does not transform Merkaba digest into RandomX digest.",
    "Preimage resistance: given target T, finding nonce n with RandomX(blob,n)=h<T is the intended hard problem; Merkaba cannot shortcut this without breaking SHA-256 or RandomX.",
  ],
  layers: {
    orchestration: "Merkaba + Grover + fold-ledger — job binding, worker pass, lane priority",
    consensus: "RandomX rx/0 — only layer pools/nodes accept for XMR rewards",
  },
} as const;

export type MerkabaRandomXMaskAttempt = {
  kind: typeof MERKABA_RANDOMX_MASK_KIND;
  version: typeof MERKABA_RANDOMX_MASK_VERSION;
  updatedAt: string;
  verdict: MerkabaRandomXMaskVerdict;
  honesty: typeof MERKABA_RANDOMX_MASK_HONESTY;
  cryptographicImpossibility: typeof CRYPTOGRAPHIC_IMPOSSIBILITY;
  merkabaDigestHex: string;
  /** What a Merkaba-as-RandomX submit would look like — always rejected on mainnet. */
  maskedAttempt: {
    algorithmClaimed: "rx/0-masked";
    actualAlgorithm: "merkaba-bitcoin-isomorph";
    wouldPassPoolVerification: false;
  };
  /** Honest delegation path — Merkaba orchestrates, xmrig runs RandomX. */
  delegation: {
    algorithm: "rx/0";
    orchestrationSeal: string;
    workerPassField: string;
    xmrigRequired: true;
  };
  poolSimulator?: PoolShareSimulation;
};

export type PoolShareSimulation = {
  blobHex: string;
  nonce: number;
  targetHex: string;
  merkabaHashHex: string;
  /** Placeholder when RandomX VM not embedded — lab documents expected behavior. */
  randomXHashHex: string | null;
  merkabaShare: { accepted: false; reason: string };
  randomXShare: { accepted: boolean; reason: string };
  labNote: string;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

/** Canonical Monero mining blob + nonce preimage for lab comparison. */
export function miningBlobNoncePreimage(blobHex: string, nonce: number): Uint8Array {
  const clean = blobHex.replace(/^0x/i, "").toLowerCase();
  const blob = new Uint8Array(clean.length / 2);
  for (let i = 0; i < blob.length; i++) {
    blob[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  const nonceBytes = new Uint8Array(4);
  new DataView(nonceBytes.buffer).setUint32(0, nonce >>> 0, true);
  const out = new Uint8Array(blob.length + 4);
  out.set(blob);
  out.set(nonceBytes, blob.length);
  return out;
}

/** Merkaba hash over blob+nonce — NOT valid RandomX output. */
export function merkabaHashForBlobNonce(
  blobHex: string,
  nonce: number,
  tetraTipHash = "0".repeat(64),
): string {
  const preimage = miningBlobNoncePreimage(blobHex, nonce);
  const msg = toHex(preimage);
  return merkabaDigest(msg, `blob-nonce|${nonce}`, { mode: "bitcoin-isomorph" }).digestHex;
}

/**
 * Lab stub: deterministic stand-in for RandomX VM output.
 * Real pools use the RandomX reference implementation — NOT this function.
 * Included only so tests can show Merkaba ≠ RandomX for identical blob+nonce.
 */
export function labStubRandomXHash(blobHex: string, nonce: number): string {
  const preimage = miningBlobNoncePreimage(blobHex, nonce);
  return toHex(sha256(utf8(`randomx-lab-stub|${toHex(preimage)}`)));
}

function hashBelowTarget(hashHex: string, targetHex: string): boolean {
  const h = hashHex.replace(/^0x/i, "").padStart(64, "0").slice(0, 64);
  const t = targetHex.replace(/^0x/i, "").padStart(64, "f").slice(0, 64);
  return BigInt(`0x${h}`) <= BigInt(`0x${t}`);
}

/**
 * Pool share simulator — demonstrates Merkaba rejection vs RandomX acceptance path.
 * When `observedRandomXHashHex` is omitted, uses lab stub (documents xmrig ground truth).
 */
export function simulatePoolShareVerification(input: {
  blobHex: string;
  nonce: number;
  targetHex: string;
  tetraTipHash?: string;
  /** Ground-truth RandomX output from xmrig — optional in lab. */
  observedRandomXHashHex?: string;
}): PoolShareSimulation {
  const merkabaHashHex = merkabaHashForBlobNonce(
    input.blobHex,
    input.nonce,
    input.tetraTipHash,
  );
  const randomXHashHex =
    input.observedRandomXHashHex ?? labStubRandomXHash(input.blobHex, input.nonce);

  const merkabaMatchesRandomX = merkabaHashHex === randomXHashHex;
  const merkabaBelowTarget = hashBelowTarget(merkabaHashHex, input.targetHex);
  const randomXBelowTarget = hashBelowTarget(randomXHashHex, input.targetHex);

  return {
    blobHex: input.blobHex,
    nonce: input.nonce,
    targetHex: input.targetHex,
    merkabaHashHex,
    randomXHashHex,
    merkabaShare: {
      accepted: false,
      reason: merkabaMatchesRandomX
        ? "IMPOSSIBLE_COLLISION — Merkaba matched RandomX (probability ≈ 2⁻²⁵⁶); pool still rejects wrong VM"
        : merkabaBelowTarget
          ? "REJECTED — hash below target but pool re-runs RandomX VM; Merkaba output ≠ RandomX(blob,nonce)"
          : "REJECTED — Merkaba hash ≠ RandomX(blob,nonce); pool verification fails",
    },
    randomXShare: {
      accepted: randomXBelowTarget,
      reason: randomXBelowTarget
        ? "ACCEPTED — RandomX(blob,nonce) matches submitted hash and is below pool target"
        : "REJECTED — RandomX hash above pool target (need more nonce search / hashrate)",
    },
    labNote:
      "Mainnet pools run the RandomX reference VM. Merkaba-as-mask always fails step 1 (hash mismatch). " +
      "Lab stub RandomX is NOT mainnet RandomX — use xmrig for real share acceptance.",
  };
}

export type MerkabaOrchestrationContext = {
  tetraTipHash: string;
  merkabaDigestHex: string;
  merkabaSeal: string;
  groverTipHash: string;
  extradimensionalSeal: string;
  networkHeight: number;
};

/**
 * Primary API: attempt to use Merkaba hash as RandomX mask.
 * Always returns CANNOT_MINE_MAINNET_WITH_MERKABA_HASH unless pool simulator
 * hits impossible collision (never on mainnet).
 */
export function attemptMerkabaAsRandomXMask(input?: {
  blobHex?: string;
  nonce?: number;
  targetHex?: string;
  orchestration?: MerkabaOrchestrationContext;
}): MerkabaRandomXMaskAttempt {
  const updatedAt = new Date().toISOString();
  const orch = input?.orchestration ?? {
    tetraTipHash: "0".repeat(64),
    merkabaDigestHex: merkabaDigest("lab", "mask", { mode: "bitcoin-isomorph" }).digestHex,
    merkabaSeal: "0".repeat(64),
    groverTipHash: "0".repeat(64),
    extradimensionalSeal: "0".repeat(64),
    networkHeight: 0,
  };
  const merkabaDigestHex = orch.merkabaDigestHex;

  const blobHex =
    input?.blobHex ??
    toHex(
      sha256(utf8(`lab-blob|${orch.tetraTipHash}|h${orch.networkHeight}`)),
    )
      .repeat(2)
      .slice(0, 152);
  const nonce = input?.nonce ?? 0xdeadbeef;
  const targetHex = input?.targetHex ?? "f".repeat(64);

  const poolSimulator = simulatePoolShareVerification({
    blobHex,
    nonce,
    targetHex,
    tetraTipHash: orch.tetraTipHash,
  });

  const workerPass =
    `quantum=${orch.merkabaSeal.slice(0, 16)};grover=${orch.groverTipHash.slice(0, 8)};` +
    `extradim=${orch.extradimensionalSeal.slice(0, 8)};mask=orchestration-only`;

  return {
    kind: MERKABA_RANDOMX_MASK_KIND,
    version: MERKABA_RANDOMX_MASK_VERSION,
    updatedAt,
    verdict: poolSimulator.merkabaShare.accepted
      ? "USE_RANDOMX_DELEGATION"
      : "CANNOT_MINE_MAINNET_WITH_MERKABA_HASH",
    honesty: MERKABA_RANDOMX_MASK_HONESTY,
    cryptographicImpossibility: CRYPTOGRAPHIC_IMPOSSIBILITY,
    merkabaDigestHex,
    maskedAttempt: {
      algorithmClaimed: "rx/0-masked",
      actualAlgorithm: "merkaba-bitcoin-isomorph",
      wouldPassPoolVerification: false,
    },
    delegation: {
      algorithm: "rx/0",
      orchestrationSeal: orch.merkabaSeal,
      workerPassField: workerPass,
      xmrigRequired: true,
    },
    poolSimulator,
  };
}

export function merkabaRandomXMaskTraceLines(attempt: MerkabaRandomXMaskAttempt): string[] {
  const sim = attempt.poolSimulator;
  return [
    "MERKABA × RANDOMX MASK — cryptographic honesty (fail-closed)",
    attempt.honesty,
    "",
    `verdict · ${attempt.verdict}`,
    "",
    "── why masking fails ──",
    ...CRYPTOGRAPHIC_IMPOSSIBILITY.reasons.map((r) => `· ${r}`),
    "",
    "── layer separation ──",
    `orchestration · ${CRYPTOGRAPHIC_IMPOSSIBILITY.layers.orchestration}`,
    `consensus · ${CRYPTOGRAPHIC_IMPOSSIBILITY.layers.consensus}`,
    "",
    `merkaba digest · ${attempt.merkabaDigestHex.slice(0, 24)}…`,
    `masked attempt · ${attempt.maskedAttempt.actualAlgorithm} claiming ${attempt.maskedAttempt.algorithmClaimed} → pool reject`,
    "",
    "── honest delegation (real XMR) ──",
    `algorithm · ${attempt.delegation.algorithm}`,
    `orchestration seal · ${attempt.delegation.orchestrationSeal.slice(0, 24)}…`,
    `worker pass · ${attempt.delegation.workerPassField.slice(0, 48)}…`,
    `xmrig required · ${attempt.delegation.xmrigRequired}`,
    "",
    ...(sim
      ? [
          "── pool simulator (lab) ──",
          `merkaba hash · ${sim.merkabaHashHex.slice(0, 24)}… → ${sim.merkabaShare.reason}`,
          `randomX hash · ${sim.randomXHashHex?.slice(0, 24) ?? "null"}… → ${sim.randomXShare.reason}`,
          sim.labNote,
        ]
      : []),
  ];
}
