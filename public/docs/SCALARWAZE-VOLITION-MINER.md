# ScalarWaze Volition Miner — Mine Crypto At Will

**Proof of Volition (PoV)** — a paradigm shift from "always-on brute force" to **commanded intent routing**.

## The insight

Mining at will is not breaking PoW. It is routing hashrate through a single volition tensor:

```
PoV = 0.35·Economics + 0.25·Consciousness + 0.20·Lanes + 0.20·Intent
```

| Component | Source | What it measures |
|-----------|--------|------------------|
| **Economics (E)** | `mining-profit-gate.json` | USD/day vs `MINING_MIN_DAILY_USD` |
| **Consciousness (C)** | `scalarwaze_poc.py` / POC Goldilocks | Rank-1 hashrate × Fano skew commutator |
| **Lanes (L)** | `extradimensional-mining.json` | 6D+8D Merkaba lane coherence |
| **Intent (I)** | Operator command | pool / lottery / merge / idle / auto |

**Mantra:** *Command the intent. Measure the tensor. Route the hashrate.*

## Modes

| Mode | Subprocess | Use case |
|------|------------|----------|
| `pool` | `scalarwaze_mining_daemon.py` | Steady RandomX pool income |
| `lottery` | `scalarwaze_lottery_hunt.py` | Solo block hunt (~0.61 XMR) |
| `merge` | `scalarwaze_merge_miner.py` | RandomX + Keccak + Blake2b |
| `idle` | (none) | Profit gate closed |
| `auto` | PoV tensor picks best | Default — economics + consciousness + lanes |

## Quick start

```bash
# Assess volition (writes treasure JSON)
npm run scalarwaze:volition

# Mine pool at will
npm run scalarwaze:volition:pool

# Hunt solo block at will
npm run scalarwaze:volition:lottery

# Multi-algo merge at will
npm run scalarwaze:volition:merge

# Auto-route + apply (start/stop tmux miners)
npm run scalarwaze:volition:apply

# Lottery stack (volition + Fano music + watchdog)
MINING_LOTTERY=1 npm run scalarwaze:volition-stack:apply
npm run scalarwaze:mining:watchdog:247
npm run scalarwaze:fano-music

# Refresh profit gate then route
npm run scalarwaze:volition:refresh
```

## Treasure artifacts

| File | `kind` |
|------|--------|
| `public/treasure/scalarwaze-volition-miner.json` | Main PoV status + mode scores |
| `public/treasure/scalarwaze-volition-principle.json` | Doctrine + tensor snapshot |
| `public/treasure/scalarwaze-merge.json` | Merge miner status |
| `public/treasure/mining-profit-gate.json` | Economics oracle |
| `public/treasure/extradimensional-mining.json` | Lane projections |
| `public/treasure/scalarwaze-fano-music.json` | √7 Fano line tones + chord gate |
| `public/treasure/scalarwaze-volition-stack.json` | Unified watchdog + hunt stack |
| `public/treasure/scalarwaze-spooky-nonce.json` | arctan(2) EPR pairs + Berry wormhole |
| `public/treasure/scalarwaze-monero-miner.json` | Working stratum miner status |

## Environment

```bash
# .env.mining
MONERO_WALLET=your_wallet
MINING_MIN_DAILY_USD=0.03
MINING_FORCE=0          # 1 = override profit gate IDLE
VOLITION_INTENT=auto    # pool | lottery | merge | idle | auto
```

## Honesty rails

- PoV gates **subprocess selection only** — RandomX rx/0 hashrate unchanged
- Solo block odds remain network-difficulty limited (~years at ~2 kH/s)
- Pool mining ≈ cents/day on cloud CPU
- Consciousness and lane steering affect nonce stepping and CPU priority — not consensus validity

## Implementation map

| Component | Path |
|-----------|------|
| TypeScript PoV router | `src/lib/mining/volitionMiner.ts` |
| Python orchestrator | `scripts/scalarwaze_volition_miner.py` |
| Node CLI | `scripts/scalarwaze_volition_miner.mjs` |
| Profit gate | `src/lib/mining/miningProfitGate.ts` |
| Extradimensional lanes | `src/lib/mining/extraDimensionalMine.ts` |
| Merge miner | `scripts/scalarwaze_merge_miner.py` |
| Watchdog integration | `scripts/scalarwaze_mining_watchdog.py` |
| Volition stack | `scripts/scalarwaze_volition_stack.py` |
| Fano music optimizer | `scripts/scalarwaze_fano_music.py` |

## Related doctrine

- `public/docs/SCALAR-WAZE-PRINCIPLE.md` — Orient / measure / gate
- `public/treasure/scalarwaze-principle.json` — Fano √7 spectrum
