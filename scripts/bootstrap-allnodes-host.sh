#!/usr/bin/env bash
set -euo pipefail

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║  ALLNODES 24/7 AETHERION SOVEREIGN STACK BOOTSTRAP           ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

echo "► [1/5] Checking system dependencies..."
command -v node >/dev/null 2>&1 || {
  echo "Installing Node.js 20..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
}

command -v pm2 >/dev/null 2>&1 || {
  echo "Installing PM2 process manager..."
  sudo npm install -g pm2
}

echo "► [2/5] Installing Aetherion packages..."
npm install --legacy-peer-deps

echo "► [3/5] Starting Service 1: 24/7 Ethereum MEV Settlement Watcher..."
pm2 start scripts/watch-underwriter-settlement.mjs \
  --name "aetherion-mev-watcher" \
  --time \
  --cron-restart="0 * * * *" \
  -- --daemon

echo "► [4/5] Starting Service 2: Caduceus Verifiable Cognition Server..."
pm2 start server/caduceus-server.mjs \
  --name "aetherion-caduceus" \
  --time

echo "► [5/5] Starting Service 3: Tetra-PoW EXCAL Continuous Mining Engine..."
pm2 start scripts/tetra-mine.mjs \
  --name "aetherion-tetra-miner" \
  --time \
  --interpreter="npx" \
  --interpreter-args="tsx" \
  -- --continuous

pm2 save

echo ""
echo "════════════════════════════════════════════════════════════════"
echo "✓ ALL 3 AETHERION SERVICES ARE RUNNING UNDER PM2 ON ALLNODES"
echo "════════════════════════════════════════════════════════════════"
echo "View running processes:   pm2 status"
echo "Stream live logs:         pm2 logs"
echo "Monitor memory & CPU:     pm2 monit"
