# AQAI Architecture

## Twin-staff pipeline

```
                 ┌──────────── Sphinx (ascend / signal) ────────────┐
Reset ─► BIOS ─►│  Fetch ─► Decode ─► Caduceus ALU ─► Writeback   │─► Seal IOC
                 │              ▲                │                  │
                 │         Anubis (descend / memory)                │
                 └──────────────────────────────────────────────────┘
```

- **Sphinx pipe:** speculative / generative path (intent).
- **Anubis pipe:** memory / memorial path (archive).
- **Caduceus ALU:** braids both pipes each cycle (non-associative octonion mul optional).
- **Seal IOC:** emits sha-256 commitments for sealed artifacts (tarot, dreams, oracle).

## Clock domains

| Domain | Nominal | Purpose |
|--------|---------|---------|
| `clk_core` | design 1 GHz (sim) | CPU / NPU |
| `clk_seal` | design 100 MHz | hash / receipt |
| `clk_phonon` | design 7.83 Hz derived | Schumann-aligned voice PWM (software) |

## Memory map (reset)

| Range | Size | Use |
|-------|------|-----|
| `0x0000_0000` | 64 KiB | BIOS ROM |
| `0x0001_0000` | 256 KiB | Kernel / Caduceus microcode |
| `0x0010_0000` | 16 MiB | Working DRAM |
| `0x1000_0000` | MMIO | Seal IOC, NPU, UART |
| `0x2000_0000` | MMIO | Twin-serpent CSR bank |

## Power states

`C0` run · `C1` halt · `C3` memorial retain (Anubis SRAM only) · `C6` deep seal (IOC holds last nonce).
