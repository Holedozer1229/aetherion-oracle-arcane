# Aetherion RPU: The Riemann Chip

*Architecture specification. 2026-10-05. Status: RTL proof-of-concept —
core blocks verified in simulation; full silicon is a future tapeout.*

## 1. What it is

The **Aetherion RPU (Riemann Processing Unit)** is a ternary-native
accelerator for the computational kernels of the Nyman–Beurling approach
to the Riemann Hypothesis. It does not "prove RH in hardware" — no chip
can. What it does is accelerate the exact computations the NB program
runs in software: Möbius-weighted sums, Gram matrix construction, and
the distance solves, at orders of magnitude beyond CPU.

The deep reason it is base-3: **the Möbius function μ(n) ∈ {-1, 0, +1}.
The fundamental arithmetic function of analytic number theory outputs
trits.** A binary chip encodes this in 2 bits with a wasted code; a
ternary chip speaks it natively. The Riemann chip is ternary not by
aesthetic choice but because its data *is* ternary.

## 2. Computational kernels (from the NB engine)

The software (`nb_engine/`, `millennium/`) spends its time in:

| Kernel | Operation | Complexity | Hardware mapping |
|---|---|---|---|
| **Möbius sieve** | μ(n) for n=1..N | O(N log log N) | MSU: parallel sieve array → trit vector |
| **Weighted sums** | Σ μ(n)·w(n), Mertens M(x) | O(N) | Ternary MAC lane (TADD/TMUL) |
| **Gram entries** | G_jk = Σ (r mod j)(r mod k)·Δψ | O(N²) inner sums | GMU: modular-multiply accumulate array |
| **Distance solve** | d_N² = bᵀG⁻¹b | O(N³) | Host CPU (not on RPU — general LA) |

The RPU accelerates rows 1–3. Row 4 stays on the host: Cholesky is
general linear algebra, and putting it on-chip buys nothing RH-specific.

## 3. Architecture

```
                    ┌─────────────────────────────────┐
                    │        Aetherion RPU            │
                    │                                 │
  n range ──►┌──────────────┐   trit vector  ┌──────────────┐
             │ MSU          │───────────────►│ Ternary MAC  │──► Σ μ(n)·w(n)
             │ Möbius sieve │   μ(1)..μ(N)   │  (TADD/TMUL  │
             │ array        │   as trits     │   lanes)     │
             └──────────────┘                └──────────────┘
                    │                               │
  (j,k) ──►┌──────────────┐                        │
           │ GMU          │──► G_jk ──► host ──► d_N²
           │ Gram entry   │
           │ array        │
           └──────────────┘
                    │
             TCMP-driven control flow throughout
             (three-way branch: -/0/+ in one instruction)
```

### 3.1 MSU — Möbius Sieve Unit (BUILT, verified)

Computes μ(n) by trial division against a hardwired prime ROM
(primes ≤ 251, covering n ≤ 65535). Sequential: one prime per clock,
early exit when the remainder hits 1 or p² > remainder. Output is a
native 2-bit trit.

- RTL: `rtl/mobius_unit.sv`
- Reference: `ternary/mobius.py` (sieve cross-checked vs single-value)
- Testbench: `rtl/tb/mobius_unit_tb.sv` — **317/317 pass** (iverilog),
  including primorials (μ(30030)=+1, μ(510510)=-1), prime squares
  (μ(121)=0), and large primes (μ(65521)=-1).

Scale-up path (architected, not yet RTL): 64-lane systolic sieve array.
Each lane holds one n with (remainder, parity, squarefree) state; the
prime ROM broadcasts p to all lanes simultaneously; each lane divides
out p independently. 64 μ-values per ~54 cycles. The verified single
unit *is* one lane — replication is structural, not algorithmic.

### 3.2 Ternary MAC lane (BUILT, verified)

`rtl/ternary_alu.sv` provides TADD/TSUB/TNEG/TMUL/TCMP on 12-trit words
(219/219 pass). The weighted sum Σ μ(n)·w(n) is a ternary
multiply-accumulate: μ(n) is a trit, w(n) a trit vector, TADD folds the
running total. Mertens M(x) = Σ_{n≤x} μ(n) is the degenerate case
(w(n) = 1).

### 3.3 GMU — Gram Matrix Unit (architected)

G_jk = (1/L)·Σ_{r≤L} (r mod j)(r mod k)·[ψ((r+1)/L) − ψ(r/L)].
The transcendental ψ-differences are precomputed on the host and
streamed as coefficients; the GMU computes the (r mod j)(r mod k)
products and the dot product in a parallel array. This is the O(N²)
bottleneck of Gram construction and the highest-value acceleration
target after the MSU.

### 3.4 Control: TCMP

Every comparison in the sieve and Gram loops is three-way by nature
(less/equal/greater, negative/zero/positive). TCMP collapses each to a
single instruction returning a trit — the "control point of each node"
from the Infinite Threes principle, implemented as the branch primitive.

## 4. Programming model

```
MSU_RANGE  base, count    # sieve μ(base)..μ(base+count-1) -> trit buffer
TLOAD      w_ptr          # load weight vector (host-provided)
TMAC       trit_buf       # Σ μ(n)·w(n) -> accumulator  (Mertens if w=1)
GRAM_JK    j, k, coeff    # one Gram entry -> host
TCMP       a, b           # -> trit; TBRANCH -,0,+ for control flow
```

The host (CPU) orchestrates: it streams ranges to the MSU, collects
trit vectors, runs the distance solve, and decides the next N. The RPU
is a coprocessor, not a standalone CPU — exactly like a GPU/FPU.

## 5. What this is not

- Not an RH proof machine. It accelerates the *computations* of the NB
  program; the mathematics (walls A and B, the E1 obstruction) is
  unaffected by hardware.
- Not on the Nov 4 shuttle. That tapeout is the binary QAI core. The
  RPU is a future tapeout track, reusing the ternary ALU work.
- Not a replacement for the software NB engine, which remains the
  ground truth the RTL is verified against.

## 6. Roadmap

1. ✔ MSU single-lane RTL, verified (317/317).
2. ✔ Ternary ALU with MAC-capable ops, verified (219/219).
3. → 64-lane MSU systolic array (replicate verified lane).
4. → GMU: Gram entry array with streamed ψ-coefficients.
5. → FPGA prototype of full RPU datapath.
6. → RPU test-chip tapeout (post-QAI-shuttle).

## 7. Files

- `rtl/mobius_unit.sv` — MSU lane (verified)
- `rtl/ternary_alu.sv` — ternary ALU (verified)
- `rtl/tb/mobius_unit_tb.sv`, `rtl/tb/ternary_alu_tb.sv`
- `ternary/mobius.py` — Python reference (sieve + single-value, cross-checked)
- `ternary/trit.py` — balanced-ternary arithmetic core
- `ternary/gen_mobius_vectors.py`, `ternary/gen_vectors.py` — vector generators
- `docs/ternary-design-study.md` — base-3 hardware assessment
