#!/usr/bin/env bash
# Sync fair_lattice artifacts into public/solana/ so the React server (Vite/Vercel) hosts them.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PUBLIC_SOL="$ROOT/public/solana"
DEPLOYMENTS_SRC="$ROOT/src/lib/solana/deployments"
IDL_SRC="$ROOT/src/lib/solana/fair_lattice.json"
PROGRAM_SO="$ROOT/solana/fair_lattice/target/deploy/fair_lattice.so"

mkdir -p "$PUBLIC_SOL/deployments"

if [[ -f "$IDL_SRC" ]]; then
  cp "$IDL_SRC" "$PUBLIC_SOL/fair_lattice.json"
  echo "==> IDL → public/solana/fair_lattice.json"
else
  echo "⚠ Missing $IDL_SRC — run npm run solana:build first"
fi

if [[ -d "$DEPLOYMENTS_SRC" ]]; then
  cp "$DEPLOYMENTS_SRC"/*.json "$PUBLIC_SOL/deployments/" 2>/dev/null || true
  echo "==> deployments → public/solana/deployments/"
fi

if [[ -f "$PROGRAM_SO" ]]; then
  cp "$PROGRAM_SO" "$PUBLIC_SOL/fair_lattice.so"
  SO_HASH=$(sha256sum "$PROGRAM_SO" | awk '{print $1}')
  echo "==> program binary → public/solana/fair_lattice.so ($SO_HASH)"
else
  SO_HASH=""
fi

DEVNET_ID="6wphfpc8atB7y3pPzoPrdgFX869PYSwHTMXPotQPZqkU"
LATTICE=""
MINT=""
RPC="https://api.devnet.solana.com"
CLUSTER="devnet"

if [[ -f "$DEPLOYMENTS_SRC/devnet.json" ]]; then
  CLUSTER=$(jq -r '.cluster // "devnet"' "$DEPLOYMENTS_SRC/devnet.json" 2>/dev/null || echo devnet)
  DEVNET_ID=$(jq -r '.programId // empty' "$DEPLOYMENTS_SRC/devnet.json" 2>/dev/null || echo "$DEVNET_ID")
  LATTICE=$(jq -r '.lattice // empty' "$DEPLOYMENTS_SRC/devnet.json" 2>/dev/null || true)
  MINT=$(jq -r '.mint // empty' "$DEPLOYMENTS_SRC/devnet.json" 2>/dev/null || true)
  RPC=$(jq -r '.rpc // empty' "$DEPLOYMENTS_SRC/devnet.json" 2>/dev/null || echo "$RPC")
elif [[ -f "$DEPLOYMENTS_SRC/localnet.json" ]]; then
  CLUSTER=$(jq -r '.cluster // "localnet"' "$DEPLOYMENTS_SRC/localnet.json")
  DEVNET_ID=$(jq -r '.programId // empty' "$DEPLOYMENTS_SRC/localnet.json")
  LATTICE=$(jq -r '.lattice // empty' "$DEPLOYMENTS_SRC/localnet.json" 2>/dev/null || true)
  MINT=$(jq -r '.mint // empty' "$DEPLOYMENTS_SRC/localnet.json" 2>/dev/null || true)
  RPC=$(jq -r '.rpc // empty' "$DEPLOYMENTS_SRC/localnet.json" 2>/dev/null || echo "http://127.0.0.1:8899")
fi

cat > "$PUBLIC_SOL/manifest.json" <<EOF
{
  "name": "fair_lattice",
  "description": "Fair lattice bonding curve + referral attributes — hosted by Aetherion React server",
  "version": "0.1.0",
  "hosted": true,
  "generatedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "idl": "/solana/fair_lattice.json",
  "programBinary": "/solana/fair_lattice.so",
  "programBinarySha256": "${SO_HASH}",
  "defaultCluster": "${CLUSTER}",
  "clusters": {
    "devnet": {
      "programId": "${DEVNET_ID}",
      "rpc": "https://api.devnet.solana.com",
      "deployment": "/solana/deployments/devnet.json"
    },
    "localnet": {
      "programId": "${DEVNET_ID}",
      "rpc": "http://127.0.0.1:8899",
      "deployment": "/solana/deployments/localnet.json"
    }
  },
  "active": {
    "cluster": "${CLUSTER}",
    "programId": "${DEVNET_ID}",
    "rpc": "${RPC}",
    "lattice": "${LATTICE}",
    "mint": "${MINT}"
  }
}
EOF

echo "==> manifest → public/solana/manifest.json"
echo "    Hosted at /solana/* when React server runs (vite preview / Vercel)"
