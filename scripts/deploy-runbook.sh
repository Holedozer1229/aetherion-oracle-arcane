#!/usr/bin/env bash
# Full-stack deploy runbook — build, Supabase, Vercel, smoke-verify.
# Usage:
#   npm run deploy:runbook              # build + verify (no cloud creds needed)
#   VERCEL_PRODUCTION=1 npm run deploy:runbook   # + Vercel prod when VERCEL_TOKEN set
#   SUPABASE_ACCESS_TOKEN=... npm run deploy:runbook  # + migrations + edge functions
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export PATH="${BUN_INSTALL:-$HOME/.bun}/bin:$PATH"
PROJECT_REF="${SUPABASE_PROJECT_REF:-zdnulzxymjdtidlqnjoe}"
SITE_URL="${VITE_SITE_URL:-https://www.excaliburcrypto.com}"
PREVIEW_URL="${SMOKE_BASE_URL:-$SITE_URL}"
SMOKE_ONLY="${SMOKE_ONLY:-0}"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║  EXCALIBUR CRYPTO — FULL STACK DEPLOY RUNBOOK                ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# ── 1. Install + test + build ────────────────────────────────────────────────
echo "==> [1/6] Install dependencies"
if command -v bun >/dev/null 2>&1; then
  bun install --frozen-lockfile
else
  npm ci
fi

if [[ "$SMOKE_ONLY" != "1" ]]; then
  echo "==> [2/6] Unit tests"
  npm test

  echo "==> [3/6] Production build (Vite → dist/)"
  npm run build
else
  echo "==> [2-3/6] Skipped (SMOKE_ONLY=1)"
fi

# ── 2. Supabase (Postgres + edge) ───────────────────────────────────────────
echo "==> [4/6] Supabase — migrations + edge functions"
if command -v supabase >/dev/null 2>&1 && [[ -n "${SUPABASE_ACCESS_TOKEN:-}" ]]; then
  supabase link --project-ref "$PROJECT_REF" --password "${SUPABASE_DB_PASSWORD:-}" 2>/dev/null || true
  supabase db push

  EDGE_FNS=(
    tart-claims-worker aetx-claims-worker founder-offer
    stripe-webhook stripe-checkout stripe-manage payments-webhook
    track-funnel-event create-checkout create-portal-session deliberation-seal
    tarot-reading chat-stream dream-weaver process-email-queue
  )
  for fn in "${EDGE_FNS[@]}"; do
    if [[ -d "supabase/functions/$fn" ]]; then
      echo "    deploying $fn"
      supabase functions deploy "$fn" --project-ref "$PROJECT_REF"
    fi
  done
  echo "    ✓ Supabase deployed (allowlist ${SITE_URL}/** in Auth redirects)"
else
  echo "    ⊘ Skip — set SUPABASE_ACCESS_TOKEN + install supabase CLI"
  echo "    Hosted Postgres: https://${PROJECT_REF}.supabase.co"
fi

# ── 3. Vercel (React) ───────────────────────────────────────────────────────
echo "==> [5/6] Vercel — frontend"
if [[ -n "${VERCEL_TOKEN:-}" ]]; then
  if ! command -v vercel >/dev/null 2>&1; then
    npm i -g vercel@latest
  fi
  PROD_FLAG=""
  [[ "${VERCEL_PRODUCTION:-}" == "1" ]] && PROD_FLAG="--prod"
  # Build output is dist/ — let Vercel package it (no --prebuilt unless vercel build ran)
  vercel deploy $PROD_FLAG --token "$VERCEL_TOKEN" \
    ${VERCEL_ORG_ID:+--scope "$VERCEL_ORG_ID"} \
    ${VERCEL_PROJECT_ID:+--project "$VERCEL_PROJECT_ID"} \
    --yes
  echo "    ✓ Vercel deploy submitted"
else
  echo "    ⊘ Skip — set VERCEL_TOKEN (or rely on GitHub → Vercel integration on push to main)"
  echo "    Build output ready in dist/ — import at vercel.com if needed"
fi

# ── 4. Smoke verify key routes ──────────────────────────────────────────────
echo "==> [6/6] Smoke verify routes on $PREVIEW_URL"
ROUTES=(
  "/"
  "/bridge"
  "/bridge?mode=mainnet"
  "/overnight"
  "/black-pearl"
  "/war-chest"
  "/buy/uruu"
  "/camelot-fair"
  "/token/lattice"
  "/rollup"
  "/enterprise/deliberation"
  "/exs"
)
FAIL=0
for route in "${ROUTES[@]}"; do
  code=$(curl -s -o /dev/null -w "%{http_code}" "${PREVIEW_URL}${route}" || echo "000")
  if [[ "$code" == "200" ]]; then
    echo "    ✓ $code  $route"
  else
    echo "    ✗ $code  $route"
    FAIL=$((FAIL + 1))
  fi
done

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║  RUNBOOK COMPLETE                                            ║"
echo "╠══════════════════════════════════════════════════════════════╣"
echo "║  Frontend:  $SITE_URL"
echo "║  Postgres:  https://${PROJECT_REF}.supabase.co"
echo "║  zkEVM:     /bridge?mode=mainnet (zkSync 324 + Polygon 1101)"
echo "║  URUU:      0x5B6C9d85465Cc6FFe84039183872239657D90208"
echo "║  Plunder:   /overnight · /black-pearl · /war-chest"
echo "╠══════════════════════════════════════════════════════════════╣"
echo "║  Env (Vercel): VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY,"
echo "║                VITE_PAYMENTS_CLIENT_TOKEN, VITE_SITE_URL"
echo "║  DNS: www → Vercel CNAME; apex redirect in vercel.json"
echo "╚══════════════════════════════════════════════════════════════╝"

if [[ "$FAIL" -gt 0 ]]; then
  echo ""
  echo "Warning: $FAIL route(s) did not return 200 on $PREVIEW_URL"
  echo "Try SMOKE_BASE_URL=https://aetherion-oracle-arcane.vercel.app npm run deploy:runbook"
  exit 1
fi
