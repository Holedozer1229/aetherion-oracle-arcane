# Caduceus → AVTA export contract

`src/lib/caduceusAvta.ts` converts the deterministic Caduceus computation into an unsigned `aetherion.avta.v1` envelope.

## Export flow

1. Run `computeCaduceusHarmonic()`.
2. Supply the exact SHA-256 of the adapter source bytes, a validity window, a unique lowercase-hex nonce, and an issuer ID.
3. Call `exportCaduceusAvta(computation, metadata)`.
4. Persist or transmit `payload`, `inputs`, and `evidence` together.
5. An independently controlled signer adds the Ed25519 signature.
6. EXCAL AVTA verifies the signature, trusted issuer, exact method source bytes, validity window, and canonical input/evidence digests.

The returned payload is intentionally unsigned and its result is always `inconclusive`. It is not a self-authenticating proof and must not be labeled `verified` merely because the computation ran.

## Canonicalization compatibility

Canonical JSON uses sorted object keys, compact JSON, UTF-8, and integer-only numbers, matching EXCAL AVTA v1. The returned `canonicalInputs` and `canonicalEvidence` are supplied for diagnostics and independent cross-language digest checks.

## Key custody

Never place issuer private keys in browser code, frontend environment variables, or this adapter. The signer must be a separate trusted process or hardware-backed key service. EXCAL's verifier only needs the corresponding raw 32-byte public key in its local trust registry.
