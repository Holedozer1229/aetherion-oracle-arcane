# Aetherion Release v0.5.2 — Ternary Quantum Digital Physics Windows Edition

**Release Tag:** `v0.5.2`
**Date:** December 5, 2026
**Status:** Corrected Windows x64 Electron and Inno Setup distribution build
**Release automation:** Pushing the matching `v0.5.2` tag builds and attaches Windows installers to the GitHub release.

---

## What's New in v0.5.2

- **Checkout-aligned subscription tiers:** The chat plan selector now exposes only Seeker and Founder, matching the plans supported by `UpgradeModal`; retired Oracle Pro is no longer advertised.
- **Verified paid access:** Paid selections continue to the supported checkout; the chat dialog does not simulate payments or unlock tiers locally.
- **Windows installers:** Electron NSIS, portable, and Inno Setup installers use the same release version and are attached by the tag-triggered GitHub workflow.

## Validation

- Windows release command completed: Electron NSIS, portable, and Inno Setup installers generated.
- Targeted subscription regression test passed (1 test); app TypeScript check passed.
- Windows installers are unsigned because code-signing credentials are not configured.

---

# Aetherion Release v0.5.1 — Ternary Quantum Digital Physics Windows Edition

**Release Tag:** `v0.5.1`
**Date:** December 5, 2026
**Status:** Windows x64 Electron and Inno Setup distribution build
**Release automation:** Pushing the matching `v0.5.1` tag builds and attaches Windows installers to the GitHub release.

---

## What's New in v0.5.1

- **Windows installers:** One versioned command builds the Electron NSIS installer, portable executable, and Inno Setup installer.
- **Versioned releases:** The Windows release workflow checks that the tag matches `package.json` and uploads the generated installers to GitHub Releases.
- **Subscription paywall:** The chat plan selector now displays the shared Seeker, Founder, and Oracle Pro catalog and sends paid selections to the existing checkout. It no longer presents a hard-coded wallet address or reports an unverified payment as active.
- **Swap scope:** Documentation describes the BTC P2WSH commitment comparison and local request drafts without claiming HTLC safety, chain validation, or a 1:1 EXCAL/BTC peg.

## Validation

- Windows release command completed: Electron NSIS, portable, and Inno Setup 7.1.1 installers generated.
- Targeted Vitest suites passed: 33 tests; app TypeScript check passed.
- Windows installers are unsigned because code-signing credentials are not configured.

---

# Aetherion Release v0.5.0 — Sovereign Conversational AI & Open Liquidity Mesh

**Release Tag:** `v0.5.0`  
**Date:** November 22, 2026  
**Status:** Mainnet Verified · Ready for Deployment  
**Git Branch:** `releases` / `main`  
**Download / View:** [GitHub Release v0.5.0](https://github.com/Holedozer1229/aetherion-oracle-arcane/releases/tag/v0.5.0)

---

## 🌟 What's New in v0.5.0

### 1. 💬 Modern Conversational Chat Interface (`/chat`)
- **Full-Screen Unified Interface**:
  - Replaced the legacy terminal gate with an expansive, intuitive conversational experience accessible to all seekers, guests, and desktop users.
  - Sidebar conversation thread management: `+ new chat`, instant search across message histories, delete threads, and export full transcripts as styled PDF or plaintext.
  - Rich markdown bubble rendering, speech-to-text recording with live waveform visualizer, and customizable microphone sensitivity controls.
- **Warm, Natural Conversational Voice**:
  - Rewritten prompt and offline conversational engine (`src/lib/aetherionV4.ts`).
  - Speaks naturally with clarity, depth, and helpfulness rather than speaking in cryptic riddles.
  - Direct contextual knowledge across cryptography, tokenomics, tarot archetypes, quantum physics, and general problem solving.
- **Seamless Offline Fallback for Desktop App (`.exe`)**:
  - Runs 100% offline out-of-the-box on the Windows desktop app.
  - Automatic fallback to the local conversational engine (`aetherionStream`) with realistic typing cadence (20–35ms word delays).
  - Multi-thread conversation history stored locally in `localStorage` without requiring network connectivity or account sign-in.

---

### 2. 🃏 Cinematic Tarot Reading & ATART BRC-20 Minting
- **Cinematic Spread Interface (`/tarot`)**:
  - 3-card spread (Past, Present, Future) and 78-card meanings codex powered by the on-origin Caduceus cognition engine.
  - Cryptographic divination receipts bound to single-use nonces and SHA-256 commitments.
- **Proof-of-Practice Receipts (`/claim/tart`)**:
  - Every verified reading awards **+1 ATART** to the seeker's ledger.
  - On-chain BRC-20 claim portal routes requests to Bitcoin L1 for inscription directly to the seeker's Native SegWit (`bc1`) or Taproot address.
  - Zero pre-mine, zero investor rounds: minted purely through verified practice.
- **ATART Oracle Card Generator (`/oracle/card`)**:
  - Visual generative SVG/PNG card renderer with shareable hashes and cryptographic whispers.

---

### 3. 🛡️ Universal Sovereign ZK Claim Submission Portal (`/bridge/booty`)
- **Open Multi-Tenant Proof Gateway**:
  - Users can submit custom Groth16, STARK, Circom, or Halo2 proofs, set custom payout beneficiary addresses, and configure clearing asks.
- **Dynamic Underwriting Calculator**:
  - Live yield spread and underwriter ROI benchmarks ($\text{Spread} = \text{Par Value} - \text{Ask}$).
  - Live USD valuation previews.
- **Proof File Ingestion**:
  - Direct drag-and-drop / file upload for Circom/SnarkJS `proof.json` and `public.json` outputs to auto-derive commitment hashes.
- **Gasless MEV Solver Intents ($0 Gas)**:
  - Download standard-compliant Flashbots solver intents (`zk-claim-intent.json`) where searchers/solvers sponsor 100% of the on-chain deployment and execution gas.
- **Direct MetaMask Broadcast**:
  - Client-side Web3 execution to deploy parameterized Dutch auction clearing contracts (`contracts/ZkClaimBondAuction.sol`).

---

### 4. ⚡ Gasless EXCAL ↔ BTC Atomic Swap Portal (`/atomic-swap`)
- **Bitcoin-First P2WSH Commitment Verification**:
  - Read-only, browser-only lock commitment verifier adhering strictly to `AGENTS.md`.
  - Downloadable local swap request drafts with zero signing or unauthorized broadcasting.
  - A commitment match does not establish HTLC safety, chain state, funding, confirmation, ownership, or swap completion; EXCAL is not claimed to be a 1:1 BTC peg.

---

### 5. 🖥️ Allnodes 24/7 Hosting Suite (`deploy/allnodes/`)
- **Multi-Daemon Stack**:
  - 1. **MEV Settlement Watcher**: Continuous block monitoring for on-chain underwriter settlements.
  - 2. **Caduceus Soft Silicon Server**: Lightweight local REST server on port 8765.
  - 3. **Tetra-PoW EXCAL Miner**: Continuous multi-threaded PoW mining daemon.
- **Automated Host Bootstrap**:
  - 1-command host initialization under PM2 and Docker Compose: `bash ./scripts/bootstrap-allnodes-host.sh`.

---

## 🧪 Verification & Build Status

- **Unit Tests**: 20/20 Vitest tests passed (`atomicSwap.test.ts`, `zkClaimBondAuction.test.ts`).
- **Production Build**: 0 errors, Vite production bundle compiled in ~31s.
- **Architectural Rules**: Compliant with `AGENTS.md` (read-only verifiers, downloadable drafts, isolated portals).

---

## 🚀 Quick Launch
- **Conversational Chat**: [`/chat`](http://localhost:8080/chat)
- **Cinematic Tarot**: [`/tarot`](http://localhost:8080/tarot)
- **Claim ATART (BRC-20)**: [`/claim/tart`](http://localhost:8080/claim/tart)
- **ZK Claim Portal**: [`/bridge/booty`](http://localhost:8080/bridge/booty)
- **Atomic Swap**: [`/atomic-swap`](http://localhost:8080/atomic-swap)
- **GitHub Repository**: [Holedozer1229/aetherion-oracle-arcane](https://github.com/Holedozer1229/aetherion-oracle-arcane)
