# Monero node + PoC Stratum merge-mining proxy

This is the operator guide for pairing **monerod** with `scripts/poc_merge_proxy.py`.

**Honesty (read this first)**

- PoC (Fano-skew score ≥ 0.25) is a **local aux chain**. It does **not** produce spendable XMR.
- Monero still uses **RandomX (`rx/0`)**. Only hashes that meet **network difficulty** and that **monerod `submit_block` accepts** pay rewards.
- This environment typically **cannot** `sudo` into `/etc` or run systemd. Use the user-space installer below.
- Full node sync takes hours to days. The proxy can `--simulate` without a synced daemon.

## Public remote node (Triplebit)

Skip local sync by pointing the proxy at Triplebit’s **mainnet** public node. Prefer **TLS :443** or the **.onion**; port 18081 is unencrypted.

The hostname is `xmr.triplebit.org` (not `xmr.tiplebit.org`).

| Endpoint | Notes |
|----------|--------|
| `https://xmr.triplebit.org:443` | TLS — recommended |
| `http://xmr.triplebit.org:18081` | Clearnet, no TLS |
| `[2602:f81c:8::111]:18081` | IPv6 |
| `23.188.56.111:18081` | IPv4 |
| `un4yrhwq4d53caoiaadeiur5e5wgkgp74zw3p3twqh3nxh6ztz347dad.onion:18081` | Tor (needs a SOCKS proxy) |

```bash
# Probe (writes public/treasure/triplebit-monero-rpc.json)
python3 scripts/poc_monero_rpc.py --probe-triplebit
npm run poc:triplebit

# Stratum proxy against Triplebit TLS
python3 scripts/poc_merge_proxy.py --triplebit --wallet "$MONERO_WALLET" --listen-port 4444

# Wallet GUI / CLI: host xmr.triplebit.org, port 443, TLS on
vendor/monero/monero-wallet-cli --daemon-address xmr.triplebit.org:443 --daemon-ssl enabled
```

A public node **sees your RPC** (including the wallet address in `get_block_template`). Use TLS or Tor. This is **mainnet**; do not send a testnet wallet. PoC aux shares still do not pay XMR.

## Step 1 — Install monerod (user-space)

```bash
bash scripts/setup-monerod.sh           # download official CLI v0.18.5.1 into vendor/monero
bash scripts/setup-monerod.sh --start   # pruned testnet, RPC 127.0.0.1:28081
```

Mainnet (RPC 18081):

```bash
bash scripts/setup-monerod.sh --mainnet
# then: NETWORK=mainnet bash scripts/setup-monerod.sh --mainnet --start
```

Configs: `configs/monerod.testnet.conf`, `configs/monerod.mainnet.conf`.

If you *do* have root on a dedicated box, the classic layout (`/etc/monerod.conf`, systemd unit from `monero-project/monero`) still works. Point the proxy at that RPC.

Watch sync:

```bash
tail -f vendor/monero/logs/monero-testnet.log
curl -s http://127.0.0.1:28081/get_height
```

## Step 2 — Wallet

Rewards go to the address passed as `--wallet` (must match the network):

```bash
vendor/monero/monero-wallet-cli --testnet --daemon-address 127.0.0.1:28081
```

Testnet addresses often start with `9` or `A`. Do not mine mainnet to a testnet address.

Or set `MONERO_WALLET` in `.env.mining`.

## Step 3 — Start the Stratum proxy

```bash
# Simulated (no monerod) — CI / local PoC chain only
python3 scripts/poc_merge_proxy.py --simulate --json

# Live testnet
python3 scripts/poc_merge_proxy.py \
  --wallet "$MONERO_WALLET" \
  --monero-host 127.0.0.1 \
  --monero-port 28081 \
  --listen-port 4444
```

If monerod uses `rpc-login=user:pass`:

```bash
python3 scripts/poc_merge_proxy.py --wallet "$MONERO_WALLET" --rpc-login user:pass --monero-port 28081
```

The proxy:

1. Pulls `get_block_template` from `/json_rpc`
2. Serves **Stratum** on port 4444 for XMRig
3. Scores shares with PoC (aux) and compares miner RandomX `result` to template difficulty
4. Calls `submit_block` only when the hash appears to meet **network** difficulty

`requests` is optional (the proxy uses stdlib `urllib`).

## Step 4 — Point XMRig at the proxy

```bash
xmrig -o 127.0.0.1:4444 -u "$MONERO_WALLET" -p x -a rx/0 -k -t 1
```

## What is *not* implemented

- Tari-style merge-mining tag / dual-chain RandomX verify
- Local RandomX re-hash of every share (monerod is the block authority)
- Tor/I2P hidden services (use the official Monero docs if you need them)

## npm

```bash
npm run poc:proxy          # simulated Stratum round-trip
npm run poc:proxy:test
npm run poc:monerod:setup  # download CLI (no start)
npm run poc:triplebit      # probe Triplebit public RPC
```
