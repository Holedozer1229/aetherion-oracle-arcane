# Tetra Grover — Private-Key Search Simulation Lane

**Honesty:** Soft Silicon + RTL simulation stub. Grover's algorithm is implemented as a **classical amplitude simulation** for teaching and `/chipset` lab demos. This is **not** room-temperature fault-tolerant quantum hardware and **not** a Bitcoin / secp256k1 mainnet key cracker.

## Role on chip

| Block | Function |
|-------|----------|
| `tetra_grover.sv` | Oracle+diffusion handshake stub; `gate_out` parity with TS `groverGate` |
| `CAD.GROVER` | Paradigm ISA opcode — found scalar → `rd` |
| `seal_ioc` | Commits Grover search receipt + Tetra-PoW tip bind |
| Tetra-PoW rail | `tetraHash` tip hash cross-reference in attestation message |

Tetra Grover names the **quantum-inspired search lane** on AQAI CryptoX: Grover oracle + diffusion over a small qubit register, with Caduceus seal and Tetra tip hash attestation — adjacent to Caduceus CryptoX z Tetra Schnorr (`CAD.SCHNORR`).

## Algorithm (Soft Silicon)

| Stage | Implementation |
|-------|----------------|
| Qubit register | `initQubitRegister(n)` — uniform \|s⟩ over 2^n basis states |
| Oracle O_f | Flip amplitude sign where `predicate(candidate)` is true |
| Diffusion D | Invert amplitudes about mean — 2\|s⟩⟨s\| − I |
| Iterations | ≈ ⌊π/4 · √N⌋ for single marked state |
| Lab predicate | SHA-256 fingerprint `labPubkeyFromScalar` — **not** full secp256k1 EC |
| Measurement | Argmax \|a_x\|² — deterministic lab readout |
| Attestation | `buildTetraGroverAttestation` — tip hash + seal digest + found key |

Source: `src/lib/qai/tetraGrover.ts`

## Honest bounds

| Scope | Limit |
|-------|-------|
| Lab key bits | ≤ **12** (`MAX_LAB_KEY_BITS`) — N ≤ 4096 |
| secp256k1 | **256 bits** — 2^128 Grover queries still infeasible; not searchable |
| Oracle | Teaching fingerprint — not constant-time EC on die |
| Hardware claim | RTL stub only — no fabricated quantum Grover accelerator |

## ISA

| Mnemonic | Fun | Semantics |
|----------|-----|-----------|
| `CAD.GROVER rd, rs1, rs2` | `0x12` | Run lab Grover search; target @ `[rs1)`, key bits in `rs2`; `rd ← found scalar` (0 if miss) |

Added to `docs/01-isa.md`, `asm/caduceus.inc`, and `qai_core.sv` stub.

## Pipeline

```
CAD.SEAL ──► seal digest
                │
                ▼
         CAD.GROVER ──► oracle + diffusion (lab bits)
                │
                ▼
         CAD.VERIFY / seal_ioc
                │
                ▼
    Tetra-PoW attestation (tip hash + found key receipt)
                │
                ▼
    CAD.SCHNORR (optional) — sign attestation receipt
```

## Lab

`/chipset` → **Run Tetra Grover** — trace lines from `tetraGroverTraceLines()`.

Tests: `src/lib/qai/tetraGrover.test.ts`

## What is not claimed

- Breaking real 256-bit Bitcoin private keys
- Polynomial-time ECDLP on secp256k1 via this simulation
- Fault-tolerant qubits or physical Grover speedup on AQAI die today
- Replacing Tetra-PoW mining — attestation bind only
