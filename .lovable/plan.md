# BRC-20 AETX Deploy + Final Polish Pass

## Scope confirmed
- Token: **BRC-20 `AETX`** (Aetherion Excalibur), via **OrdinalsBot API**
- Pass 1: **Security + Stripe audit** (fix findings, verify webhook end-to-end)
- Pass 2: **UI polish** (BillingPanel, UpgradeModal, AgentTerminal, Index)
- Record deploy artifact into memory chain (`memories` table) as the on-chain receipt of record

## 1. Secrets needed (one prompt)
- `ORDINALSBOT_API_KEY` — from https://ordinalsbot.com dashboard. Required to submit inscription orders.
- `ORDINALSBOT_WEBHOOK_SECRET` — optional, for order-status callbacks.

You fund inscription orders in BTC from the OrdinalsBot-provided payment address (the app never touches BTC).

## 2. BRC-20 inscription pipeline

### DB migration
- `brc20_tokens` — tick, max, lim, dec, deployer_user_id, deployer_btc_address, status (draft/ordered/inscribed/confirmed), ordinalsbot_order_id, reveal_tx, inscription_id, fee_rate, total_cost_sats, network (mainnet/signet)
- `brc20_operations` — fk → token, op (deploy/mint/transfer), amount, to_address, order_id, reveal_tx, inscription_id, status, raw_inscription_json
- RLS: user-scoped; admin full access. GRANTs included.

### Edge functions
- `brc20-build` — assembles the raw inscription JSON (`{"p":"brc-20","op":"deploy","tick":"AETX","max":"21000000","lim":"1000"}`) and validates tick (4 chars, unique-by-network), max/lim numerics.
- `brc20-order` — POSTs to OrdinalsBot `/order` with inscription text, receiving address, fee rate. Persists order_id + payment address + price.
- `brc20-status` — polls OrdinalsBot `/order?id=` and updates row; on `confirmed` writes inscription_id + reveal_tx, then upserts a memory-chain record (`memories.source = 'brc20_deploy'`).
- `brc20-webhook` — public callback endpoint (verify_jwt=false), HMAC-checks `ORDINALSBOT_WEBHOOK_SECRET`, mirrors `brc20-status` writes.

### UI: `/admin/brc20` (admin-gated) + user-facing `/token/aetx`
- **Deploy panel** (admin): tick=AETX (locked), max, lim, fee rate slider, BTC receiving address, network toggle (mainnet/signet). "Build inscription" → preview JSON → "Submit order" → shows payment QR + sats due.
- **Status panel**: polls every 15s; shows order state, reveal tx link to mempool.space, inscription id link to ordinals.com.
- **Public token page** (`/token/aetx`): displays deploy inscription, supply, holders count (read from OrdinalsBot or hiro.so API), mint button (acolyte+ tier).

## 3. Security + Stripe audit (Pass 1)
- Run `security--run_security_scan` + `supabase--linter`.
- Fix the open warning: **SUPA_authenticated_security_definer_function_executable** — revoke `EXECUTE … FROM authenticated, anon` on every SECURITY DEFINER function that is only meant to be called from edge functions/triggers (`apply_tier_payment`, `credit_referral_invoice`, `record_referral_signup`, `ensure_referral_code`, `spend_credits`). Keep authenticated EXECUTE on `consume_query_quota`, `credits_balance`, `get_user_tier_state`, `match_user_memories`, `record_mining_attestation`, `has_role` (these are called from the client).
- Verify `processed_stripe_events` has unique constraint on `event_id` (idempotency).
- E2E verify webhook: replay a `checkout.session.completed` and `invoice.payment_succeeded` from Stripe test mode and assert: `subscribers.referral_code`, `referral_attributions` row, `credits_ledger` referral_commission entry, `tier_change_audit`, `stripe_invoices`.
- Confirm `stripe-checkout` forwards `interval` (monthly/annual) → uses correct Stripe Price IDs.

## 4. UI polish (Pass 2)
- BillingPanel: tighter spacing, sticky reconcile banner, skeleton states.
- UpgradeModal: clearer Monthly/Annual savings badge ("Save 20%"), referral chip when auto-applied from `?ref=`.
- AgentTerminal: prompt theming consistent with Index, copy-to-clipboard on output, command history persistence in `localStorage`.
- Index: ensure terminal only mounts for `tier === 'oracle_pro' && agentMode`, lazy-load to keep first paint snappy.

## 5. Build, audit, publish
- `bun run build` clean
- Final linter + scan = 0 highs
- Smoke test: signup → upgrade (annual, with ref code) → terminal command → BRC-20 build inscription preview
- You click **Publish** when ready (frontend changes only go live after publish; edge functions deploy automatically).

## Technical notes
- OrdinalsBot REST: `POST https://api.ordinalsbot.com/order` with `{ files: [{ name:"aetx-deploy.txt", dataURL:"data:text/plain;base64,..." }], receiveAddress, fee, lowPostage:true }`. Auth via `x-api-key` header.
- Tick uniqueness on BRC-20 is **first-inscribed wins** globally on Bitcoin — `AETX` may already be deployed. `brc20-build` will pre-check via `https://api.hiro.so/ordinals/v1/brc-20/tokens/aetx`; if taken, surface a chooser (suggest `AETH`, `EXCL`, `EXBR`).
- Memory-chain entry written on `confirmed`: `{ source:'brc20_deploy', content: "AETX deployed at inscription <id>, reveal <tx>" }` — searchable by the existing memory matcher.

## Open questions
1. **Network**: mainnet (real BTC) or **signet** (free, for testing first)? Recommend signet → mainnet.
2. **BTC receiving address** for the deploy inscription — yours or a fresh one I should prompt for at order time?
3. If `AETX` is already taken on mainnet, fall back to which tick?