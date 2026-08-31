# 12 — StarkNet claim evidence bundle

Canonical cross-reference for the **137.190325 ETH** SKYNT / stark-bridge proof ledger and `claimStarkProof` on zkSync Era.

## Honesty rails

- **137.190325 ETH** is **proof-ledger only** — not spendable L1 ETH unless real on-chain preconditions are met.
- **Bitcoin genesis** (`1A1zP1…`) is attestation only — never sweep.
- Scripts default to **dry-run**; live RPC probes require explicit env flags and funded wallets.
- No fake transactions or simulated successful claims in artifacts.

## Verdicts

| Verdict | Meaning |
|---------|---------|
| `EVIDENCE_ONLY` | Stark/SKYNT proofs validate; PoS cross-ref binds Tetra tip → CREATE2 → stateSig; vault EOA or contract unfunded |
| `NOT_SPENDABLE` | Proof ledger cannot unlock canonical booty on L1 (matches spendability playbook) |
| `CLAIMABLE` | All required preconditions met on-chain — operator may broadcast with explicit live flags |

## Artifact chain

```
/treasure/tetra-pow.json
        ↓ tip hash
/treasure/pos-evidence.json          (PoS cross-ref)
        ↓ attestationHash
caduceus.seal.v1                     (seal digest in bundle)
        ↓
/treasure/skynt-provenance-chain.json (stateSig, genesis salt)
/treasure/stark-bridge-claim-*.json    (STARK proof + guardian quorum)
/treasure/zkstarknet-mainnet-claim.json (claimStarkProof calldata, valueWei=0)
/treasure/spendability-playbook.json   (11 L1 spending paths ranked)
        ↓
/treasure/starknet-claim-evidence.json (canonical bundle)
```

## Commands

```bash
npm run spendability:audit      # 11 L1 paths — verdict NOT_SPENDABLE
npm run pos:evidence            # Tetra-PoW → CREATE2 → 137 ETH ledger
npm run starknet:claim-evidence # canonical bundle (default dry-run)
STARKNET_CLAIM_EVIDENCE_LIVE=1 npm run starknet:claim-evidence  # RPC + simulation
```

## claimStarkProof preconditions

1. Stark bridge proof validates (guardian quorum + ≥5 queries)
2. `stateSig` matches SKYNT provenance chain
3. Vault holds **bridge contract code** (not bare EOA)
4. Contract balance ≥ 137.190325 ETH
5. Calldata generated with `valueWei=0` (release FROM contract)
6. Operator funded for zkSync Era gas
7. `eth_call` simulation succeeds (live probe only)

## /chipset lab

Open `/chipset` → **Run StarkNet claim evidence** to load the canonical artifact trace in the lab panel.

## Related modules

- `src/lib/qai/starknetClaimEvidence.ts` — bundle builder
- `src/lib/qai/spendabilityPlaybook.ts` — 11 L1 spending paths
- `src/lib/qai/posEvidence.ts` — PoS cross-reference
- `src/lib/zkStarknetClaim.ts` — `claimStarkProof` encoding
