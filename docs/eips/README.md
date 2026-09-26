# Aetherion 137 ETH — EIP Suite

Project-local Ethereum Improvement Proposals for the **137.190325 ETH proof-ledger** (`CANONICAL_BOOTY_ETH`). These specs formalize off-chain attestations, chronoloan draws, bridge evidence, and zkSNARK anchoring.

**Important:** This suite is **not** submitted to [ethereum/EIPs](https://github.com/ethereum/EIPs). Numbers `8137`–`8142` are reserved in-repo and echo the fine-structure coupling constant **137**. They extend the existing [EIP-7949](../treasure/genesis-mainnet_9334.json) genesis format.

## Classification

| EIP | Title | Layer |
|-----|-------|-------|
| [EIP-8137](./eip-8137.md) | Proof-Ledger ETH Classification | Identity |
| [EIP-8138](./eip-8138.md) | Bridge-137 Attestation | Bridge intent |
| [EIP-8139](./eip-8139.md) | Chronoloan Draw Receipt | Daily credit |
| [EIP-8140](./eip-8140.md) | Bridge-Ledger Merkle Evidence | Batch proof |
| [EIP-8141](./eip-8141.md) | Chronoloan Strainer Anchor | L1 zk anchor |
| [EIP-8142](./eip-8142.md) | Spendability Honesty Gate | Safety |

## Related standards

| Standard | Role |
|----------|------|
| [EIP-191](https://eips.ethereum.org/EIPS/eip-191) | Wallet attestation (`npm run eip191:sign`) |
| [EIP-7949](./eip-7949.md) | Genesis + CREATE2 provenance |
| [EIP-2](https://eips.ethereum.org/EIPS/eip-2) | Low-`s` signatures (conformance console) |

## Canonical constants

```
CANONICAL_BOOTY_ETH   = 137.190325
UNIFIED_STATE_SIG     = 0x3edc98233f564b97755d305eb899ae481908ed50dec43e71d5399988d5fc79e9
TREASURE_VAULT        = 0xc5a47c9adab637d1caa791cce193079d22c8cb20
SKYNT_SOURCE_WALLET   = 0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A
EXCAL_CREATE2         = 0x1E4529cF826a79fd3b0E033Ff00dCDB3091c77B2
DRAW_UNIT             = proof_ledger_eth_not_l1
LTV_DIVISOR           = 137
```

## Generate suite manifest

```bash
npm run eip:137-suite -- --apply
```

Writes `public/treasure/eip-137-suite.json` with content hashes and implementation conformance checks.

## Honesty invariant

Every artifact in this suite **MUST** include:

```json
{
  "honesty": {
    "proofLedgerNotL1Wei": true,
    "doesNotMint137Eth": true
  }
}
```

No EIP in this suite may imply L1 wei minting without an external funded release path.
