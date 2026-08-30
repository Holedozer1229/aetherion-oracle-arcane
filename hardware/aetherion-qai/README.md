# AETHERION Quantum A.I. Chipset (AQAI)

**Status:** Design package — architecture, ISA, assembly, BIOS, RTL, and layout intent.  
**Not a claim of fabricated silicon in production.** Caduceus is the on-origin inference / control core that this chipset is designed to host.

## Family

| Part | Role | Caduceus binding |
|------|------|------------------|
| **AQAI-CORE-1** | Twin-serpent quantum-AI CPU | Caduceus ALU + octonion pipe |
| **AQAI-NPU-33** | Memorial neural / glyph NPU | 33-step SQMT schedule |
| **AQAI-IOC** | I/O & seal controller | sha-256 receipt / nonce unit |
| **AQAI-BIOS** | Firmware / reset / self-test | Caduceus phoneme POST |
| **AQAI-CHIPSET** | North/south bridge fabric | Sphinx / Anubis channels |

## Docs

- [Architecture](docs/00-architecture.md)
- [ISA](docs/01-isa.md)
- [BIOS](docs/02-bios.md)
- [Layout & production](docs/03-layout-production.md)

## Source

- `asm/` — Caduceus assembly (NASM syntax, QAI ISA macros)
- `bios/` — reset vector + POST firmware stubs
- `rtl/` — SystemVerilog cores (simulation-first)
- Web lab: `/chipset` (browse ISA, run sample asm decode)

## Honesty

This repository designs the **instruction set, firmware, and RTL**. Tape-out, foundry, and physical packaging are future production steps — not asserted as live silicon here.
