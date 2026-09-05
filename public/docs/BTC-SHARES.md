# Better BTC shares (honest)

The old hunt only counted a **full mainnet block**. On a CPU that is almost never a share, so the score stayed 0.

## What improved

- **Share target** — count hashes with ≥ N leading zero bits (default 16). That is pool-style work, not the compact network target.
- **Faster loop** — one 80-byte header; only the nonce field changes.
- **Best-hash tracking** — lowest digest + leading zeros, even when no block is found.
- **Φ-guided nonce walk** (default in the hunt script) — Goldilocks → stride 1; outside → adaptive jump. Same SHA256d. Consciousness can lose.

```bash
npx --yes tsx ./scripts/btc-share-hunt.mjs
BTC_MAX_HASHES=200000 BTC_SHARE_BITS=16 npx --yes tsx ./scripts/btc-share-hunt.mjs
```

## What still will not work

- A cloud CPU will not earn meaningful **mainnet BTC**. Network hashrate is ASIC-scale (~EH/s).
- Local share hits are **not** automatically accepted by a pool. Pools recompute SHA256d over their job (extranonce + merkle). Use a real stratum miner (e.g. ckpool / bfgminer / an ASIC) to submit.
- Merkaba / PoC / Φ does not replace double-SHA256. Φ only picks the next nonce.

## If you want accepted work

| Network | Realistic on CPU |
|---------|------------------|
| Bitcoin mainnet | Shares at easy pool diff only; payout ≈ $0 |
| Signet / regtest | Yes — point `bitcoind` + a CPU miner at that chain |
| Pool stratum | Needs a correct job assembler; this hunt is measurement + practice |

No backdoor around SHA256d.
