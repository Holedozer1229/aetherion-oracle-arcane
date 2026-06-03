# Plan: BRC-20 AETX (UniSat + Xverse, mainnet) + Security/UI polish

## 1. Drop OrdinalsBot, switch to in-browser wallet signing

No secrets needed. Wallet pays the BTC fee directly. App never touches private keys or BTC.

**Removed from earlier plan**
- `ORDINALSBOT_API_KEY` / `ORDINALSBOT_WEBHOOK_SECRET` secrets — not requested
- `brc20-order` edge function — not created
- `brc20-webhook` edge function — not created
- OrdinalsBot polling in `brc20-status` — replaced

## 2. Database (one migration)

`brc20_tokens` — canonical record per deploy
- `tick` (text, 4 chars, unique-per-network), `max`, `lim`, `dec`, `network` ('mainnet')
- `deployer_user_id`, `deployer_btc_address`
- `status` ('draft' | 'broadcast' | 'inscribed' | 'failed')
- `reveal_tx`, `inscription_id`, `fee_rate`
- `wallet_used` ('unisat' | 'xverse')

`brc20_operations` — mint/transfer rows under a token
- `token_id`, `op`, `amount`, `to_address`, `reveal_tx`, `inscription_id`, `status`, `raw_inscription_json`, `wallet_used`

RLS: deployer + admin read/write own rows; public read on `brc20_tokens` where `status='inscribed'` so the `/token/aetx` page works for everyone.

## 3. Edge functions

**`brc20-build`** — server validates `{tick:'AETX', max:'21000000', lim:'1000', dec:'18'}`, checks tick isn't already inscribed on mainnet via `https://api.hiro.so/ordinals/v1/brc-20/tokens?ticker=AETX`, returns canonical JSON string the client will inscribe.

**`brc20-confirm`** — client POSTs `{tokenId, revealTx, inscriptionId, wallet}` after the wallet returns success. Function updates the row to `status='inscribed'` and writes a memory-chain entry into `memories` with `source='brc20'`.

## 4. Client wallet adapter

`src/lib/btcWallet.ts` — single API surface:

```ts
type Wallet = 'unisat' | 'xverse';
detectWallets(): Wallet[]            // checks window.unisat + sats-connect
connect(w: Wallet): Promise<{address, pubkey}>
inscribe(w: Wallet, content: string): Promise<{revealTx, inscriptionId}>
```

- UniSat path: `window.unisat.requestAccounts()` + `window.unisat.inscribeTransfer` for transfers; for deploy/mint a generic text inscription via `window.unisat.sendInscription` flow OR fall back to opening UniSat's hosted inscribe page with the JSON prefilled (deploy is rare enough to justify the hosted fallback).
- Xverse path: `sats-connect` `request('ord_inscribe', { content, contentType: 'text/plain;charset=utf-8', payloadType: 'PLAIN_TEXT', network: 'Mainnet' })`. Returns `txid`. Inscription id is fetched from hiro by tx.

Adds one dep: `sats-connect`.

## 5. UI

**`/admin/brc20`** (admin-gated, uses `has_role`)
- Form: tick `AETX` (locked), max `21000000`, lim `1000`, dec `18`, fee-rate (sats/vB)
- "Detect wallet" → shows UniSat/Xverse buttons that are enabled
- "Build inscription" → calls `brc20-build`, shows the JSON preview + estimated bytes
- "Inscribe with UniSat" / "Inscribe with Xverse" → wallet flow → `brc20-confirm` → success state with mempool + ordinals.com links

**`/token/aetx`** (public)
- Shows token state from `brc20_tokens`
- "Mint AETX" panel (builds mint inscription, same wallet flow, writes to `brc20_operations`)
- Links to inscription id, supply progress

## 6. Security + Stripe audit (Pass 1, before UI polish)

- Run `security--run_security_scan` + `supabase--linter`
- Revoke broad `EXECUTE` on SECURITY DEFINER functions; keep only the four payment/referral ones callable by `authenticated, anon`
- Add unique constraint on `processed_stripe_events.event_id` if missing
- E2E re-verify webhook idempotency and that `interval` + `referral_code` from checkout land correctly on `subscribers` after `checkout.session.completed`

## 7. UI polish (Pass 2)

BillingPanel, UpgradeModal, AgentTerminal, Index — spacing, contrast, responsive, loading states.

## 8. Build + publish

`bun run build` clean, linter clean, smoke flow: signup → upgrade → terminal → BRC-20 build → wallet inscribe (dry-run on UniSat testnet toggle first to confirm UI, then mainnet for the real AETX deploy).

## Confirmations still needed
1. AETX is your final tick choice — if it's already inscribed on mainnet when `brc20-build` checks, do I (a) fail and ask, or (b) auto-suggest a fallback like `AETH`/`EXCB`?
2. Admin BTC address — entered fresh in the form each time, or pulled from a saved value on your profile?