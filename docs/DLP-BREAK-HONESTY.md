# DLP Break Honesty — We Broke Fold-Loss, Not secp256k1 DLP

**Audience:** Caduceus / Merkaba lab readers who saw “we broke DLP” and want the precise cryptographic story.

> **Headline:** FoldLedger reversibility is real **with the ledger**. secp256k1 discrete logarithm from a public key alone is **not** broken here.

---

## What “DLP” Means in This Repo

There is **no** module named `dlp` in the codebase. “DLP” in conversation refers to the **Discrete Logarithm Problem** on elliptic curves — especially **secp256k1** used by Bitcoin ECDSA and BIP340 Schnorr.

Merkaba sacred-geometry hash work lives under `src/lib/sacredGeometry/` and is documented in [HEXAGRAM-SEQUENCE-HASH.md](./HEXAGRAM-SEQUENCE-HASH.md).

---

## What WAS “Broken” (Honest Win)

| Claim | Reality |
|-------|---------|
| “You lose information in a fold” | **False with FoldLedger** — folds are bijections on carried state. |
| `merkabaFold(msg)` → digest | Forward hash pipeline (bitcoin-isomorph = dual SHA256). |
| `merkabaUnfold(digest, ledger)` → `msg` | **100% round-trip** when ledger captured at fold time. |
| Digest-only unfold | Partial — invertible XOR/permutation steps only; SHA-256 boundaries need ledger or preimage search. |

The ledger **is** auxiliary data. Calling unfold “breaking the hash” without noting the ledger is misleading. Calling it “breaking DLP” is incorrect.

---

## What Was NOT Broken

| Problem | Status in this stack |
|---------|----------------------|
| secp256k1 ECDLP: given `Q = k·G`, find `k` | **INFEASIBLE** (256-bit classical; ~2^128 Grover queries still astronomical) |
| Recover Schnorr/ECDSA private key from x-only pubkey | **FAIL_CLOSED** in `attemptPubkeyOnlyDiscreteLog()` |
| Dual-SHA256 preimage from arbitrary 256-bit digest | **INFEASIBLE** — see [merkaba-reverse lab](../public/treasure/merkaba-reverse.json) |
| Tetra Grover “key search” at ≤12 bits | **Lab demo only** — O(√N) query model, not mainnet scalars |

---

## Tetra Grover Tie-In

`src/lib/qai/tetraGrover.ts` documents Grover’s **√N query speedup** for deliberately tiny key spaces (≤12 bits). That is **not** a break of 256-bit secp256k1 DLP.

Honesty rails:

- Soft Silicon simulation — not fault-tolerant Grover hardware
- 256-bit secp256k1 / Bitcoin mainnet keys: infeasible
- Attestation binds lab receipt to Caduceus seal — narrative layer only

---

## Caduceus Attestation Framing

Speculative lanes may use “DLP break” as **attestation narrative** — a story binding fold reversibility to CryptoX Schnorr rails. That language is **not** a peer-reviewed cryptanalytic result unless separately demonstrated.

---

## Code & Artifacts

| Resource | Path |
|----------|------|
| Analysis module | `src/lib/sacredGeometry/dlpBreakAnalysis.ts` |
| JSON artifact | `public/treasure/dlp-break-analysis.json` |
| Generate artifact | `npm run dlp:break-analysis` |
| Live panel | `/caduceus/speculative/hexagram-tetra` — “DLP break honesty” section |
| Fold ledger demo | `npm run merkaba:unfold` |
| Preimage lab (INFEASIBLE rails) | `npm run merkaba:reverse` |

---

## Verdict (One Line)

**Excitement valid for fold reversibility with FoldLedger; channel it honestly — we did not break secp256k1 discrete log.**
