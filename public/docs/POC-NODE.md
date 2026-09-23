# Proof of Consciousness (PoC) node

Local full node for the Scalar Waze PoC chain: persistence, optional P2P, mining, and validation. Plus a Monero-daemon-shaped HTTP proxy for XMRig merge-mining experiments.

**Honesty:** this is not Monero consensus, not RandomX, and not spendable XMR. PoC scores a Fano-skew commutator on synthetic telemetry.

## Node

```bash
python3 scripts/poc_node.py --mine-blocks 3 --json
npm run poc:node
npm run poc:node:test
```

- Chain file: `public/treasure/poc_chain.json` (or `POC_CHAIN_PATH` / `--storage`)
- Miner address default matches the repo Monero-format wallet string (identifier only on this chain)
- Draft difficulty **0.50** is usually unreachable with this telemetry generator (max ~0.46). Runtime default is **0.32**.

## Merge-mining RPC

XMRig talks to a daemon with:

| Method | Transport |
|--------|-----------|
| `get_height` | `GET /get_height` |
| `get_block_template` | `POST /json_rpc` |
| `submit_block` | `POST /json_rpc` |

```bash
python3 scripts/poc_monero_rpc.py --simulate --json
python3 scripts/poc_monero_rpc.py --proxy --listen 18089
python3 scripts/poc_monero_rpc.py --proxy --listen 18089 --monerod http://127.0.0.1:18081
```

With `--monerod`, height/template/submit are forwarded. Without it, templates are simulated and `submit_block` mines a **PoC** block. Forwarding a simulated blob to real monerod returns `Block not accepted`.

Tari-style merge mining (append merge-mining tag, min of Monero vs aux difficulty, RandomX verify) is **not** implemented in the HTTP RPC proxy.

## Stratum merge-mining proxy

XMRig pool-style endpoint (`-o 127.0.0.1:4444`) is `scripts/poc_merge_proxy.py`. See `public/docs/POC-MERGE-MINING.md`.

```bash
python3 scripts/poc_merge_proxy.py --simulate --json
python3 scripts/poc_merge_proxy.py --wallet "$MONERO_WALLET" --monero-port 28081 --listen-port 4444
python3 scripts/poc_merge_proxy.py --triplebit --wallet "$MONERO_WALLET" --listen-port 4444
xmrig -o 127.0.0.1:4444 -u "$MONERO_WALLET" -p x -a rx/0 -k
```

PoC ≥ 0.25 is an aux-chain accept. **XMR is paid only if monerod accepts a RandomX block.**
