# Traffic + Ad Funnel — All Three, Sequenced

A single sequenced funnel optimized for **Google Search** ads and **crypto/BTC community** drops, tracked entirely in Lovable Cloud (no GA4, no Meta Pixel, no cookie banner required).

```
Google Search ad   ─┐
                    │
Reddit/HN/Nostr/X ──┼──►  /lp  ──►  Try free tarot  ──►  /tarot
                    │      │              │                 │
                    │      └─ exit-intent │                 │
                    │         email modal │                 │
                    │              │      │                 │
                    │              ▼      ▼                 ▼
                    │       waitlist   convert         post-reading
                    │           │      to seeker       referral card
                    │           ▼          │            "share & both
                    │      drip later      │             earn +3"
                    └────────── attribution stitched via session_id + utm
```

## Stage 1 — Landing page `/lp`

Single-purpose conversion page distinct from the cinematic home, built to answer the literal Google query *"free AI tarot reading"* / *"on-chain divination"*:

- H1 + sub: **"A tarot reading you can actually verify."** — wallet-bound, sha-256-sealed, replay-protected.
- Inline question input → "Cast for free" (no signup required, anonymous quota = 1).
- 3-card proof strip: the receipt, the commitment hash, the on-chain verify link.
- Social proof row (live count from `divination_receipts`).
- FAQ targeting Google's "People Also Ask" for the chosen keywords.
- Secondary CTA: exit-intent email modal — "Get a fresh sealed reading every morning."
- SEO: unique title/meta/canonical/og + FAQPage JSON-LD; added to `sitemap.xml`.

## Stage 2 — Email capture (non-converters)

Lightweight modal triggered by exit-intent or 30s dwell on `/lp` without a cast.

- POST → `waitlist-signup` edge function.
- Stores `email`, `source`, full `utm_*`, originating `session_id`, optional `referred_by_code`.
- Magic-link signup later turns waitlist rows into real users (attribution preserved).

## Stage 3 — Referral loop (converters)

After any signed-in user finishes a tarot reading:

- New `ReferralCard` on `/tarot` + `/`: pulls `ensure_referral_code(auth.uid())`, shows shareable URL `https://…/lp?ref=CODE`, copy + native share.
- Reward copy: **"Both you and your friend get +3 free oracle queries when they cast their first reading."**
- `/lp` reads `?ref=` → stores it → on signup calls existing `record_referral_signup`. We add a small bonus grant via `credits_ledger` on first reading.

## Tracking — first-party only

New `funnel_events` table (no PII, anonymous-safe). One edge function `track-funnel-event` accepts and validates events. Key event names:

`lp_visit · lp_cast_started · lp_cast_completed · waitlist_submitted · auth_started · auth_completed · referral_link_copied · referral_signup_attributed · first_paid_conversion`

`useUtm()` hook captures `utm_source/medium/campaign/term/content` + `ref` on first paint, stashes in `sessionStorage`, attaches to every event.

Admin view: extend `/admin/audit` with a Funnel tab — counts per event, per `utm_source`, per day, plus a simple conversion rate (visit → cast → waitlist/auth → paid).

## Files

**New**
- `supabase/migrations/<ts>_funnel.sql` — `funnel_events`, `waitlist` (RLS: anon insert via edge function only; admin read)
- `supabase/functions/track-funnel-event/index.ts`
- `supabase/functions/waitlist-signup/index.ts`
- `src/pages/Lp.tsx` + `src/components/lp/*` (Hero, ProofStrip, FaqSection, ExitIntentModal)
- `src/components/funnel/ReferralCard.tsx`
- `src/hooks/useUtm.ts`, `src/lib/funnel.ts`
- `src/pages/admin/FunnelDashboard.tsx`

**Edited**
- `src/App.tsx` — add `/lp` route
- `src/pages/Tarot.tsx`, `src/pages/Index.tsx` — mount `ReferralCard` for signed-in users
- `src/pages/Auth.tsx` — read stored `ref`, fire `record_referral_signup` post-signup
- `public/sitemap.xml`, `public/robots.txt` — include `/lp`
- `src/pages/AdminAudit.tsx` — Funnel tab

## What I'll need from you

- One **primary keyword** to anchor the LP copy + Google ad headlines. Default if you don't pick: **"free AI tarot reading"** (Semrush-validated next; we can pivot the page in one edit).
- I'll draft the Google Search ad copy (3 RSA headlines + 2 descriptions) and the BTC/Nostr/Reddit post variants as a `/mnt/documents/ad-funnel-launch-kit.md` artifact at the end.

## Out of scope (call out, not building tonight)

- GA4 / Meta Pixel wiring (you opted Cloud-only).
- Paid ad account creation, billing, audience setup — those happen inside Google Ads.
- Email drip sender (we capture; sending needs a verified email domain — flag for next pass).
