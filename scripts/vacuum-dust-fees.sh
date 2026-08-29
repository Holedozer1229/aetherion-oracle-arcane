#!/usr/bin/env bash
# Dust / leftover-fee vacuum + fail-closed profit test.
# Default is status/dry-run (exit 0 even when unprofitable).
# Live sweep: SWEEP=1 ./scripts/vacuum-dust-fees.sh --sweep
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export PATH="${HOME}/.local/share/solana/install/active_release/bin:${PATH:-}"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║  🏴‍☠️  DUST VACUUM — leftover fees → engine capital            ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

echo "==> [1/2] Unit tests (dustVacuum)"
npm test -- src/lib/dustVacuum.test.ts

echo ""
echo "==> [2/2] Live inventory + profit test (status / dry-run unless --sweep)"
npx --yes tsx "$ROOT/scripts/vacuum-dust-fees.mjs" "$@"
