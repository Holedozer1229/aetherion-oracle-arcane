# 13 — ZK Claim Pipeline

Unified validation for **Groth16**, **Halo2**, **Halo3** (placeholder), **Circom**, and **STARK** evidence tied to the 137 ETH SKYNT booty bundle.

## Honesty rails

- **137 ETH is proof-ledger only** until real on-chain preconditions are met.
- Scripts default to **dry-run**. Live submit requires `ZK_CLAIM_LIVE=1`, a funded operator key, a deployed **SphinxBootyBridge** with booty balance, and a successful `claimStarkProof` simulation.
- **No fake successful claim submissions** or simulated transactions in default mode.
- `claimStarkProof` **msg.value MUST be 0** — booty releases from contract balance, not from the operator wallet.

## Schemes

| Scheme | Validator | On-chain gate today |
|--------|-----------|---------------------|
| STARK | `starknetClaimEvidence` + stark bridge artifact | `SphinxBootyBridge.claimStarkProof` |
| Groth16 | snarkjs/bn128 structural + public input binding | Evidence only |
| Halo2 | PLONKish proof hex + instances | Evidence only |
| Halo3 | Halo2-compatible placeholder (no separate prover in repo) | Evidence only |
| Circom | Groth16 export + wtns metadata | Evidence only |

## Public input binding

All schemes bind to the same SKYNT bundle:

- `stateSig` — stark bridge / SKYNT export
- `lockCommitment` — lock in stark-bridge claim
- `bootyWei` — `137190325000000000000`
- `traceRoot` — STARK trace root
- `nonce` — VAA nonce

Digest: `keccak256(utf8(stateSig|lockCommitment|bootyWei|traceRoot|nonce))` → `publicInputBinding`.

## Commands

```bash
npm run zk:validate          # dry-run — writes artifacts
npm run zk:submit            # dry-run preflight + simulation
ZK_CLAIM_LIVE=1 npm run zk:submit   # live broadcast (fail-closed)
```

## Artifacts

- `public/treasure/zk-claim-pipeline.json` — verdict: `VALIDATED_EVIDENCE` | `SUBMIT_READY` | `FAIL_CLOSED`
- `public/treasure/starknet-claim-evidence.json` — `EVIDENCE_ONLY` cross-ref

## Circuits

- `circuits/booty-lock/booty-lock.circom` — minimal stub (no proving keys bundled)
- `zk/examples/*.json` — structural example proofs for each scheme

## Cross-refs

- `public/treasure/stark-bridge-claim-1814332222_88b0.json`
- `public/treasure/skynt-provenance-chain.json`
- `public/treasure/tetra-pow.json` (PoS / Tetra-PoW evidence)
- `src/lib/zkStarknetClaim.ts` — `claimStarkProof` calldata
- `contracts/SphinxBootyBridge.sol` — L1 release gate

## Submit preconditions (all required for live)

1. `ZK_CLAIM_LIVE=1`
2. `TREASURE_BRIDGE_PRIVATE_KEY` or Solana `id.json` mapped to EVM
3. Operator has L1 gas
4. Bridge address is a **contract** (not vault EOA)
5. Bridge `contractBalance >= bootyWei`
6. `claimStarkProof` eth_call succeeds
7. Transaction **value = 0**

## Library entrypoints

- `src/lib/qai/zkClaimPipeline.ts`
- `src/lib/qai/starknetClaimEvidence.ts`

## /chipset lab

Run **ZK claim pipeline** on `/chipset` to load `zk-claim-pipeline.json` trace lines.
