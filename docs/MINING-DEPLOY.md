# Merkaba Monero Mining — Scale & Deploy

Production site [excaliburcrypto.com](https://www.excaliburcrypto.com) runs on **Vercel** (SPA only). **xmrig cannot run on Vercel** — deploy the mining stack on a self-hosted cloud VM or bare metal.

## Quick start (this VM)

```bash
cp .env.mining.example .env.mining
# Edit .env.mining — set MONERO_WALLET (never commit)

export MONERO_WALLET=4YourAddress…
node scripts/deploy-mining-stack.mjs --tmux
node scripts/deploy-mining-stack.mjs --status
```

Attach to the miner: `tmux attach -t merkaba-monero-mine`

## Scaling architecture

| Layer | What it does |
|-------|----------------|
| **Thread scaling** | `XMRIG_THREADS` + Grover-weighted CPU affinity per core |
| **Pool failover** | xmrig multi-pool config: MoneroOcean → SupportXMR → 2miners |
| **Auto-restart** | Daemon restarts xmrig on crash; rotates pool on prolonged disconnect |
| **Horizontal scale** | `MINING_WORKER_COUNT` + docker-compose `--scale miner=N` |
| **Health checks** | Docker/systemd healthcheck reads `merkaba-monero-daemon.json` |

### Honest profitability

Real XMR = **RandomX hashrate × uptime × network share × (1 - pool fee)**.

On a 4-core VM (~1.3–1.7 kH/s), expect roughly **0.0001 XMR/day** (~$0.02 at $160/XMR). Scaling threads on one VM helps until CPU-bound; **real scale = more hardware**.

Dashboard artifact: `public/treasure/mining-profitability.json`

## Docker deploy

```bash
cp .env.mining.example .env.mining
# Set MONERO_WALLET in .env.mining

docker compose -f docker-compose.mining.yml up -d --build
docker compose -f docker-compose.mining.yml logs -f miner
```

Scale workers:

```bash
MINING_WORKER_COUNT=2 docker compose -f docker-compose.mining.yml up -d --scale miner=2
```

## Systemd (production VM)

```bash
sudo cp deploy/systemd/merkaba-monero-miner.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now merkaba-monero-miner
```

## GitHub Actions

Workflow: `.github/workflows/deploy-mining.yml`

- **test** — runs mining profitability + scale unit tests
- **deploy** — SSH to mining VM (requires `MINING_VM_HOST`, `MINING_VM_SSH_KEY`, `MONERO_WALLET` secrets)

Manual trigger: Actions → Deploy mining stack → Run workflow.

## Environment variables

See `.env.mining.example` for the full list. Key vars:

| Variable | Purpose |
|----------|---------|
| `MONERO_WALLET` | Required — Monero payout address |
| `XMRIG_THREADS` | CPU thread budget (default: all cores) |
| `MINING_POOL_FAILOVER_COUNT` | Backup pools in xmrig config (default: 3) |
| `MINING_DAILY_ELECTRICITY_USD` | Break-even calculator input |
| `XMR_USD_PRICE` | Break-even calculator input |

## Treasure artifacts (runtime)

| File | Description |
|------|-------------|
| `public/treasure/merkaba-monero-daemon.json` | Daemon status, hashrate, shares |
| `public/treasure/mining-profitability.json` | Pool ranks, daily/weekly XMR estimates |
| `public/treasure/merkaba-xmrig-config.json` | Generated xmrig config (gitignored) |

## npm scripts

```bash
npm run mine:merkaba-monero:daemon   # 24/7 daemon
npm run deploy:mining-stack          # one-command deploy
```
