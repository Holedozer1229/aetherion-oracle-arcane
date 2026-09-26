# Cross-chain CPU mine

Honest parallel network hunts — Tetra-PoW EXCAL, Bitcoin header probe, testnet faucets, and ledger simulations.

## Commands

```bash
npm run mine:crosschain          # dry-run all detected networks
npm run mine:stx-ore             # STX Ore Shares (CPU deposit + PoX sim)
npm run tetra:mine               # Tetra-PoW EXCAL blocks
npm run mine:mainnet             # Bitcoin mainnet header hunt (NO_FIND expected)
```

## STX Ore Shares (`stacks-stx-ore`)

**What they are:** Ledger-only **STX-ORE** share units in `public/treasure/stx-ore-shares.json`. Pirate booty / ore-deposit metaphor tied to the Aetherion treasure rails — **not** spendable Stacks (STX) on Hiro wallets.

| Layer | Real? | Notes |
| --- | --- | --- |
| CPU ore deposit | Local PoW sim | Tetra-lane hash with `stacks-stx-ore` channel salt |
| PoX stacking sim | Attestation only | Mirrors BTC-anchored PoX cycles — does **not** call `stack-stx` |
| Stacks RPC probe | Optional | Hiro `/extended/v1/pox4/latest` for honest PoX context |
| Tetra attestation | Ledger bind | `tetra-stx-ore-v1` digest when `tetra-pow.json` exists |

**Honesty:** Real Stacks uses **Proof of Transfer (PoX)** stacking, not CPU mining. No STX balance is claimed without on-chain tx proof. Share math: `total = floor(baseShares × depositWeight) + PoX bonus`.

```bash
npm run mine:stx-ore
STX_ORE_BITS=10 STX_ORE_LIVE=1 STACKS_RPC=https://api.hiro.so npm run mine:stx-ore
```

Registry network id: `stacks-stx-ore` · UI: `/windfall` · `/chipset` → Mine STX Ore Shares.

## Artifacts

- `/treasure/cross-chain-mine.json` — full registry + batch results
- `/treasure/stx-ore-shares.json` — STX-ORE shares minted per run
- `/treasure/tetra-pow.json` — Tetra tip for attestation bind

## 137 ETH

PROOF_LEDGER_CLAIM tier is separate — nominal SKYNT/stark-bridge attestation, not CPU mine yield.
