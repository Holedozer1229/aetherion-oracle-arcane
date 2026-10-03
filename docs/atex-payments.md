# ATEX subscription payments

Pay for Aetherion tiers with **ATEX** — the Bitcoin-side (BRC-20) wrapped form
of EXCAL (1 EXCAL = 1 ATEX), which itself bridges to SKYNT on Ethereum L1 via
the logarithmic bonding curve (`~/workspace/atex-bridge`).

## Status: coming soon (gated)

`ATEX_PAYMENTS_ENABLED` in `src/lib/atex.ts` is `false`. The upgrade modal shows
a "coming soon" panel; card and wallet checkout are unaffected.

Flip it to `true` only when **both** are done:

1. ATEX is live on Bitcoin mainnet — deploy + full-supply mint inscriptions
   confirmed (see `~/workspace/atex-bridge/brc20/`).
2. `supabase/functions/atex-payment` verifies transfers against a real BRC-20
   indexer (see "Verification" below). The current raw-witness heuristic is
   **not** production-safe: BRC-20 transfer validity is indexer-defined, and
   finding a transfer inscription + treasury output in witness data does not
   prove the indexer credited ATEX to the treasury.

## Prices (operator-set, per 30 days)

No ATEX market exists yet, so prices are set by the operator and adjusted as
the token bootstraps — not derived from a USD peg.

| Tier | ATEX / 30 days |
|---|---|
| Acolyte (Founder) | 6 |
| Oracle Pro | 50 |

Seeker (free) has no paid path. Prices live in `ATEX_PRICES` (`src/lib/atex.ts`)
and are mirrored in the edge function.

## Flow

1. User picks a tier in `UpgradeModal`, copies the treasury Bitcoin address,
   and sends exactly the tier price as a BRC-20 `transfer` of ATEX
   (Unisat / Xverse).
2. After 1 confirmation they paste the Bitcoin txid and hit Verify.
3. The frontend calls `supabase/functions/atex-payment` with
   `{ tier, txid }` and the user's session JWT.
4. The edge function:
   - authenticates the user, validates tier + txid format;
   - fetches the tx from mempool.space, requires `status.confirmed`;
   - scans witness data for an Ordinals envelope containing
     `{p:"brc-20", op:"transfer", tick:"ATEX", amt:"…"}`;
   - checks `amt` ≥ tier price (18-decimal BigInt math) and that a vout pays
     the treasury address;
   - rejects duplicate `(chain_id, tx_hash)` claims (`chain_id = 0` = Bitcoin);
   - inserts into `tier_payments` and calls `apply_tier_payment()` for a
     30-day upgrade.

## Verification — must be indexer-authoritative before launch

Replace the witness heuristic with a live BRC-20 indexer (or self-hosted
`ord` indexer) that confirms: the exact indexed transfer event, final
recipient = treasury, credited amount ≥ price, transfer validity (not a
mere reveal / transferable inscription), and replay protection.

Also still to review before activation: payer↔user binding, decimal
precision, confirmation policy, refunds, under/overpayments, renewals,
delayed reorg handling.

## Files

- `supabase/functions/atex-payment/index.ts` — edge function
- `src/lib/atex.ts` — tick, prices, treasury, feature flag
- `src/components/UpgradeModal.tsx` — ATEX panel (gated)
