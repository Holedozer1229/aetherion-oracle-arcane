#!/usr/bin/env bash
# Real Monero mining: XMRig RandomX (rx/0) only.
# There is no PoC / Merkaba / Φ shortcut that monerod or a pool will accept.
#
# Usage:
#   MONERO_WALLET=4... bash scripts/mine-real-xmr.sh           # solo via Triplebit daemon
#   MONERO_WALLET=4... bash scripts/mine-real-xmr.sh --pool    # pool shares (practical)
#   bash scripts/mine-real-xmr.sh --dry-run
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MODE=daemon
DRY=0
THREADS="${XMRIG_THREADS:-1}"

for arg in "$@"; do
  case "$arg" in
    --pool) MODE=pool ;;
    --daemon) MODE=daemon ;;
    --dry-run) DRY=1 ;;
    *) echo "Unknown arg: $arg" >&2; exit 2 ;;
  esac
done

WALLET="${MONERO_WALLET:-}"
if [[ -z "$WALLET" || "$WALLET" == "4YourMoneroPrimaryAddressHere" ]]; then
  echo "Set MONERO_WALLET to your mainnet primary address." >&2
  exit 1
fi

XMRIG="$(command -v xmrig || true)"
if [[ -z "$XMRIG" && -x "$ROOT/vendor/xmrig-6.26.0/xmrig" ]]; then
  XMRIG="$ROOT/vendor/xmrig-6.26.0/xmrig"
fi
if [[ -z "$XMRIG" ]]; then
  echo "xmrig not found on PATH." >&2
  exit 1
fi

if [[ "$MODE" == "daemon" ]]; then
  # Solo: XMRig talks RandomX to Triplebit get_block_template / submit_block.
  # A full block at current network difficulty is extremely unlikely on a laptop/VM.
  ARGS=(
    -o xmr.triplebit.org:443
    -u "$WALLET"
    -p x
    -a rx/0
    --daemon
    --tls
    -t "$THREADS"
    --donate-level 1
  )
  echo "Mode: SOLO daemon (Triplebit TLS). Real blocks only if RandomX meets network difficulty."
else
  ARGS=(
    -o gulf.moneroocean.stream:443
    -u "$WALLET"
    -p x
    -a rx/0
    -k
    --tls
    -t "$THREADS"
    --donate-level 1
  )
  echo "Mode: POOL (MoneroOcean). You earn share rewards; the pool finds blocks."
fi

echo "Honesty: PoC / Scalar Waze / Merkaba cannot mint a valid Monero block."
if [[ "$DRY" -eq 1 ]]; then
  printf '%q ' "$XMRIG" "${ARGS[@]}"
  echo
  exit 0
fi

exec "$XMRIG" "${ARGS[@]}"
