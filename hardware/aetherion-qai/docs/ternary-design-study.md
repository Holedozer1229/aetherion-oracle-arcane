# Aetherion Base-3: Ternary Logic Design Study

*2026-10-05. Status: design study, not a tapeout change. The Nov 4 shuttle
stays binary; this is the post-shuttle ternary track.*

## 1. Why ternary, why Aetherion

Three is already the load-bearing number across Lux's work: 3-of-5 FROST
quorums (Aethergate), triple-zero analysis (dBN/RH program), the (3,3)
spacetime signature, the Sphinx/Anubis/Aetherion triad. "Infinite threes is
the control point of each node" is the design principle; this document makes
it silicon.

The engineering case, independent of philosophy:

- **Balanced ternary (-1, 0, +1) has the cleanest negation in any positional
  system.** Negate by flipping every trit. No two's complement, no negative
  zero, no asymmetric range. Signed arithmetic falls out of the
  representation instead of being bolted on.
- **1 trit ≈ 1.585 bits.** A 12-trit word covers ±265,720 — roughly what 19
  bits cover — in 12 storage elements instead of 19.
- **Rounding = truncation.** In balanced ternary, dropping low trits rounds
  to nearest (no half-up bias). DSP and ML-quantization workloads get
  unbiased rounding for free.
- **Qutrit-native.** If the roadmap ever touches quantum (the Height of
  Light framework's "traveling quantum resource"), ternary classical logic
  is the natural classical companion to qutrits the way binary is to qubits.

Historical note: the Soviet Setun (1958, Brusentsov) was a working ternary
computer — 50 machines built, used for years. Ternary lost to binary on
manufacturing economics, not on logic.

## 2. Balanced ternary fundamentals

Digits: `-` (-1), `0` (0), `+` (+1). Value = Σ tᵢ·3ⁱ.

| Decimal | Ternary | Notes |
|---|---|---|
| 0 | `0` | single zero |
| 1 | `+` | |
| 2 | `+-` | 3 - 1 |
| 4 | `++` | 3 + 1 |
| 5 | `+--` | 9 - 3 - 1 |
| -5 | `-++` | flip every trit of `+--` |
| 13 | `+++` | 9 + 3 + 1 |
| 27 | `+000` | 3³ |

n trits cover the symmetric range ±(3ⁿ-1)/2. Negation: `-++-` → `+--+'.
Addition is digitwise with trit carries (-1, 0, +1); see `ternary/trit.py`
for a verified reference model (2000 randomized add tests, wraparound
semantics matching binary overflow).

Kleene three-valued gates: NOT(a) = -a, AND = min, OR = max. These extend
Boolean logic conservatively (they agree with AND/OR/NOT on {-1,+1}).

## 3. Honest hardware assessment

**What ternary needs physically:** three stable, distinguishable voltage
levels per wire (e.g. 0, Vdd/2, Vdd). Standard CMOS gives you two.

**On sky130 (the Nov 4 shuttle PDK):** true single-wire ternary is not
available. Multi-threshold-voltage devices, CNTFETs, and memristor-based
ternary cells are active research areas but are not in the sky130 PDK.
Any "ternary" on this shuttle is *ternary semantics on binary gates* —
each trit carried on 2 binary wires (00=-, 01=0, 10=+, 11=unused/invalid).

That sounds like a defeat; it isn't, for three reasons:

1. **The algorithmic wins survive.** Balanced-ternary negation, symmetric
   range, unbiased rounding, and dense encoding are properties of the
   *number system*, not the transistor. A ternary ALU built from binary
   gates still computes ternary semantics.
2. **The ISA is the product.** If the qai_core ISA speaks ternary
   (trit vectors as first-class operands), the microarchitecture can
   migrate to true ternary devices later without breaking software.
   This is exactly how the industry handled FPUs, vector units, etc.
3. **Density still wins at the register file.** 2 wires per trit is worse
   than 1.585 bits/trit of information — but the *programmer-visible*
   state is denser, and the invalid 4th code (11) becomes a free
   error-detection channel: any trit wire pair reading `11` is a fault,
   detectable in hardware at zero extra cost.

**True ternary devices (post-shuttle track):** CNTFET ternary (Stanford,
2019+), memristor-based 3-level cells, DG-MOSFET multi-Vt. Any of these
would let a future Aetherion die run one wire per trit. The ISA work done
now ports directly.

## 4. Concrete proposal: ternary ALU slice for qai_core

Do not redesign the chip. Add a **ternary execution lane** alongside the
existing binary ALU in `caduceus_alu.sv`'s successor:

- **Trit vector registers:** 12-trit words (±265,720 range), 2 binary wires
  per trit, `11` = fault trap (illegal-trap IRQ, consistent with the
  existing `illegal` trap philosophy — no silent passthroughs).
- **Instructions (new opcodes in the 9-opcode qai_core ISA):**
  - `TADD` / `TSUB` — trit-vector add/sub (wraparound, like binary)
  - `TNEG` — tritwise negation (single-cycle, the showpiece: negation is
    literally free in balanced ternary)
  - `TMUL` — shift-and-add trit multiply
  - `TCMP` — ternary compare → -/0/+ result trit (three-way branch in one
    instruction; binary needs two compares)
- **TCMP is the killer instruction.** A single compare yielding
  less/equal/greater maps directly onto three-way control flow — the
  "control point" of each node, in silicon.

Reference model: `ternary/trit.py` (verified). The RTL slice mirrors it
gate-for-gate; the Python is the executable spec.

## 5. Roadmap

1. **Now (design study):** this document + `trit.py` reference model. ✔
2. **Ternary ALU slice:** `rtl/ternary_alu.sv` — 12-trit TADD/TSUB/TNEG/TMUL/
   TCMP, co-simulated against `trit.py` via `rtl/tb/ternary_alu_tb.sv`
   (219/219 pass, iverilog). ✔
3. **Tapeout+1:** evaluate ternary register file density vs binary;
   prototype `TCMP`-driven control flow in firmware.
4. **Future silicon:** true single-wire ternary on CNTFET or multi-Vt
   process; ISA unchanged.

## 6. What this is not

- Not a change to the Nov 4 shuttle. That tapeout is binary and stays binary.
- Not a claim that ternary beats binary on transistors/mm² today. On
  sky130 CMOS it doesn't; the win is architectural (ISA, density of
  programmer-visible state, qutrit-readiness).
- Not a replacement for the SHA-256/ML-DSA lanes, which are binary
  algorithms and stay binary.

---

*Reference model: `ternary/trit.py` — run `python3 ternary/trit.py`.*
*Companion visual: `imagine_media/media-generation-infinite-threes-control-point-*.webp`*
