#!/usr/bin/env bash
# Dust / leftover-fee vacuum + fail-closed profit test (max-allowable own funds).
# Default is status/dry-run (exit 0 even when unprofitable).
# Live sweep: SWEEP=1 or VACUUM_LIVE=1 ./scripts/vacuum-dust-fees.sh --sweep
# Watch: ./scripts/vacuum-dust-fees.sh --watch  (60s, backoff on 429)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export PATH="${HOME}/.local/share/solana/install/active_release/bin:${PATH:-}"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║  🏴‍☠️  DUST VACUUM — max limit, own funds, value > sweep fee   ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

echo "==> [1/2] Unit tests (dustVacuum + dustVacuumMax)"
npm test -- src/lib/dustVacuum.test.ts src/lib/dustVacuumMax.test.ts

echo ""
echo "==> [2/2] Live inventory + profit test (status / dry-run unless --sweep / VACUUM_LIVE=1)"
npx --yes tsx "$ROOT/scripts/vacuum-dust-fees.mjs" "$@"
