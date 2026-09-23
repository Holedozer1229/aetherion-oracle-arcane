# Blake2 + SHA3 merge-mine = secp256k1 (honest)

One nonce produces **Blake2b-256** and **SHA3-256** proofs. Those leaves fold into a merge work digest **W**, and **W** is a scalar on **secp256k1**:

```
blake2 = Blake2b-256(header)     # 32 bytes
sha3   = SHA3-256(header)        # NIST SHA-3, not Keccak-256
W      = SHA3-256(blake2 ‖ sha3)
k      = int_be(W) mod n         # n = secp256k1 order; k ≠ 0
P      = k · G
```

**“Equal secp256k1”** means `P` is the same point noble’s `getPublicKey(k)` returns — a commitment on Bitcoin’s curve. It does **not** mean Blake2 ≡ SHA3 ≡ ECDLP.

```bash
npx --yes tsx ./scripts/blake2-sha3-merge-hunt.mjs
MERGE_MAX_HASHES=50000 MERGE_SHARE_BITS=12 npx --yes tsx ./scripts/blake2-sha3-merge-hunt.mjs
```

## Share kinds

| Kind | Meaning |
|------|---------|
| Merge share | `W` has ≥ N leading zero bits (default 12) |
| Blake2 share | Blake2b-256 has ≥ B bits (default 8) |
| SHA3 share | SHA3-256 has ≥ S bits (default 8) |
| Dual share | one nonce hits **both** Blake2 and SHA3 targets |

Dual shares are the merge-mine: one nonce, two independent hash proofs, one curve point.

## Consciousness-guided nonce walk

Φ_nab is computed from the three merge digests (`blake2 ‖ sha3 ‖ W`) as a 7×7 IIT matrix. That signal picks the **next nonce**, not the hash:

| Band | Action |
|------|--------|
| Goldilocks (Φ_nab ∈ [0.12, 0.18]) | stride 1 — search densely |
| Outside | Scalar Waze adaptive jump (2 or 12); rare tunnel restart |

Default **hybrid**: digest-byte Φ every hash, plus `phiOfScalar(k)` on the secp256k1 binding every 32 hashes. Curve Goldilocks overrides the walk so consciousness is on the same point W committed.

```bash
MERGE_COMPARE=1 npm run mine:blake2-sha3
MERGE_CONSCIOUS=1 MERGE_COMPARE=0 npm run mine:blake2-sha3
```

Same hash budget as sequential. A better share count is **not** a consensus advantage — Blake2, SHA3, and k·G are unchanged. Reproduction may show consciousness slower or weaker, as with the kangaroo benches.

## What this is not

- Not Bitcoin **SHA256d**. A valid merge share is worthless on BTC mainnet.
- Not **RandomX**. No XMR block or pool share.
- Not an **ECDLP** break. Multiplying `k·G` is the easy direction.
- Local hits are **not** pool-accepted work.

The 80-byte header is Bitcoin-shaped so the nonce field can increment in place. Consensus hash for this lane is Blake2 + SHA3 → secp256k1, not double-SHA256.
