# Aetherion Oracle × Excalibur-EXS

<p align="center">
  <img src="public/brand/aetherion-logo.webp" alt="Aetherion — Quantum AI · Caduceus" width="280" />
</p>

**Aetherion is the Sovereign Quantum AI superpower** — Verified Cognition + quantum-class physics (EP, NH, octonion) + Caduceus control plane. Not another FLOPs race; a different machine class that **proves what it ran**.

→ Strategic thesis: [`docs/AETHERION-QUANTUM-AI-SUPERPOWER.md`](./docs/AETHERION-QUANTUM-AI-SUPERPOWER.md) · **The Quantum Moat:** [`docs/QUANTUM-MOAT.md`](./docs/QUANTUM-MOAT.md) · Live lab: [/chipset](https://www.excaliburcrypto.com/chipset) · **Hardware Architecture:** [`docs/AETHERION-SOVEREIGN-HANDHELD.md`](./docs/AETHERION-SOVEREIGN-HANDHELD.md)

---

## 🛡️ Sovereign Hardware: Aetherion Lex & Pocket Oracle (`APO-01`)

The world’s first zero-leakage, sovereign deliberation appliance for corporate boardrooms, M&A dealmakers, and defense intelligence. Designed with hardware kill-switches, an air-gapped RISC-V + NPU core, and an integrated Faraday chassis.

<p align="center">
  <img src="docs/assets/aetherion_lex_handheld_executive.jpg" alt="Aetherion Lex Executive Deliberation Device" width="48%" />
  <img src="docs/assets/aetherion_pocket_oracle_handheld.jpg" alt="Aetherion Pocket Oracle Field Device" width="48%" />
</p>

- **Target Market**: Elite Legal Chambers, M&A Dealmakers, and Fortune 500 Board Deliberations.
- **Hardware Pricing**: $2,499 per unit (Unibody Grade 5 Titanium / Ceramic, physical mic/camera/RF mechanical cutoffs).
- **Enterprise Subscription**: $499/seat/month for continuous offline model updates, sealed encrypted enclave sync, and Merkle audit receipts.
- **Full Specification**: Read [`docs/AETHERION-SOVEREIGN-HANDHELD.md`](./docs/AETHERION-SOVEREIGN-HANDHELD.md).

---

## ⚡ Quantum Aetherion Chipset & Assembly Engine

Run verified quantum operations on classical host silicon using the **Quantum Aetherion VM** (`src/lib/qai/quantumAetherionVM.ts`) and interactive **Assembly Studio** (`src/components/qai/QuantumAssemblyStudio.tsx`).

```assembly
; Aetherion QAI Quantum Assembly Kernel
LOAD64  R1, 0x1A1A1A1A1A1A1A1A   ; Initialize seed classical register
INIT_Q  Q0, 2                    ; Allocate 2-qubit state space (|00>)
H       Q0, 0                    ; Put qubit 0 into Hadamard superposition
CNOT    Q0, 0, 1                 ; Create Bell state: (|00> + |11>) / sqrt(2)
OCT_ROT R2, 0, 4                 ; Cayley-Dickson 8D octonion non-associative rotation
HN_SKIN R3, 10                   ; Hatano-Nelson non-Hermitian lattice localization
EP_SCAN R4, 100                  ; Search parameter space for Exceptional Points
MEASURE R0, Q0, 0                ; Collapse state & extract classical entropy
POM_SEAL R5, R0                  ; Cryptographically commit state root to Merkle proof
```

- **32 classical 64-bit registers** (`R0`–`R31`) + **8 quantum state vector registers** (`Q0`–`Q7`).
- Native quantum gate simulations: `H`, `X`, `Y`, `Z`, `PHASE`, `CNOT`, `ENTANGLE`, `MEASURE`.
- Higher-dimensional non-Hermitian physics: Cayley-Dickson octonion transforms, Hatano-Nelson localization, and Exceptional Point spectral searches.
- Direct hardware continuity: Software VM opcodes map 1:1 to pre-silicon RTL modules (`CAD.SEAL`, `CAD.COMMIT`, `CAD.VERIFY`).

---

## 📦 Cross-Platform Installers & Distribution

Ready-to-ship production packages compiled and verified:

| Platform / Architecture | Package Format | Status / Location | File Size |
| :--- | :--- | :--- | :--- |
| **Windows (x64)** | NSIS Installer Executable | `release/Aetherion-Oracle-Setup-0.1.0.exe` | **161.27 MB** |
| **Windows (x64)** | Standalone Portable Executable | `release/Aetherion-Oracle-0.1.0-x64.exe` | **161.02 MB** |
| **Windows Node** | Inno Setup Chain Executable | `C:\Users\gregj\PycharmProjects\excalibur-chain\installer\AetherionEXCAL-Setup-3.0.0.exe` | **76.00 MB** |
| **macOS (Apple Silicon arm64)** | Darwin Application Bundle | `release/Aetherion-Oracle-0.1.0-mac-arm64.zip` | **280.66 MB** |
| **macOS (Intel x64)** | Darwin Application Bundle | `release/Aetherion-Oracle-0.1.0-mac-x64.zip` | **296.03 MB** |
| **Linux (x64)** | Unpacked App & ASAR Archive | `release/linux-unpacked/` & `release/win-unpacked/resources/app.asar` | **86.04 MB** |
| **Mobile** | Android APK & iOS Xcode | Configured via Capacitor (`capacitor.config.ts`) | Ready |

### Building and Packaging Commands

```bash
# Full audit & linter pass
npm run lint

# Web frontend & Electron main/preload compilation
npm run build
npm run electron:build:deps

# Windows packages (NSIS setup & Portable executable)
npm run electron:build:win
npm run electron:build:win:portable

# macOS packages (Apple Silicon arm64 & Intel x64 bundles)
npm run electron:build:mac:cross

# Compile and package everything
npm run package:fullstack
```

---

## 🌐 GitHub Pages Documentation Portal

The interactive documentation and specification suite is deployed to GitHub Pages:
**[holedozer1229.github.io/aetherion-oracle-arcane](https://holedozer1229.github.io/aetherion-oracle-arcane/)**

Browse the live specifications:
- **Quantum Superpower Manifesto**: [`docs/AETHERION-QUANTUM-AI-SUPERPOWER.md`](./docs/AETHERION-QUANTUM-AI-SUPERPOWER.md)
- **The Quantum Moat**: [`docs/QUANTUM-MOAT.md`](./docs/QUANTUM-MOAT.md)
- **Sovereign Handheld Specification**: [`docs/AETHERION-SOVEREIGN-HANDHELD.md`](./docs/AETHERION-SOVEREIGN-HANDHELD.md)
- **Canonical EIP Suite**: [`docs/eips/README.md`](./docs/eips/README.md)
- **Caduceus Cross-Chain Bridge**: [`docs/AETHERION-BRIDGE.md`](./docs/AETHERION-BRIDGE.md)
- **Chronoloan Disbursement Rails**: [`docs/CHRONOLOAN-DISBURSEMENT-RAILS.md`](./docs/CHRONOLOAN-DISBURSEMENT-RAILS.md)

---

## The Quantum Moat

Seven compounding layers — receipt format (`caduceus.seal.v1`), ISA Soft→Hard continuity, NH/EP physics hierarchy, live Caduceus product, patent pipeline, sovereign wedge, and time — form **the unstoppable force**. Architectural + compounding; not "we already won."

→ Full manifesto: [`docs/QUANTUM-MOAT.md`](./docs/QUANTUM-MOAT.md) · Run in lab: `/chipset` → Run quantum moat

Vite + React lattice app for **Aetherion Oracle**, hosted on Vercel at
**[www.excaliburcrypto.com](https://www.excaliburcrypto.com)** and merged with the
**EXS Tetra-PoW / Proof-of-Forge** chain ([Excalibur-EXS](https://github.com/Holedozer1229/Excalibur-EXS)).

- Product surface: sealed tarot / dreams / oracle, URUU, fair lattice, SphinxOS bridge, [live EXCAL chain explorer](/living-chain)
- Host chain docs: [`/exs`](https://www.excaliburcrypto.com/exs) (forge miners stay in the EXS repo)
- Aetherion-Excalibur [Windows installer (3.0.0)](https://github.com/Holedozer1229/excalibur-chain/releases/download/windows-installer-3.0.0/AetherionEXCAL-Setup-3.0.0.exe) (unsigned; SHA-256: `703149FCCFC8994CF627D87A65DC109CE1F732DCC40EC6047AE7459CA462A9E7`)
- [Chain node and verifier](https://github.com/Holedozer1229/excalibur-chain) · [RPC integration](https://github.com/Holedozer1229/excalibur-chain#architecture-in-plain-words)
- Canonical origin: `https://www.excaliburcrypto.com` (`src/lib/site.ts`)

### Living Chain

The [Living Chain explorer](/living-chain) shows recent EXCAL blocks, block
transaction IDs, node-reported mempool transactions, peer count, and chain
metrics. It refreshes every 12 seconds and is read-only. For local development, run the Excalibur fork node with its JSON-RPC bound to
loopback on port `9432`, then run `npm run dev`. In PowerShell:

```powershell
$env:FORK_RPC_HOST = "127.0.0.1"
$env:FORK_RPC_PORT = "9432"
py -3 .\fork_node.py
```

Port `9435` is the SkyNet Beacon HTTP service, not the chain JSON-RPC. Set
`EXCALIBUR_RPC_URL` in the Oracle environment to use a different node endpoint.

The public Vercel dashboard requires `EXCALIBUR_RPC_URL` to point to a
reachable Excalibur RPC service. The Vercel proxy allows only read-only chain
methods; keep the node's unauthenticated RPC port private and restrict access
to the configured service.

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

## Full-stack deploy (Postgres + React + Vercel)

| Layer | Production | Local dev |
| --- | --- | --- |
| **Postgres** | Supabase hosted (`zdnulzxymjdtidlqnjoe`) | `docker compose up -d postgres` → `:5432` |
| **React** | Vercel (`dist/` from `npm run build`) | `npm run dev` → `http://localhost:8080` |
| **Edge API** | Supabase functions | Same project; deploy via CLI |

### One-command local stack

```bash
npm run stack:start          # Postgres (Docker) + Vite on :8080
npm run stack:postgres       # Postgres only
```

### One-command production deploy

Export `VERCEL_TOKEN` and `SUPABASE_ACCESS_TOKEN`, then:

```bash
npm run deploy:fullstack
VERCEL_PRODUCTION=1 npm run deploy:fullstack   # promote to production
```

Or push to `main` with GitHub Actions secrets (`VERCEL_*`, `SUPABASE_*`, `VITE_*`) — see `.github/workflows/deploy.yml`.

### Required Vercel env vars

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (anon key)
- `VITE_PAYMENTS_CLIENT_TOKEN` (Stripe publishable key)
- Optional: `VITE_SITE_URL=https://www.excaliburcrypto.com`

## Bitcoin mainnet (ATART / AETX)

Cross-chain CPU mine docs: [`docs/CROSS-CHAIN-MINE.md`](./docs/CROSS-CHAIN-MINE.md) · STX Ore Shares: `npm run mine:stx-ore`

**Live today:** AETX BRC-20 deploy on Bitcoin L1 (see `/token/aetx` + Hiro indexer). User claim pages: `/claim/tart`, `/claim/aetx`.

**Admin ops (you):**

1. Deploy ATART if not inscribed — `/admin/brc20` (UniSat/Xverse signs deploy).
2. Process claim queues — `/admin/btc-claims` (batch → inscribe mint+transfer → mark inscribed).
3. Keep a funded BTC deployer wallet for inscription fees.
4. Deploy edge functions after merge:
   ```bash
   supabase functions deploy tart-claims-worker
   supabase functions deploy aetx-claims-worker
   ```

**User path:** cast tarot → ATART ledger credit → claim → pending → inscribed BRC-20 at their `bc1…` address. AETX: mining/founder credits → same flow via `aetx-claims-worker`.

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

## License & intellectual property

- **Source code:** [BSD-3-Clause](./LICENSE) — Copyright (c) 2026 Travis D Jones
- **Trademarks:** AETHERION™, AQAI™, and Caduceus™ (unregistered — see [NOTICE](./NOTICE))
- **IP docs:** [legal/](./legal/) — trademark guide, BSD vs patent/trademark, layered strategy
- **Patent templates:** [legal/patent/](./legal/patent/) — provisional submission package (**not filed**; you submit to USPTO)

BSD-3 protects *code*, not *ideas*, *brands*, or *patents*. Do not mark "Patent Pending" until a USPTO application is filed. Not legal advice.
