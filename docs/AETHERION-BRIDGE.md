# Aetherion Bridge

Aetherion-native L1 bridge — distinct from `SphinxBootyBridge` but compatible with the SKYNT STARK claim evidence and zk claim pipeline.

## Honesty

| Label | Meaning |
|-------|---------|
| **Designed** | Contract bytecode, CREATE2 prediction, calldata encoders, UI, docs |
| **Deployed** | Only after a wallet-signed (or keyed) mainnet tx with real gas |
| **Proof-ledger** | 137 ETH SKYNT bundle is evidence geometry — does **not** auto-fund bridge |

## Architecture

```mermaid
flowchart LR
  subgraph L1["Ethereum L1"]
    Lock["depositLock(commitment)"]
    Bridge["AetherionBridge"]
    Claim["claimStarkProof + tetraAttestation"]
    Vault["defaultVault / per-lock route"]
  end
  subgraph Evidence["Evidence layer"]
    Tetra["Tetra-PoW tip hash"]
    Stark["STARK traceRoot + stateSig"]
    SKYNT["137 ETH proof-ledger"]
  end
  subgraph L2["Optional L2"]
    Hook["emitL2Hook → zkSync Era indexer"]
  end
  Tetra --> Bridge
  Stark --> Claim
  SKYNT -.->|"intent only"| Bridge
  Lock --> Bridge
  Claim --> Vault
  Bridge --> Hook
```

### vs SphinxBootyBridge

| Feature | SphinxBootyBridge | AetherionBridge |
|---------|-------------------|-----------------|
| STARK gate | `claimStarkProof` (4 args) | `claimStarkProof` (5 args + tetraAttestation) |
| Lock model | Contract balance only | `depositLock` per commitment + vault route |
| Tetra binding | None | `tetraAttestationRoot` immutable |
| L2 hook | None | `emitL2Hook` + nonce |
| CREATE2 salt | Genesis SKYNT salt | `keccak256("aetherion-bridge-v1")` |

## Contract

- Source: `contracts/AetherionBridge.sol`
- Compile: `npx solc@0.8.20 --bin contracts/AetherionBridge.sol -o build/contracts`
- Public bytecode: `public/treasure/aetherion-bridge.bytecode.bin`

### Constructor

```solidity
constructor(
  bytes32 _stateSig,           // SKYNT stateSig from stark-bridge artifact
  bytes32 _tetraAttestationRoot, // keccak256("aetherion|tetra|caduceus|" || tetraTipHash)
  address _defaultVault,       // TREASURE_VAULT / l2Dest
  uint256 _maxReleaseWei       // payout cap (137 ETH reference)
)
```

## CREATE2 address prediction

```typescript
import { encodeAetherionConstructor, predictAetherionBridgeAddress } from "@/lib/aetherionBridge";

const initCode = encodeAetherionConstructor(bytecode, stateSig, tetraRoot, vault, maxWei);
const predicted = predictAetherionBridgeAddress(initCode);
// Salt: keccak256("aetherion-bridge-v1") via AETHERION_CREATE2_SALT
// Factory: 0x4e59b44847b379578588920cA78FbF26c0B4956C (Arachnid)
```

Run preflight to print predicted address:

```bash
npm run bridge:aetherion:deploy -- --dry-run
```

## Deploy flow

### Wallet UI

1. Open `/bridge/aetherion`
2. Connect MetaMask / Rainbow on Ethereum mainnet
3. Preflight (bytecode, gas, tetra attestation, CREATE2 prediction)
4. Sign deploy tx (real gas)
5. Download `aetherion-bridge-deploy.json`

### CLI

```bash
# Preflight only (no key required)
npm run bridge:aetherion:deploy -- --dry-run

# Keyed deploy (TREASURE_BRIDGE_PRIVATE_KEY or Solana id.json)
npm run bridge:aetherion:deploy

# CREATE2 factory deploy (predictable address)
AETHERION_CREATE2=1 npm run bridge:aetherion:deploy

# Optional lock deposit after deploy
DEPOSIT_WEI=1000000000000000 npm run bridge:aetherion:deploy
```

## Claim flow

1. Deploy + fund bridge with real L1 ETH (`depositLock` or plain transfer)
2. Build claim calldata via `encodeAetherionClaimCalldata` (includes `tetraAttestation`)
3. Simulate `claimStarkProof` — **msg.value MUST be 0**
4. Broadcast when preflight passes

Integration module: `src/lib/qai/aetherionClaimIntegration.ts`

Cross-refs (when present on branch):

- `/treasure/starknet-claim-evidence.json`
- `/treasure/zk-claim-pipeline.json`

Set `AETHERION_BRIDGE=1` when submitting via zk claim scripts to use 5-arg calldata.

## Files

| Path | Role |
|------|------|
| `contracts/AetherionBridge.sol` | On-chain bridge |
| `src/lib/aetherionBridge.ts` | Deploy, CREATE2, calldata |
| `src/lib/qai/aetherionClaimIntegration.ts` | Claim pipeline hooks |
| `scripts/deploy-aetherion-bridge.mjs` | CLI deploy |
| `src/pages/AetherionBridge.tsx` | Wallet UI |
| `src/components/bridge/AetherionBridgeDeployPanel.tsx` | Deploy wizard |
| `public/treasure/aetherion-bridge-deploy.json` | Deploy status artifact |

## Tests

```bash
npm test -- src/lib/aetherionBridge.test.ts src/lib/aetherionClaimIntegration.test.ts
```

## Related

- SphinxBootyBridge: `contracts/SphinxBootyBridge.sol`, `npm run inject:booty`
- Bridge auto-deploy (Sphinx): branch `cursor/bridge-auto-deploy-7402`, `/bridge/booty`
- Tetra-PoW: `/exs`, `public/treasure/tetra-pow.json`
