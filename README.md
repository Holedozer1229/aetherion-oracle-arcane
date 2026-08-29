# Aetherion Oracle × Excalibur-EXS

Vite + React lattice app for **Aetherion Oracle**, hosted on Vercel at
**[www.excaliburcrypto.com](https://www.excaliburcrypto.com)** and merged with the
**EXS Tetra-PoW / Proof-of-Forge** chain ([Excalibur-EXS](https://github.com/Holedozer1229/Excalibur-EXS)).

- Product surface: sealed tarot / dreams / oracle, URUU, fair lattice, SphinxOS bridge
- Host chain docs: [`/exs`](https://www.excaliburcrypto.com/exs) (forge miners stay in the EXS repo)
- Canonical origin: `https://www.excaliburcrypto.com` (`src/lib/site.ts`)

## Deploy on Vercel (www.excaliburcrypto.com)

1. Import this GitHub repo in [Vercel](https://vercel.com) (Framework: Vite; build `npm run build`; output `dist`).
2. Set Production branch (e.g. `main` after merge, or this PR branch for preview).
3. **Domains** → add `www.excaliburcrypto.com` and `excaliburcrypto.com`.
   - Apex (`excaliburcrypto.com`) redirects to `www` via `vercel.json`.
   - Point DNS: `www` → Vercel CNAME; apex → A/`ALIAS` per Vercel DNS instructions.
4. Optional env: `VITE_SITE_URL=https://www.excaliburcrypto.com` (defaults match).
5. After go-live, allowlist the new origin in:
   - Supabase Auth → Redirect URLs (`https://www.excaliburcrypto.com/**`)
   - Stripe Checkout success/cancel origins
   - Any email/link templates that still reference the old host

`vercel.json` also SPA-rewrites to `index.html` and redirects legacy `aetherion-oracle.com` hosts to the Excalibur domain.

## End-to-end testing

Smoke tests live in `e2e/` and run against a running dev server (default `http://localhost:8080`).

```bash
bun run dev              # in one terminal
bunx playwright install  # one-time, requires system libs (libglib, nss, gtk, etc.)
bunx playwright test     # in another terminal
```

Override the target with `PLAYWRIGHT_BASE_URL=https://www.excaliburcrypto.com bunx playwright test`.

The Lovable sandbox cannot launch Chromium (missing system libraries), so run the
suite locally or in CI (the GitHub Actions ubuntu-latest runner works out of the box).
