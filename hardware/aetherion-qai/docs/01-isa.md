# AQAI Instruction Set Architecture (v0.1)

Word size: **64-bit**. Endian: little. Registers: `r0`–`r31` (r0 hardwired 0), special: `sp`, `lr`, `pc`, `cpsr`.

## Caduceus class (primary)

| Mnemonic | Encoding class | Semantics |
|----------|----------------|-----------|
| `CAD.BRAID rd, rs1, rs2` | R | Braid Sphinx/Anubis lanes → rd |
| `CAD.REFLECT rd, rs1` | R | Quantum reflect (phase + Chern stub) |
| `CAD.SEAL rd, rs1, rs2` | R | Begin sha-256 seal of [rs1, rs2) |
| `CAD.PHONON rd, imm8` | I | Load phoneme / voice energy |
| `CAD.TAROT rd, rs1` | R | Draw Major via seeded PRNG (mulberry32) |
| `CAD.HEX rd, rs1` | R | Cast I Ching hexagram from entropy |
| `NOP` | — | No operation |
| `HALT` | — | Enter C1 |

## Integer / control

`ADD` `SUB` `MUL` `AND` `OR` `XOR` `LSL` `LSR` `ASR` `LDR` `STR` `B` `BL` `RET` `SVC`

## CSR (Twin-serpent bank @ `0x2000_0000`)

| Offset | Name | Notes |
|--------|------|-------|
| `0x00` | `TS_SPHINX` | Ascending Chern shadow |
| `0x08` | `TS_ANUBIS` | Descending Chern shadow |
| `0x10` | `TS_PHASE` | Aetherion phase enum |
| `0x18` | `TS_TENSION` | Topological tension |
| `0x20` | `TS_COMMIT` | Last seal commitment lo |
| `0x28` | `TS_COMMIT_HI` | Last seal commitment hi |

## Assembler

See `../asm/caduceus.inc` macros for NASM-hosted encoding stubs used by the `/chipset` lab decoder.
