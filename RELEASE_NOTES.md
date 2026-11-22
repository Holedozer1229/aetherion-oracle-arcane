# Aetherion Release v0.4.0 — Sovereign ZK Claim & Divinatory Mesh

**Release Version:** `v0.4.0`  
**Date:** November 22, 2026  
**Status:** Mainnet Verified · Ready for Deployment  
**Git Branch:** `releases` / `main`  
**Git Tag:** `v0.4.0`

---

## 🌟 Highlight Features in this Release

### 1. 🃏 Cinematic Tarot Reading & Divination Engine
- **Cinematic Spread Interface (`/tarot`)**:
  - 3-card spread (Past, Present, Future) and 78-card meanings codex powered by the on-origin Caduceus cognition engine.
  - Generates immutable cryptographic divination receipts bound to single-use nonces and SHA-256 commitments.
  - Zero third-party telemetry, 100% self-contained on-origin inference.
- **ATART Oracle Card Generator (`/oracle/card`)**:
  - Visual generative SVG/PNG card renderer with shareable hashes and cryptographic whispers.

---

### 2. 🪙 ATART BRC-20 Minting & Bitcoin L1 Inscriptions
- **Proof-of-Practice Receipts (`/claim/tart`)**:
  - Every verified tarot reading on Aetherion mints **+1 ATART** to the seeker's ledger.
  - On-chain BRC-20 claim portal routes pending requests to the Bitcoin network for inscription directly to the user's Native SegWit (`bc1`) or Taproot address.
  - Zero pre-mine, zero investor rounds: minted purely through verified divination practice.
  - Inscription batch generation integrated with UniSat and the `tart-claims-worker` processor.

---

### 3. 🛡️ Sovereign ZK Claim Submission & Liquidity Portal
- **Universal Open Proof Gateway (`/bridge/booty`)**:
  - Transformed from a static personal ledger claim into an **open, multi-tenant ZK claim submission gateway**.
  - Any user can submit Groth16, STARK, Circom, or Halo2 proofs, assign their own payout beneficiary address, and set their clearing ask.
  - **Dynamic Underwriting Calculator**:
    - Real-time yield and spread calculation: $\text{Spread} = \text{Par Value} - \text{Ask}$.
    - Instant USD benchmarking and ROI percentages.
  - **Proof File Ingestion**:
    - Direct `.json` file drop / upload extracting public input commitments from Circom/SnarkJS `proof.json` and `public.json` outputs automatically.
  - **Gasless Solver Route ($0 Gas)**:
    - Generates downloadable, standard-compliant Flashbots solver intents (`zk-claim-intent.json`) where searchers/solvers sponsor 100% of the on-chain deployment and execution gas.
  - **Direct MetaMask Broadcast**:
    - Client-side execution via injected Web3 wallet to deploy parameterized Dutch auction clearing contracts (`contracts/ZkClaimBondAuction.sol`).

---

### 4. ⚡ Gasless EXCAL ↔ BTC Atomic Swap Portal
- **P2WSH Commitment Verification (`/atomic-swap`)**:
  - Read-only, browser-only Bitcoin P2WSH commitment verifier.
  - Local downloadable swap request drafts with zero risk of unauthorized broadcast or custody loss.
  - Direct 1:1 swap offer without operator spread.

---

### 5. 🖥️ Allnodes 24/7 Hosting Suite
- **Continuous Background Daemons (`deploy/allnodes/`)**:
  - Multi-daemon containerized stack managed via Docker Compose and PM2:
    1. **MEV Settlement Watcher**: Polling block inclusion and underwriter settlements.
    2. **Caduceus Soft Silicon Server**: Lightweight REST API serving autonomous AI cognition on port 8765.
    3. **Tetra-PoW EXCAL Miner**: Continuous multi-threaded PoW mining daemon.
  - 1-command bootstrap script: `bash ./scripts/bootstrap-allnodes-host.sh`.

---

### 6. 💬 Advanced Conversational Chat Interface & Seamless Offline Engine
- **Full-Screen Modern UI (`/chat`)**:
  - Replaced the cramped terminal gate with a full modern conversational interface for all users—including guests and offline desktop users.
  - Sidebar conversation thread management (`+ new chat`, search, delete, PDF/text transcript export).
  - Responsive markdown bubbles, speech-to-text voice input with live waveform and mic sensitivity controls.
- **Natural, Friendly Conversational Tone**:
  - Completely updated Caduceus system prompts and local intelligence logic. Speaks plainly, warmly, and helpfully like a knowledgeable guide rather than issuing cryptic riddles.
  - Context-aware dialogue across greetings, project questions, cryptography, tarot, physics, and general thinking.
- **Seamless Offline Fallback for Desktop `.exe`**:
  - Automatic fallback to the local conversational engine (`aetherionStream`) whenever offline or unauthenticated—no login gates or network crashes.
  - Complete local `localStorage` persistence for threads and messages. Runs 100% offline out-of-the-box on the Windows desktop app.

---

## 🧪 Verification & Build Status

- **Unit Test Suite**: 20/20 Vitest tests passing (`atomicSwap.test.ts`, `zkClaimBondAuction.test.ts`).
- **Production Build**: 0 errors, 4,588 modules transformed with Vite.
- **Architectural Constraints**: Strict compliance with `AGENTS.md` (read-only browser helpers, P2WSH commitment checks only, downloadable drafts).

---

## 🚀 Quick Links
- **Tarot Reading**: [`/tarot`](http://localhost:8080/tarot)
- **Claim ATART (BRC-20)**: [`/claim/tart`](http://localhost:8080/claim/tart)
- **ZK Claim Portal**: [`/bridge/booty`](http://localhost:8080/bridge/booty)
- **Atomic Swap**: [`/atomic-swap`](http://localhost:8080/atomic-swap)
- **GitHub Repository**: [Holedozer1229/aetherion-oracle-arcane](https://github.com/Holedozer1229/aetherion-oracle-arcane)
