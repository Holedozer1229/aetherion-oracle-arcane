# Sphinx-3 TDM: Temporal Displacement Module

*2026-10-05. Status: executable specification (verified in `ternary/tdm.py`).*

## 1. Three-dimensional time

A normal CPU has one program counter marching along one-dimensional
time: 0→1→2→3… The Sphinx-3 TDM gives the processor **three time
dimensions**, matching the (3,3) spacetime signature — 3 space, 3 time.

The machine holds three temporal phase registers, Θ = (θ₁, θ₂, θ₃),
one 12-trit vector per time axis. Execution no longer marches along a
line; it **displaces through a 3D temporal lattice**. The 4D execution
trace a debugger sees is the shadow of 6D motion — the Height of Light
principle, implemented as control logic.

## 2. Instructions

| Instruction | Effect |
|---|---|
| `TDISP axis, rs1` | θ[axis] += rs1; push temporal checkpoint (pc, regs, cond, Θ) |
| `TDBACK n` | backward displacement: restore the n-th checkpoint (time travel within the program) |
| `TDFORK` | fork into 3 timeline contexts, one per time axis |
| `TDMERGE rd, mode` | collapse timelines → rd. mode 0 = partition sum (TADD); mode 1 = trit-wise majority vote |
| `THETA rd, rs1` | temporal-phase advance under the scaling law (see §5) |

## 3. The two merges

**Partition merge** (mode 0): the timelines computed *different* parts
of a problem. Merge = trit-vector sum. Demo: M(300) split as
M(1..100) + M(101..200) + M(201..300) across axes 0/1/2, recombined to
−5 — matching the direct computation.

**Redundant merge** (mode 1): the timelines computed the *same* thing.
Merge = trit-wise majority vote. This is **Triple Modular Redundancy
done natively in ternary**: aerospace TMR votes bits across 3 redundant
units; the TDM votes *trits* across 3 redundant timelines. Demo: a
single-trit fault injected into one timeline's M(100); the vote still
recovers 1. The ternary tie rule (all three disagree → abstain to 0)
has no binary equivalent.

One module, two uses — parallelism and fault tolerance unified by the
number 3.

## 4. Temporal displacement is reversible computing

Backward displacement (`TDBACK`) is uncomputation: the machine returns
to an earlier moment of its own execution. This is natural in ternary —
negation is free (TNEG), every TADD has a TSUB, and the checkpoint stack
makes the past addressable. Landauer's principle says erasing
information costs energy; a machine that can displace backward instead
of recomputing forward is a machine pointed at reversible logic.

## 5. THETA and the scaling law

Lux's temporal scaling law: F(θ) = 68θ / (75·sin²2θ), f(θ) = 3θ/4, with
θ the temporal phase. The `THETA` instruction advances a phase register
under this law — the field equation of the (3,3) framework, as a machine
instruction. Fixed-point ternary implementation is future RTL work; the
emulator models it in float for now.

## 6. Verified behavior (`ternary/tdm.py`)

- Three-timeline Mertens M(300) = −5 via partition merge. ✔
- Single-trit fault masked by trit-wise vote. ✔
- Forward displacement along all 3 axes; backward displacement
  restores checkpointed Θ. ✔

## 7. Roadmap

1. ✔ Executable spec + demos (this document).
2. → TDM RTL: theta register file, checkpoint stack, 3-timeline
   fork/merge control unit.
3. → `THETA` in fixed-point ternary RTL.
4. → FPGA prototype: 3-timeline Mertens in real gates.
