# Real Monero blocks (no backdoor)

There is **no** back door, trick, or Scalar Waze / PoC / Merkaba method that makes `monerod` or a pool accept a non-RandomX hash.

Consensus is:

```
RandomX(blockhashing_blob with nonce, seed)  ≤  network (or pool) target
```

Triplebit, your own node, and every pool **recompute** that. A Fano-skew score, Φ_nab, or SHA-256 stand-in is rejected.

## What actually works

| Goal | How |
|------|-----|
| **Pool XMR** (realistic on a CPU) | XMRig `rx/0` → a pool. You get **share** payouts. The pool finds the block. |
| **Solo full blocks** | XMRig `--daemon` → Triplebit or your `monerod`. You only win a block if *your* hash meets **network** difficulty (~10¹⁰+). A cloud VM almost never will. |

```bash
# Dry-run (prints the xmrig command)
MONERO_WALLET=4YourPrimary... bash scripts/mine-real-xmr.sh --dry-run

# Solo via Triplebit TLS (real submit_block if you ever hit network diff)
MONERO_WALLET=4YourPrimary... bash scripts/mine-real-xmr.sh --daemon

# Pool shares (practical)
MONERO_WALLET=4YourPrimary... bash scripts/mine-real-xmr.sh --pool
```

Config template: `configs/xmrig-triplebit-daemon.json` (`"daemon": true`, `"tls": true`, `"algo": "rx/0"`).

Do **not** point XMRig at `poc_merge_proxy.py` if you want consensus XMR — that path scores PoC aux work. For real blocks, XMRig must speak RandomX to a daemon or pool.

## What will not work

- Submitting PoC telemetry as a Monero blob
- Lowering Triplebit’s difficulty from the client
- “Masking” RandomX with another hash
- Any hidden RPC that skips PoW

Those are either rejected or would be an attack on the network. This repo will not implement them.
