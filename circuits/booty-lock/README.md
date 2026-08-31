# booty-lock Circom stub

Minimal example circuit for the 137 ETH SKYNT claim bundle. This repo does **not** ship proving or verifying keys.

## Public inputs

| Index | Name | Source |
|-------|------|--------|
| 0 | `stateSig` | `stark-bridge-claim` / SKYNT export |
| 1 | `lockCommitment` | stark bridge lock |
| 2 | `bootyWei` | `137190325000000000000` |
| 3 | `bindingDigest` | `skyntPublicInputBinding()` in `zkClaimPipeline.ts` |

## Compile (optional, off-repo keys)

```bash
circom circuits/booty-lock/booty-lock.circom --r1cs --wasm -o build/circuits/booty-lock
snarkjs groth16 setup build/circuits/booty-lock/booty-lock.r1cs pot12_final.ptau build/circuits/booty-lock/booty-lock_0000.zkey
```

Validation in this repo uses structural checks against `zk/examples/*.json` — no PTau or zkey bundled.
