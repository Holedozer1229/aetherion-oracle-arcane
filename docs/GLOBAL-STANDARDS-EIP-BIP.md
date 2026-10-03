# Global Standards — EIPs, BIPs, EIN

Catalog of advantageous Ethereum Improvement Proposals (EIPs), Bitcoin Improvement Proposals (BIPs), and legal Employer Identification Number (EIN) attestation hooks wired globally across the Aetherion stack.

## Registry

Source of truth: `src/lib/globalStandardsRegistry.ts`

Audit artifact: `public/treasure/global-standards-audit.json`

```bash
npm run standards:audit
STANDARDS_AUDIT_LIVE=1 npm run standards:audit   # probe operator + bridge code
```

## EIPs (active where noted)

| EIP | Title | Surfaces | Module |
|-----|-------|----------|--------|
| EIP-155 | Replay protection (chainId) | bridge, deploy, claim | `aetherionBridge.ts` |
| EIP-712 | Typed structured data | claim, bridge metadata | `globalStandardsRegistry.ts` |
| EIP-191 | Signed data standard | deploy, genesis-loan | `bip322GenesisAttest.ts` |
| EIP-1271 | Contract signature validation | claim (reserved) | — |
| EIP-1967 | Proxy storage slots | deploy (reserved) | — |
| EIP-7949 | EXCAL genesis attestation | bridge, deploy, claim, chipset | `eip7949Excal.ts` |
| EIP-1014 | CREATE2 deterministic deploy | bridge, deploy | `aetherionBridge.ts` |
| EIP-4844 | Blob transactions | speculative (reserved) | — |
| EIP-7702 | EOA code delegation | deploy (reserved) | — |
| EIP-2 | Low-s signatures | genesis-loan, chipset | `eipConformance.ts` |

## BIPs

| BIP | Title | Surfaces | Module |
|-----|-------|----------|--------|
| BIP-32 | HD wallets | deploy, chipset | `@scure/bip32` |
| BIP-39 | Mnemonic code | chipset, genesis-loan | `@scure/bip39` |
| BIP-44 | Multi-account hierarchy | deploy | `globalStandardsRegistry.ts` |
| BIP-340 | Schnorr signatures | chipset, speculative | `caduceusChain.ts` |
| BIP-322 | Generic signed message | genesis-loan, bridge, claim | `bip322GenesisAttest.ts` |
| BIP-141 | SegWit | chipset | `bip173Bech32Costume.ts` |

## EIN — Legal entity attestation

Per G1 entity-formation-runbook:

- **Entity:** Aetherion QAI, Inc. (Delaware C-corp)
- **Founder:** Travis D Jones
- **EIN:** pending until IRS CP 575 is filed (`g1-ein-bank`)

The bridge deploy artifact includes optional `globalStandards.ein` metadata. Set `AETHERION_EIN=XX-XXXXXXX` in `.env` after assignment to mark EIN as assigned.

## Integration points

1. **Bridge deploy** — `scripts/deploy-aetherion-bridge.mjs` loads `.env` via `loadProjectEnv`, embeds standards metadata in `aetherion-bridge-deploy.json`.
2. **Claim pipeline** — `src/lib/qai/aetherionClaimIntegration.ts` attaches standards digest to claim artifacts.
3. **Speculative preflight** — `src/lib/speculativeFireWindow.ts` runs `speculativeStandardsPreflight()` before Schumann fire window.
4. **UI** — `/bridge/aetherion` and `/chipset` show `GlobalStandardsPanel`.

## Honesty rails

- 137 ETH SKYNT proof-ledger does **not** fund deploy or bridge balance.
- No fake mainnet transaction hashes — deploy fail-closed when key absent or operator unfunded.
- BIP-322 genesis attestation is proof-of-funds ritual only — does not sweep Bitcoin genesis UTXO.
- EIN field is legal metadata, not on-chain verification.

## CREATE2 predicted address

AetherionBridge via EIP-1014 + Arachnid factory:

```
0x5C491065CC59f9103C08208f820Fc29766c35C59
```

Deploy:

```bash
# Dry-run (default when no key)
npm run bridge:aetherion:deploy -- --dry-run

# Live CREATE2
AETHERION_CREATE2=1 npm run bridge:aetherion:deploy
```

Requires `TREASURE_BRIDGE_PRIVATE_KEY` in `.env` (loaded by `loadProjectEnv`).
