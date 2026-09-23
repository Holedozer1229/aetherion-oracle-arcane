#!/usr/bin/env bash
# User-space Monero daemon install for the PoC merge-mining proxy.
# Does NOT require sudo/systemd. Does NOT wait for full chain sync.
#
# Usage:
#   bash scripts/setup-monerod.sh              # download CLI tools into vendor/monero
#   bash scripts/setup-monerod.sh --start      # start pruned testnet RPC on 28081
#   bash scripts/setup-monerod.sh --mainnet    # write mainnet config (port 18081)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MONERO_DIR="${MONERO_DIR:-$ROOT/vendor/monero}"
NETWORK="${NETWORK:-testnet}"
START=0
VERSION="v0.18.5.1"
TARBALL="monero-linux-x64-${VERSION}.tar.bz2"
URL="https://downloads.getmonero.org/cli/${TARBALL}"
SHA256_X64="22a7dda7b0cb699fdd6b7674c3b4a4465b337cc98a54983523b759e1e7cc9958"

for arg in "$@"; do
  case "$arg" in
    --start) START=1 ;;
    --mainnet) NETWORK=mainnet ;;
    --testnet) NETWORK=testnet ;;
    *) echo "Unknown arg: $arg" >&2; exit 2 ;;
  esac
done

mkdir -p "$MONERO_DIR" "$ROOT/configs" "$MONERO_DIR/data" "$MONERO_DIR/logs"

if [[ ! -x "$MONERO_DIR/monerod" ]]; then
  echo "Downloading $TARBALL ..."
  tmp="$MONERO_DIR/$TARBALL"
  curl -fsSL "$URL" -o "$tmp"
  got="$(sha256sum "$tmp" | awk '{print $1}')"
  if [[ "$got" != "$SHA256_X64" ]]; then
    echo "SHA256 mismatch: got $got expected $SHA256_X64" >&2
    exit 1
  fi
  tar -xjf "$tmp" -C "$MONERO_DIR" --strip-components=1
  rm -f "$tmp"
fi

if [[ "$NETWORK" == "mainnet" ]]; then
  RPC_PORT=18081
  CONF="$ROOT/configs/monerod.mainnet.conf"
  EXTRA_NET=""
else
  RPC_PORT=28081
  CONF="$ROOT/configs/monerod.testnet.conf"
  EXTRA_NET="testnet=1"
fi

cat > "$CONF" <<EOF
# User-space monerod config for PoC merge-mining proxy.
# Honesty: this node must fully sync before templates are useful.
# Paths are relative to the repo root; start this script from anywhere (it cds).
data-dir=vendor/monero/data/$NETWORK
log-file=vendor/monero/logs/monero-$NETWORK.log
log-level=0
db-sync-mode=fast
prune-blockchain=1
rpc-bind-ip=127.0.0.1
rpc-bind-port=$RPC_PORT
confirm-external-bind=0
no-igd=1
$EXTRA_NET
max-log-file-size=10485760
max-log-files=5
EOF

echo "Wrote $CONF"
echo "monerod: $MONERO_DIR/monerod"
echo "RPC: 127.0.0.1:$RPC_PORT ($NETWORK)"

if [[ "$START" -eq 1 ]]; then
  mkdir -p "$MONERO_DIR/data/$NETWORK" "$MONERO_DIR/logs"
  echo "Starting monerod ($NETWORK, pruned). Sync can take hours."
  cd "$ROOT"
  exec "$MONERO_DIR/monerod" --config-file="$CONF" --non-interactive
fi
