# Aetherion sovereignty plan: own ord node + BYO-LLM

Two independent tracks. Either can ship first.

---

## Track A — Drop Hiro / mempool.space, run our own indexer

### What currently depends on outside APIs
- `supabase/functions/brc20-build/index.ts` → `api.hiro.so/ordinals/v1/brc-20/tokens?ticker=...` (tick-taken check)
- `src/pages/TokenAetx.tsx` + `AdminBrc20` → `mempool.space/tx/...` and `ordinals.com/inscription/...` (display links only, not data calls)
- Implicit: any future "is this inscription confirmed" / "supply minted so far" lookups

### Target architecture
```text
bitcoind (pruned=0, txindex=1)  ── 600 GB
   └── ord server (mainnet)     ── ~100 GB extra, exposes :80/api/v1/...
         └── electrs (optional, for address/utxo queries)
              └── Cloudflare Tunnel → ord.aetherion-oracle.com
                    └── edge functions + frontend call this host
```

### Migration steps
1. **New shared module** `supabase/functions/_shared/ord-client.ts`
   - `ORD_BASE_URL` from secret (default falls back to `https://api.hiro.so` so nothing breaks before the node is live)
   - `getBrc20Token(tick)`, `getInscription(id)`, `getTxStatus(txid)` — uniform shape regardless of backend
   - Adapter pattern: `provider: 'ord' | 'hiro'` chosen by env, so we can run hybrid while the node syncs
2. **Replace Hiro call** in `brc20-build` with `getBrc20Token(tick)` from the shared client
3. **New edge function** `brc20-status` (already referenced in `.lovable/plan.md` but currently unused) — polls our ord node for `reveal_tx` confirmations and flips `brc20_tokens.status` from `broadcast` → `inscribed`. Cron via `pg_cron` every 60s.
4. **Frontend link helper** `src/lib/explorerLinks.ts` — central place that returns either `mempool.space` (default) or `mempool.aetherion-oracle.com` (if user has self-hosted mempool too). One-line swap later.
5. **Secrets needed** (added later, when the node is reachable):
   - `ORD_BASE_URL` — `https://ord.aetherion-oracle.com`
   - `ORD_API_KEY` — optional, if we put basic auth in front of the tunnel
6. **Docs** `docs/self-hosted-node.md` — bitcoind.conf, ord systemd unit, Cloudflare Tunnel config. Not auto-deployed; this is ops you run on your box.

### What stays on Lovable Cloud
Database, auth, edge functions, the AETX BRC-20 metadata table. Only the on-chain *reads* move to your node. Inscribing still happens in the user's UniSat/Xverse wallet — already fully sovereign.

---

## Track B — Hybrid LLM with user-supplied endpoint

### Current state
Every AI-calling edge function (`aetherion`, `dream-weaver`, `terminal-command`, `vm-terminal`, `wheeler`, `caduceus`) talks to Lovable AI Gateway with `LOVABLE_API_KEY`. Cost is on the workspace.

### Target: three-tier resolution per call
```text
1. User has BYO endpoint configured → use theirs (Ollama / OpenAI-compatible / Groq / Together / OpenRouter)
2. Else → Lovable AI Gateway (current default, paid by workspace)
3. Else (gateway down/402) → return graceful error in oracle voice
```

### Database
New migration adds to `profiles`:
- `llm_provider` text — `'lovable' | 'custom'`, default `'lovable'`
- `llm_base_url` text — e.g. `http://user-ollama.tail-abc.ts.net:11434/v1`
- `llm_model` text — e.g. `llama3.3:70b`
- `llm_api_key_encrypted` text — encrypted with `pgsodium` (or stored in Vault); never returned to client raw
- `llm_last_ok_at`, `llm_last_error` — for the "test connection" UI

RLS: user can read/update only their own row (already true on profiles).

### Shared LLM client
New `supabase/functions/_shared/llm-client.ts`:
- `resolveLlmConfig(userId)` → reads profile, falls back to Lovable AI Gateway
- `chat({ system, messages, model? })` → returns `{ text, provider, model, tokensIn, tokensOut }`
- Uses `@ai-sdk/openai-compatible` for both paths (Lovable Gateway is already OpenAI-compatible, and so are Ollama/Groq/Together/OpenRouter — one code path covers all)
- Per-call timeout 30s, one retry on 5xx, surfaces 402/429 distinctly

All six AI edge functions are refactored to call `llm-client.chat(...)` instead of building their own provider.

### Frontend: Settings → "Bring your own LLM"
New panel on the Wallet/Profile page (or new `/settings/llm`):
- Toggle: Lovable AI (default) ↔ Custom endpoint
- Fields: Base URL, model name, API key (masked), advanced (temperature, max tokens)
- "Test connection" button → calls new edge function `llm-test` which does a 1-token ping and returns latency + model echo
- Presets dropdown: Ollama (localhost via Tailscale), Groq, Together, Fireworks, OpenRouter, OpenAI, Anthropic-compatible — prefills base URL + model placeholder
- Help text explains: "Your endpoint must be OpenAI-compatible (`/v1/chat/completions`). For Ollama, run `ollama serve` then expose via Tailscale or Cloudflare Tunnel."

### Cost / billing implication
When a user is on `custom`, their oracle responses don't burn workspace credits. We can use this to offer a "Sovereign" tier that bypasses normal `query_usage` limits since they're paying their own inference. Not building that tier yet — just leaving the door open by recording `provider` on each row in `query_usage`.

### Security notes
- BYO base URL is validated server-side: must be `https://` (or `http://` only for `*.ts.net` / `*.local` / `localhost` — Tailscale/local dev escape hatch)
- API keys encrypted at rest via `pgsodium`; decrypted only inside the edge function that's about to use them; never logged
- Rate limit per user on `llm-test` (5/min) to prevent using us as a port scanner

---

## Suggested order
1. **Track B first** — gives users immediate value (privacy, no rate limits) and reduces workspace AI spend. ~1 day of work.
2. **Track A in parallel** as you stand up the node. The adapter pattern means the code change is small once `ORD_BASE_URL` is set; the long pole is the ~2-day bitcoind+ord initial sync on your hardware.

## Open question before I build
**For BYO-LLM, do you want it user-scoped (each signed-in user configures their own) or admin-scoped (you set one endpoint that all oracle calls route through, no per-user override)?** Admin-scoped is simpler (one secret, no profile columns, no settings UI) and matches "Aetherion runs on Llama" branding. User-scoped is what I planned above and is more flexible but more surface area.
