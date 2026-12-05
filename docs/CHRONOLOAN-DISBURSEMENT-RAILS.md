# Chronoloan Disbursement Rails

Real executable infrastructure for the 500 BTC Chronoloan attestation → L1 registry → gated claim path. **Honest by design:** no fake disbursement, no minted BTC, no `LOAN_DISBURSED` without on-chain proof.

## Architecture

```
chronoloan-btc500-evidence.json (EVIDENCE_VERIFIED)
        │
        ├─► BTC rail: OP_RETURN micro-anchor (CL500 + root prefix)
        │
        ├─► EIP-712 ChronoloanAttestation sign
        │
        ├─► L1: ChronoloanDisbursementRegistry.registerAttestation(root, merkleRoot)
        │
        ├─► AetherionBridge: claimStarkProof (transmutation137 / 137 ETH path, valueWei=0)
        │
        └─► claimLoan(root, merkleRoot) — releases ONLY from registry contract balance
```

## Contract

`contracts/ChronoloanDisbursementRegistry.sol`

| Function | Purpose |
|----------|---------|
| `registerAttestation(bytes32, bytes32)` | On-chain attestation root anchor |
| `claimLoan(bytes32, bytes32)` | Gated ETH release from contract balance |
| `deposit()` | Fund registry (required before claim succeeds) |

Compile:

```bash
npx solc@0.8.20 --bin --abi contracts/ChronoloanDisbursementRegistry.sol -o build/contracts
```

## Scripts

| Command | Mode |
|---------|------|
| `npm run chronoloan:disburse` | Dry-run — builds artifact, no broadcast |
| `CHRONOLOAN_DISBURSE_LIVE=1 npm run chronoloan:disburse` | Live — EIP-712 sign + broadcast if operator funded |

### Environment

- `TREASURE_BRIDGE_PRIVATE_KEY` or Solana `id.json` (first 32 bytes → EVM key)
- `ETHEREUM_RPC` (default: `https://ethereum.publicnode.com`)
- `CHRONOLOAN_DISBURSE_LIVE=1` for live broadcast

### Outputs

- `public/treasure/chronoloan-disbursement-rails.json` — rail readiness, broadcast status, signed tx if unfunded
- UI: removed 2026-12-05 — the `/caduceus/speculative/chronoloan-btc500` page was deleted per Lux (fake loan page); no live status panel remains.

## Claim preconditions

`claimLoan` succeeds only when **all** of:

1. Evidence bundle is `EVIDENCE_VERIFIED`
2. Attestation root registered on-chain (`registerAttestation` tx confirmed)
3. Registry contract holds ETH (`deposit()` or bridge funding)
4. Merkle root matches evidence bundle

**500 BTC** remains blocked until a real lender UTXO exists — Chronoloan void has no BTC.

## Broadcast behavior (fail-closed)

| Condition | Result |
|-----------|--------|
| Operator has L1 ETH + key | `registerAttestation` broadcast → real tx hash in artifact |
| Operator unfunded | Mempool-ready `signedTx` saved in artifact for manual broadcast |
| No key | `FAIL_CLOSED` — calldata + EIP-712 payload only |
| Evidence not verified | Script exits 1 |

## Integration

- **transmutation137:** `137.190325 ETH` proof-ledger bound in EIP-712 `transmutation137Eth` field
- **AetherionBridge:** `claimStarkProof` calldata from `stark-bridge-claim` / `zkstarknet-mainnet-claim` artifacts
- **aetherionClaimIntegration:** UI calls `claimChronoloanLoan()` helper before sending wallet tx

## Honesty rails

- `honesty.notDisbursed: true` always until real BTC tx hash (separate module)
- Confetti in UI fires **only** after wallet-confirmed attestation broadcast tx hash
- Never reports `LOAN_DISBURSED` from this pipeline

## Related

- `npm run chronoloan:btc500` — evidence bundle
- `npm run claim:zkstarknet` — bridge claim path
- `npm run inject:booty` — deploy SphinxBootyBridge
- `docs/` — mainnet operator status at `public/treasure/mainnet-operator-status.json`
