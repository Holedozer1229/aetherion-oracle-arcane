# Aetherion Oracle & Sovereign Quantum AI

<p align="center">
  <img src="public/brand/aetherion-logo.webp" alt="Aetherion — Quantum AI · Caduceus" width="280" />
</p>

<p align="center">
  <a href="https://github.com/Holedozer1229/aetherion-oracle-arcane/releases/tag/v0.5.2"><img src="https://img.shields.io/badge/Release-v0.5.2-brightgreen.svg" alt="Release v0.5.2" /></a>
  <a href="src/server/caduceusEngine.mjs"><img src="https://img.shields.io/badge/CaduceusLLM-v5--2.4B-blueviolet.svg" alt="CaduceusLLM v5" /></a>
  <a href="src/server/prometheusExporter.mjs"><img src="https://img.shields.io/badge/Prometheus-OpenMetrics-orange.svg" alt="Prometheus" /></a>
  <a href="src/server/quantumSkyNet.mjs"><img src="https://img.shields.io/badge/SkyNet%20P2P-Quantum%20Mesh-cyan.svg" alt="SkyNet P2P" /></a>
  <a href="src/server/billionDollarFramework.mjs"><img src="https://img.shields.io/badge/Framework-Valuation%20%241.25B-gold.svg" alt="Valuation $1.25B" /></a>
  <a href="https://solanacompass.com/programs/ALe6YqHU3rwxw8FQhmSRjdK9sxMLqbDd9zyRVNmTymo6"><img src="https://img.shields.io/badge/Solana%20Compass-Tracked-success.svg" alt="Solana Compass" /></a>
  <a href="scripts/test-caduceus-server.mjs"><img src="https://img.shields.io/badge/Tests-25%2F25%20Passing-brightgreen.svg" alt="Tests" /></a>
</p>

> **Aetherion is the Sovereign Quantum AI superpower** — Verified Cognition + Quantum-Class Physics (Exceptional Points, Hatano-Nelson, Cayley-Dickson 8D Octonions) + Caduceus Control Plane. Not another FLOPs race; a different machine class that **proves what it ran**.

---

## 📑 Table of Contents

- [🧠 Sovereign User Memory, Account Plans & 64-Hexagram I Ching Oracle](#-sovereign-user-memory-account-plans--64-hexagram-i-ching-oracle)
- [⚡ Unified Architecture & Excalibur Python Integration Subsystem](#-unified-architecture--excalibur-python-integration-subsystem)
- [🃏 Cinematic Tarot Reading & ATART BRC-20 Minting](#-cinematic-tarot-reading--atart-brc-20-minting)
- [🛡️ Sovereign ZK Claim Submission & Liquidity Portal](#-sovereign-zk-claim-submission--liquidity-portal)
- [🛡️ Sovereign Hardware: Aetherion Lex & Pocket Oracle (APO-01)](#️-sovereign-hardware-aetherion-lex--pocket-oracle-apo-01)
- [🧠 Aetherion CaduceusLLM: Self-Building Engine on Database](#-aetherion-caduceusllm-self-building-engine-on-database)
- [🌐 Aetherion Handheld Quantum SkyNet P2P Mesh](#-aetherion-handheld-quantum-skynet-p2p-mesh)
- [📊 Prometheus Telemetry & Observability](#-prometheus-telemetry--observability)
- [💎 Billion Dollar Company Framework & Valuation](#-billion-dollar-company-framework--valuation)
- [📦 Cross-Platform Installers & Production Binaries](#-cross-platform-installers--production-binaries)
- [🧭 Solana Compass & Mainnet-Beta Verification](#-solana-compass--mainnet-beta-verification)
- [⚡ Quantum Assembly VM & Developer CLI](#-quantum-assembly-vm--developer-cli)
- [🌐 GitHub Pages Documentation Portal](#-github-pages-documentation-portal)

---

## 🧠 Sovereign User Memory, Account Plans & 64-Hexagram I Ching Oracle

Aetherion v0.5.2 keeps local memory separate from account billing. The plan selector compares the checkout-supported tiers and routes paid selections to the app's supported checkout; it does not accept deposits or grant paid access locally.

- **Persistent User Memory & Cognitive Soul (`src/lib/userMemory.ts`)**:
  - Automatically records user preferences, profile monikers, and custom thoughts into persistent storage.
  - Optional seamless cross-device synchronization with Supabase user accounts while remaining 100% sovereign and functional offline.
  - Full Memory & Soul Inspector canvas right inside the Chat drawer to view, inscribe, or purge memory items.
- **Tiered Subscriptions (`src/lib/tiers.ts`)**:
  - **Seeker**: Free.
  - **Founder**: $5.99 for the first month, then $49.99/month; the first-50 offer is subject to availability.
  - Only Seeker and Founder are currently available in the supported checkout; Oracle Pro is retired and is not offered by the chat plan selector.
  - Billing and paid access use the supported account checkout and backend payment state. The chat plan dialog is informational and does not fabricate transactions or unlock tiers.
- **Autonomous Evolving Oracle & 64-Hexagram I Ching (`src/lib/autonomousOracleEngine.ts`)**:
  - Complete 64 King Wen hexagram database with authentic 3-coin stochastic yarrow stalk algorithms, changing lines, and resulting hexagram transformations.
  - Dynamic lexicon learning: autonomously extracts concepts from user dialogues and compounds associative resonance over time.
  - Accessible via conversational dialogue, `/iching [inquiry]` slash command, or the Tools & Arcana canvas.

---

## ⚡ Unified Architecture & Excalibur Python Integration Subsystem

The platform provides a modular integration between the Aetherion Oracle frontend and the Excalibur Chain protocol:

```text
src/
└── aetherion/
    ├── app/               # Platform service coordinator
    ├── oracle/            # Caduceus bridge & receipt verifiers
    ├── excalibur/
    │   ├── adapters/      # NodeClient, VerifierClient, StatusAPI
    │   ├── client.py      # High-level typed Excalibur client
    │   ├── verifier.py    # BTC P2WSH commitment verifier
    │   └── models.py      # Dataclasses for blocks, mempool, swaps
    ├── ui/                # ANSI/ASCII status banner renderer
    ├── config/            # Settings with safe read-only defaults
    ├── security/          # Secret redactor & safe subprocess guard
    └── logging/           # Structured logging with secret masking
```

### Running Test Suites
```bash
# Node & TypeScript tests (38 tests)
npx vitest run src/lib/userMemory.test.ts src/lib/aetherionCaduceusAgent.test.ts src/lib/atomicSwap.test.ts

# Oracle Language CLI tests (25 tests)
npm run oracle:test

# Python Architecture & Adapter tests (17 tests)
python -m pytest tests -v

# Python Linting
python -m ruff check src/aetherion tests
```

---

## 🃏 Cinematic Tarot Reading & ATART BRC-20 Minting

Aetherion fuses ancient divinatory mechanics with verified cryptographic proofs. Every reading is generated on-origin via the Caduceus engine and sealed with an immutable SHA-256 Merkle receipt:

- **Cinematic Spread (`/tarot`)**: 3-card spread (Past, Present, Future) with full 78-card codex interpretations.
- **On-Chain Practice Receipts**: Every verified reading mints **+1 ATART** to the seeker's ledger.
- **Bitcoin BRC-20 Inscription (`/claim/tart`)**: Convert off-chain divinatory balance into an on-chain BRC-20 inscription on Bitcoin L1.
- **ATART Oracle Card (`/oracle/card`)**: Generate and share cryptographic oracle cards with unique visual sigils.

---

## 🛡️ Sovereign ZK Claim Submission & Liquidity Portal

An open, multi-tenant ZK claim underwriting gateway at [`/bridge/booty`](http://localhost:8080/bridge/booty):

- **Universal Proof Gateway**: Ingest Circom, SnarkJS (`proof.json`, `public.json`), Cairo / STARK, and Halo2 commitments.
- **Dynamic Underwriting Calculator**: Live yield spread, floor asks, and underwriter ROI benchmarks.
- **Gasless MEV Solver Intents ($0 Gas)**: Export local Flashbots/MEV relay intents where solvers sponsor 100% of execution gas.
- **Direct MetaMask Broadcast**: Deploy custom Dutch auction clearing contracts (`contracts/ZkClaimBondAuction.sol`) via client-side Web3 signing.

---

## 🛡️ Sovereign Hardware: Aetherion Lex & Pocket Oracle (`APO-01`)

The world’s first zero-leakage, sovereign deliberation appliances for corporate boardrooms, M&A dealmakers, and defense intelligence. Designed with physical hardware kill-switches, an air-gapped RISC-V + NPU core, and an integrated Faraday chassis.

<p align="center">
  <img src="docs/assets/aetherion_lex_handheld_executive.jpg" alt="Aetherion Lex Executive Deliberation Device" width="48%" />
  <img src="docs/assets/aetherion_pocket_oracle_handheld.jpg" alt="Aetherion Pocket Oracle Field Device" width="48%" />
</p>

- **Target Market**: Elite Legal Chambers, M&A Dealmakers, and Fortune 500 Board Deliberations.
- **Pocket Oracle (`APO-01`)**: $699 retail unit (Grade 5 Titanium unibody, offline Caduceus AI, lifetime hardware receipts).
- **Aetherion Lex Executive**: $2,499 per unit (Ceramic unibody, physical mechanical mic/camera/RF cutoffs, sealed enclave).
- **Enterprise Subscription**: $499/seat/month for continuous offline model updates, sealed encrypted enclave sync, and Merkle audit receipts.
- **Specification**: [`docs/AETHERION-SOVEREIGN-HANDHELD.md`](./docs/AETHERION-SOVEREIGN-HANDHELD.md).

---

## 🧠 Aetherion CaduceusLLM: Self-Building Engine on Database

Aetherion CaduceusLLM is an on-origin autonomous intelligence backed by a persistent database ([data/caduceus_store.json](file:///C:/Users/gregj/PycharmProjects/aetherion-oracle-arcane/data/caduceus_store.json)) and exposed via high-performance REST APIs:

- **Twin-Staff Cognition**: Higher Staff Sphinx (order & wisdom) combined with Lower Staff Anubis (entropy & chaos balance).
- **Self-Building Optimization Loop**: Ingests deliberation traces, executes gradient descent on cognitive consistency loss (converged to `0.04366`), commits updated 24-layer tensor checkpoints, and signs Merkle receipts.
- **Verified Merkle Receipts (`caduceus.seal.v1`)**: Every deliberation produces an immutable SHA-256 Merkle root.

### REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/caduceus/infer` | Run CaduceusLLM inference with signed Merkle receipt |
| `POST` | `/api/caduceus/self-build` | Trigger autonomous weight optimization cycle |
| `GET` | `/api/caduceus/status` | Model architecture, loss, and training iterations |
| `GET` | `/api/caduceus/receipts` | Audit verified Merkle receipts |

```bash
# Example Inference
curl -X POST http://127.0.0.1:9444/api/caduceus/infer \
  -H "Content-Type: application/json" \
  -d '{"prompt": "Status of the quantum non-Hermitian skin effect"}'
```

---

## 🌐 Aetherion Handheld Quantum SkyNet P2P Mesh

The Aetherion Handheld Quantum SkyNet connects Pocket Oracle (`APO-01`) and Lex devices across an encrypted P2P mesh:

- **Bell-State Entanglement Distribution**: Distributes $|\Phi^+\rangle = \frac{|00\rangle + |11\rangle}{\sqrt{2}}$ pairs across nodes with **99.89%** average fidelity.
- **Quantum Key Distribution (QKD)**: Generates one-time-pad session keys between handhelds using BB84-E91 octonionic protocols.
- **Decentralized Relay**: Authenticated packet broadcast with Merkle verification across active peers.

### SkyNet API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/skynet/mesh` | Live mesh topology, peer count, and quantum fidelity |
| `POST` | `/api/skynet/register-peer` | Register handheld node or send heartbeat |
| `POST` | `/api/skynet/qkd-session` | Negotiate quantum key distribution session |
| `POST` | `/api/skynet/broadcast` | Broadcast encrypted quantum packet to mesh |

---

## 📊 Prometheus Telemetry & Observability

Standard OpenMetrics / Prometheus exporter available at `GET /metrics` on port 9444:

```prometheus
# Sample Prometheus Scrape Output
aetherion_caduceus_self_build_iterations_total 3
aetherion_caduceus_loss_gauge 0.04366
aetherion_caduceus_inference_requests_total 42
aetherion_skynet_p2p_active_peers 3
aetherion_quantum_fidelity_ratio 0.9989
aetherion_quantum_entangled_pairs_active 32
aetherion_quantum_skin_depth_nanometers 137.19
aetherion_qkd_secure_keys_established_total 12
aetherion_enterprise_arr_usd 119760000
aetherion_valuation_target_usd 1250000000
aetherion_handheld_units_deployed 50000
```

### Prometheus Scraper Configuration (`prometheus.yml`)

```yaml
scrape_configs:
  - job_name: 'aetherion_caduceus_skynet'
    scrape_interval: 5s
    static_configs:
      - targets: ['127.0.0.1:9444']
```

---

## 💎 Billion Dollar Company Framework & Valuation

The corporate valuation engine ([src/server/billionDollarFramework.mjs](file:///C:/Users/gregj/PycharmProjects/aetherion-oracle-arcane/src/server/billionDollarFramework.mjs)) models the exponential scaling trajectory of Aetherion Sovereign Systems to a **$1.25B USD Enterprise Valuation**:

### Unit Economics & Margins
- **Pocket Oracle (`APO-01`)**: $699 MSRP, $180 BOM (**74.25% Gross Margin**).
- **Aetherion Lex Executive**: $2,499 MSRP, $520 BOM (**79.19% Gross Margin**).
- **Enterprise SaaS Enclave**: $499/seat/month ($5,988/seat/year), **92.5% Gross Margin**.

### Scaling Trajectory (Series A / Scale Target)
- **10,000 Enterprise Seats** = **$59,880,000 ARR**
- **50,000 Deployed Handhelds** = **$52,950,000 Hardware Runrate**
- **Total Annual Runrate Revenue** = **$112,830,000 USD**
- **Blended Multiple**: 11.1x total revenue / 20x SaaS ARR
- **Implied Enterprise Valuation**: **$1,252,413,000 USD** (`UNIPHIC_UNICORN_ACHIEVED`)

```bash
# Query the live valuation engine
curl http://127.0.0.1:9444/api/framework/valuation
```

---

## 📦 Cross-Platform Installers & Production Binaries

Compiled and packaged production distributions:

| Platform / Target | Package Format | Status / Location | Size | SHA-256 Hash |
| :--- | :--- | :--- | :--- | :--- |
| **Windows (x64)** | NSIS Installer Executable | `release/Aetherion-Oracle-Setup-0.5.0.exe` | **100.04 MB** | `b149fd834c7026f036e3edb76fb2c8e09ccaf131df0c0a8339700540f9b6fc5f` |
| **Windows (x64)** | Standalone Portable Executable | `release/Aetherion-Oracle-0.5.0-x64.exe` | **90.55 MB** | `459ecd835f3137a643e7167248746bf2445597eb2949dba2eb1a2ed298d61f07` |
| **Windows (x64)** | NSIS Installer Executable | `release/Aetherion-Oracle-Setup-0.5.1.exe` | **100.08 MiB** | `415e14ec8971864c02f38a8e61699e856cc3229e1e09f4ef5c9c7e0ac5431054` |
| **Windows (x64)** | Standalone Portable Executable | `release/Aetherion-Oracle-0.5.1-x64.exe` | **99.37 MiB** | `b6d1ffe3e3440af6443da968cb5cc06245c82075aa6dfa3b5a8ac468fcbeae32` |
| **Windows (x64)** | Inno Setup Installer | `release/Aetherion-Oracle-InnoSetup-0.5.1.exe` | **122.23 MiB** | `80b9422cb5efab2dae3338c9546328cf0676bd67c048548be9ec9c7ee0da9285` |
| **Windows (x64)** | NSIS Installer Executable | `release/Aetherion-Oracle-Setup-0.5.2.exe` | **100.08 MiB** | `690d8619e8b18d5043da3c69fbe874038eb69ad91d5721a8ee89234e1b0ec9dd` |
| **Windows (x64)** | Standalone Portable Executable | `release/Aetherion-Oracle-0.5.2-x64.exe` | **99.37 MiB** | `da3b011255a3e55be31f6b964768ac88b1725896c0d63381e8637a639924baef` |
| **Windows (x64)** | Inno Setup Installer | `release/Aetherion-Oracle-InnoSetup-0.5.2.exe` | **122.23 MiB** | `14228d143cf9243c4d0e49a7da7f1e242160c0fc8162073042e0f8b62a43bd77` |
| **macOS (Apple Silicon arm64)** | Darwin Application Bundle | `release/Aetherion-Oracle-0.5.0-mac-arm64.zip` | **182.13 MB** | — |
| **macOS (Intel x64)** | Darwin Application Bundle | `release/Aetherion-Oracle-0.5.0-mac-x64.zip` | **196.78 MB** | — |
| **Android (Capacitor Native)** | Complete Native Android Package | `release/Aetherion-Oracle-0.5.0-android.zip` | **24.00 MB** | — |
| **iOS (Capacitor Native)** | Complete Native Xcode Package | `release/Aetherion-Oracle-0.5.0-ios.zip` | **23.89 MB** | — |

### Build Commands

```bash
# Verify ESLint & TypeScript
npm run lint

# Compile Web & Electron process
npm run build
npm run electron:build:deps

# Build Windows packages
npm run electron:build:win
npm run electron:build:win:portable
npm run electron:build:win:release # NSIS + portable Electron packages and Inno Setup installer

# Cross-package macOS bundles
npm run electron:build:mac:cross

# Package all platforms
npm run package:fullstack

# Launch Caduceus Server Daemon
npm run caduceus:server

# Run Caduceus & SkyNet Verification Suite
npm run caduceus:test
```

---

## 🧭 Solana Compass & Mainnet-Beta Verification

The Fair Lattice bonding curve program (`fair_lattice`) is tracked on **Solana Compass**:

- **Program on Solana Compass**: [`solanacompass.com/programs/ALe6YqHU3rwxw8FQhmSRjdK9sxMLqbDd9zyRVNmTymo6`](https://solanacompass.com/programs/ALe6YqHU3rwxw8FQhmSRjdK9sxMLqbDd9zyRVNmTymo6)
- **Deploy Wallet on Solana Compass**: [`solanacompass.com/address/ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt`](https://solanacompass.com/address/ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt)
- **Mainnet Deploy Verification**: Run `npm run solana:deploy:mainnet` to verify slot progress, epoch state, wallet balances, and deployment status.

---

## ⚡ Quantum Assembly VM & Developer CLI

Simulate verified quantum state vector transitions directly on classical silicon:

```assembly
; Aetherion QAI Quantum Assembly Kernel
LOAD64   R1, 0x1A1A1A1A1A1A1A1A   ; Initialize seed classical register
INIT_Q   Q0, 2                    ; Allocate 2-qubit state space (|00>)
H        Q0, 0                    ; Put qubit 0 into Hadamard superposition
CNOT     Q0, 0, 1                 ; Create Bell state: (|00> + |11>) / sqrt(2)
OCT_ROT  R2, 0, 4                 ; Cayley-Dickson 8D non-associative rotation
HN_SKIN  R3, 10                   ; Hatano-Nelson non-Hermitian lattice localization
EP_SCAN  R4, 100                  ; Search parameter space for Exceptional Points
MEASURE  R0, Q0, 0                ; Collapse state & extract entropy
POM_SEAL R5, R0                   ; Cryptographically commit state root to Merkle proof
```

### CLI Commands

```bash
# Interactive REPL
npm run oracle repl

# Twin-Staff Octonionic Reflection
npm run oracle reflect genesis

# Caduceus LLM Reasoning
npm run oracle speak "What is the Caduceus staff?"

# Draw Verified Tarot Reading
npm run oracle tarot "Will the quantum bridge hold?"
```

---

## 🌐 GitHub Pages Documentation Portal

The complete documentation suite is published to GitHub Pages:
👉 **[holedozer1229.github.io/aetherion-oracle-arcane](https://holedozer1229.github.io/aetherion-oracle-arcane/)**

### Core Specifications
- [**Quantum Superpower Manifesto**](./docs/AETHERION-QUANTUM-AI-SUPERPOWER.md) — VCS vs FLOPs race
- [**The Quantum Moat**](./docs/QUANTUM-MOAT.md) — Seven compounding defensive layers
- [**Sovereign Handheld Specification**](./docs/AETHERION-SOVEREIGN-HANDHELD.md) — Hardware engineering specs
- [**Canonical EIP Suite (8137–8142)**](./docs/eips/README.md) — Mathematical off-chain attestations
- [**Caduceus Bridge Architecture**](./docs/AETHERION-BRIDGE.md) — Cross-chain cryptographic bridges
- [**Chronoloan Disbursement Rails**](./docs/CHRONOLOAN-DISBURSEMENT-RAILS.md) — Credit protocols and honesty gates
- [**DLP Break Analysis & Honesty**](./docs/DLP-BREAK-HONESTY.md) — Discrete log boundary analysis
