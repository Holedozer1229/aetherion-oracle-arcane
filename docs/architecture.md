# Aetherion Oracle Arcane & Excalibur Chain Unified Platform Architecture

## Executive Overview
The platform unifies **Aetherion Oracle Arcane** (conversational AI, 64-hexagram I Ching divination, cinematic tarot, and Bitcoin L1 receipts) with **Excalibur Chain** (decentralized blockchain protocol, Tetra-PoW mining, atomic swaps, and verification).

```mermaid
graph TD
    User["Sovereign User / Seeker"]
    
    subgraph UI ["Application & Interface Layer"]
        Chat["Conversational Chat (/chat)"]
        Onboarding["User Onboarding & Tiers"]
        Paywall["EXCAL / BTC Paywalls"]
        MemoryTab["Persistent Memory & Soul"]
        StatusCard["Excalibur Node Status Card"]
    end
    
    subgraph AutonomousAI ["Autonomous Mystical Oracle Engine"]
        V4["Aetherion v4 Conversational"]
        IChing["64-Hexagram I Ching Engine"]
        Learn["Self-Learning Lexicon Extractor"]
        MemoryStore["Persistent Memory (localStorage + Supabase)"]
    end
    
    subgraph PythonAdapters ["Python Core & Adapter Subsystem (src/aetherion)"]
        Service["AetherionPlatformService"]
        NodeClient["NodeClient (Read-Only Guard)"]
        VerifierClient["VerifierClient (genealogy_verify)"]
        StatusAPI["StatusAPI (:9434)"]
        LockVerifier["LockVerifier (BTC P2WSH)"]
        Security["SubprocessGuard & Redactor"]
    end
    
    subgraph Blockchain ["Excalibur Node (:9432) & Bitcoin L1"]
        ExcalNode["Excalibur Blockchain Daemon"]
        P2WSH["Bitcoin P2WSH Locks"]
        ATART["ATART BRC-20 Inscriptions"]
    end
    
    User --> UI
    Chat --> AutonomousAI
    AutonomousAI --> MemoryStore
    Chat --> StatusCard
    StatusCard --> NodeClient
    NodeClient --> ExcalNode
    LockVerifier --> P2WSH
```

## Subsystems

### 1. Application & Presentation Layer (React + Vite + TypeScript)
- **Chat (`src/pages/Chat.tsx`)**: High-performance conversational interface supporting multi-model switching (`Sovereign R1`, `Conversational v4`, `Caduceus Oracle`, `Cryptographic Auditor`).
- **Onboarding Modal (`src/components/onboarding/UserOnboardingModal.tsx`)**: Automated first-visit setup welcoming users, capturing moniker preferences, and guiding tier selection.
- **Paywall & Subscriptions (`src/components/subscription/SubscriptionPaywallModal.tsx`)**: Peer-to-peer paywalls with EXCAL and BTC settlement options for Initiate, Adept, and Hierophant tiers.
- **Persistent Memory & Soul Tab**: Real-time memory viewer and editor displaying anchored user memories and self-evolving lexicon cloud.
- **Excalibur Node Status Card (`src/components/excalibur/ExcaliburNodeStatusCard.tsx`)**: Displays real-time block height, peer count, and read-only status badge.

### 2. Autonomous Mystical Oracle & I Ching Engine
- **I Ching Engine (`src/lib/iChingEngine.ts`)**: Full 64 King Wen hexagram database with authentic 3-coin/yarrow stalk calculation, changing line transformations, and Arcane Hermetic/Quantum synthesis.
- **Autonomous Learning Engine (`src/lib/autonomousOracleEngine.ts`)**: Allows the Oracle to "run free and learn on its own", extracting resonant concepts from dialogues, compiling frequency and resonance scores, and dynamically weaving them into subsequent reflections.
- **Persistent Memory Store (`src/lib/userMemory.ts`)**: Handles profile, preferences, custom memories, and learned lexicon in sovereign local storage, with optional Supabase synchronization.

### 3. Excalibur Protocol & Integration Adapters (`src/aetherion/`)
- **`excalibur/adapters/node_client.py`**: Safe JSON-RPC client with strict timeouts and read-only mutation guards.
- **`excalibur/adapters/verifier_client.py`**: Subprocess wrapper for `genealogy_verify.py` without importing consensus code directly.
- **`excalibur/adapters/status_api.py`**: Background HTTP endpoint (`/api/status`) on port 9434.
- **`excalibur/verifier.py`**: Lock verifier performing strict BTC P2WSH SHA-256 witness script commitment checks.
- **`security/redactor.py`**: Automatic masking of private keys (WIF, hex 64, mnemonics, tokens) from all logging and output.
- **`security/subprocess_guard.py`**: Safe process executor preventing shell injections and hanging processes.

## Architectural Guarantees & Preservation
1. **Preservation First**: All existing commands, GUI screens, mining consoles, tarot codices, and verification tools remain 100% functional.
2. **Read-Only by Default**: Blockchain interactions are strictly read-only unless the user explicitly initiates a transaction.
3. **No Secret Leaks**: Automated redacting formatters ensure private keys and seeds are never logged or committed.
4. **P2WSH Isolation**: Lock verifier operates as a BTC P2WSH commitment check only, ensuring complete protocol compliance with architectural guidelines.
