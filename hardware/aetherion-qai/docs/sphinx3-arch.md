# Sphinx-3: Full-Stack Ternary Processor Architecture

*2026-10-05. Status: executable specification (emulator verified).
Novelty: ternary through the entire stack — data, arithmetic, control
flow, and addressing — with three-way branching as the primitive and
number-theoretic instructions in hardware.*

## 1. The idea nobody built

Every computer ever mass-produced thinks in twos, even the ternary ones.
The Soviet Setun (1958) had ternary *logic* but conventional *control
flow*: its branches still decided between two outcomes. Modern ternary
research lives at the device and gate level.

Sphinx-3 is the first architecture that is ternary **through the whole
stack**:

| Layer | Binary convention | Sphinx-3 |
|---|---|---|
| Data | bits | trits (-1, 0, +1) |
| Arithmetic | two's complement | balanced ternary (negation is free) |
| **Control flow** | **2-way branch** | **3-way branch (BR3)** |
| Math instructions | none special | **MU: μ(n) in hardware** |
| Addressing | base-2 | base-3 |

The single most novel element: **BR3**. One instruction takes three
targets and jumps to the one selected by the condition trit (-/0/+).
Signed comparison is *inherently* three-state (less, equal, greater);
binary CPUs need two instructions to express what is one fact. Sphinx-3
expresses it in one. Every control point in the machine is a three-way
decision — "infinite threes is the control point of each node," as the
ISA.

## 2. ISA

12-trit words. 8 registers (R0 hardwired zero). One condition trit.

**Arithmetic** (verified in `rtl/ternary_alu.sv`, 219/219):
- `TADD rd, rs1, rs2` / `TSUB` / `TNEG` / `TMUL` — trit-vector ops
- `TADDI rd, rs1, imm` — add balanced-ternary immediate

**Control** (the novelty):
- `TCMP rs1, rs2` — cond ← sign(rs1 − rs2) ∈ {-1, 0, +1}
- `BR3 t_neg, t_zero, t_pos` — pc ← target selected by cond. **One
  instruction, three destinations.** There is no 2-way branch; every
  decision in the machine is three-way.

**Number theory** (verified in `rtl/mobius_unit.sv`, 317/317):
- `MU rd, rs1` — rd ← μ(rs1) as a trit vector. The Möbius function is
  the fundamental arithmetic function of RH; here it is one instruction.

**Memory** (base-3 addressed):
- `TLOAD rd, (rs1)` / `TSTORE rs1, (rs2)` — address is a trit vector,
  index = its integer value mod memory size
- `LI rd, imm` — load balanced-ternary immediate
- `HALT`

## 3. It runs: Mertens in pure ternary

`ternary/sphinx3.py` is the executable spec. It computes the Mertens
function M(x) = Σ_{n≤x} μ(n) — the summatory function at the heart of
RH (RH ⟺ M(x) = O(x^{1/2+ε})) — entirely in Sphinx-3 machine code:

```
M(10)   = -1  in    56 cycles
M(100)  =  1  in   506 cycles
M(1000) =  2  in  5006 cycles
```

The loop body is 5 instructions: MU (Möbius), TADD (accumulate),
TADDI (increment), TCMP + BR3 (three-way loop control). Data never
leaves ternary; control never leaves three-way branching.

## 4. Why this matters (beyond novelty)

1. **Fewer instructions for signed code.** Any loop bound, any sort
   comparison, any sign check is one TCMP+BR3 instead of compare +
   two conditional branches. Signed arithmetic is the common case;
   the ISA finally admits it.
2. **Möbius in hardware makes a new workload class practical.**
   Sieve-adjacent computations (Mertens, summatory totient, prime
   constellations via inclusion–exclusion) become coprocessor calls.
3. **The ISA is device-independent.** Today's emulator and the
   verified RTL use binary gates with ternary semantics; when
   single-wire ternary devices (CNTFET, multi-Vt) mature, the ISA
   ports unchanged — software written now runs then.

## 5. What it is not

- Not a claim that ternary beats binary on transistors/mm² today.
- Not an RH prover — it *computes* the functions RH is about, fast.
- Not a general-purpose CPU replacement; it is a number-theory
  coprocessor architecture (like a GPU is for graphics).

## 6. Roadmap

1. ✔ Executable spec + verified Mertens demo (this document).
2. ✔ Ternary ALU RTL (219/219) and Möbius unit RTL (317/317).
3. → BR3 control unit RTL + 3-target branch predictor study.
4. → Sphinx-3 assembler (text → machine code).
5. → FPGA prototype running the Mertens demo in real gates.
6. → Prime-constellation and summatory-totient demo programs.

## 7. Files

- `ternary/sphinx3.py` — emulator + Mertens demo (executable spec)
- `ternary/trit.py` — balanced-ternary arithmetic
- `ternary/mobius.py` — Möbius reference
- `rtl/ternary_alu.sv`, `rtl/mobius_unit.sv` — verified RTL blocks
- `docs/sphinx3-arch.md` — this document
