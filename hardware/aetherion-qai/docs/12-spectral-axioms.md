# AQAI Architecture Upgrade — Axioms 9–12
## Spectral Number Theory → Silicon

**Status:** Research-grade architectural extensions. These add to the existing
8 axioms; nothing is removed. Each axiom names the mathematical result it
derives from, the hardware primitive it proposes, and its honesty grade.

**Honesty grades:**
- [PROVED MATH] — the math is proved; the hardware mapping is a design hypothesis
- [NUMERICAL] — the math is numerically verified; hardware benefit is projected
- [SPECULATIVE] — both the math application and hardware benefit are exploratory

---

## Axiom 9: Spectral-native compute [PROVED MATH → design hypothesis]

**Mathematical source:**
- T1 (exact digamma Gram): G_jk computable exactly via ψ (digamma)
- T2 (diagonal slope, PROVED): G_kk/k → log(2π)−γ
- Mass-gap mode: smallest eigenvector localizes (71% energy in k≤12, N=2000)

**Gap in current silicon:** Eigendecomposition is a software library call
(LAPACK). No shipping AI chip has native spectral decomposition. PCA,
spectral clustering, preconditioning, and quantum simulation all pay the
von Neumann tax on every Jacobi rotation.

**AQAI extension:** A **Spectral Decomposition Unit (SDU)** as a first-class
pipeline stage:
- Native symmetric eigensolver (Jacobi/Q R iteration in hardware)
- `CAD.EIG` opcode: input symmetric block, output eigenvalues + vectors
- Mass-gap finder: dedicated path for the smallest eigenpair (our v_min work
  shows the softest direction is often the most informative)
- Diagonal-slope fast path: for Gram-structured inputs, use the proved
  G_kk ~ 1.26k asymptotic to precondition

**Projected benefit:** 10–100× on spectral workloads vs. GPU LAPACK offload
(projection, not benchmark — requires RTL + synthesis to verify).

**New SKUs affected:** AQAI-CLOUD (spectral inference farms), AQAI-SOVEREIGN
(quantum simulation, cryptanalysis).

---

## Axiom 10: Exact special-function ALU [PROVED MATH → design hypothesis]

**Mathematical source:**
- T1: The exact Gram formula G_jk = (1/L)Σ c_r[ψ((r+1)/L)−ψ(r/L)]
  requires high-precision digamma ψ(x) evaluation.
- Our pipeline computes ψ at 200M+ rational points exactly.

**Gap in current silicon:** GPUs have fast approximate transcendental units,
but not *exact* ψ, Γ, ζ. Scientific computing, Bayesian inference
(digamma appears in variational Bayes), and analytic number theory all
need what GPUs don't provide.

**AQAI extension:** A **Special Function Unit (SFU)**:
- Native ψ(x) (digamma), Γ(x), log Γ(x) to IEEE-correct precision
- `CAD.PSI`, `CAD.GAMMA`, `CAD.LGAMMA` opcodes
- Rational-argument fast path (our Gram work is all ψ(p/q))
- ζ(s) evaluation lane for spectral zeta applications

**Projected benefit:** Exact special functions enable new algorithm classes
(exact Gram methods, variational inference without approximation error).
This is a *capability* advantage, not a FLOPS advantage.

---

## Axiom 11: Möbius orthogonalization engine [PROVED MATH → design hypothesis]

**Mathematical source:**
- T11 (mechanism, proved): Möbius inversion IS Gram-Schmidt orthogonalization
  on the divisibility poset. The NB optimizer "discovers" μ(k) because L²
  projection on {r_k} performs Möbius inversion.
- Non-squarefree redundancy (measured): r_{p^e} is 75–96% determined by
  squarefree r_q. Structured near-dependencies are the norm, not the exception.

**Gap in current silicon:** QR decomposition and lattice reduction are
software. Post-quantum cryptography (lattice-based: Kyber, Dilithium) needs
fast orthogonalization. No chip has number-theoretic structured QR.

**AQAI extension:** A **Möbius Orthogonalization Engine (MOE)**:
- Hardware Gram-Schmidt on poset-structured inputs (divisibility, subset lattice)
- `CAD.MOBIUS` opcode: structured orthogonalization with μ-weighted coefficients
- Redundancy skip: don't compute directions that are 95%+ redundant
  (our non-squarefree measurements give the threshold calibration)
- Lattice fast path: BKZ/LLL acceleration for PQC workloads

**Projected benefit:** Native PQC acceleration + structured sparsity.
The redundancy-skip alone could give 4–20× on poset-structured problems
(75–96% redundancy → skip that fraction of work).

**New SKUs affected:** AQAI-SOVEREIGN (PQC, signals intelligence),
AQAI-EDGE (lightweight PQC for sealed oracles).

---

## Axiom 12: Adaptive damping / regularization [NUMERICAL → design hypothesis]

**Mathematical source:**
- Damping law (numerically verified, 8 N-values): optimal coefficients follow
  x_k·k = −μ(k)(1 − c_k/log N) with c_k ~ (log k)^1.69
- The damping is a *summability method*: it makes a divergent series converge.
  Without damping, the Möbius approximant DIVERGES in L² (proved: error ~ε_N²·N→∞).

**Gap in current silicon:** Regularization (ridge, dropout, weight decay) is
a software hyperparameter. No chip adapts regularization to the *conditioning*
of the live computation. Ill-conditioned systems either diverge or waste
precision.

**AQAI extension:** An **Adaptive Damping Unit (ADU)**:
- Hardware monitor for Gram conditioning (λ_min/λ_max estimate)
- `CAD.DAMP` opcode: apply 1 − c/log(N)-style damping with hardware-fitted c
- Summability mode: when a series diverges, automatically apply the minimal
  damping that restores convergence (our NB work is the calibration)
- Training stability: damp the ill-conditioned directions during backprop

**Projected benefit:** Training runs that currently diverge could converge.
This is a *robustness* advantage: the chip succeeds where others NaN.

---

## Integration with existing axioms

| New axiom | Braids with existing |
|-----------|---------------------|
| 9 (Spectral) | Axiom 3 (Skin memory: spectral localization IS skin effect), Axiom 4 (EP: eigenvalue coalescence) |
| 10 (Special fn) | Axiom 1 (Seal: exact digests need exact functions), Axiom 6 (Octonion: special functions on 𝕆) |
| 11 (Möbius) | Axiom 2 (Twin-pipe: Sphinx generates, Möbius orthogonalizes), Axiom 5 (PoM: redundancy-skip IS memory efficiency) |
| 12 (Damping) | Axiom 4 (EP: damping controls PT-phase transitions), Axiom 7 (Seal path: stable intermediates seal cleanly) |

## What this is NOT

- Not a claim that number theory makes the chip faster at matrix multiply.
  It doesn't. GPUs will always win raw FLOPS.
- Not a claim of fabricated silicon. The honesty statement stands:
  **design package, pre-tapeout, Soft Silicon proves the ideas run.**
- Not physics. These are *mathematical* structures mapped to architecture.
  The "physics" (Hatano-Nelson, EP) was already in axioms 3–4.

## What this IS

Four new hardware primitives derived from proved/numerical mathematical
results, each addressing a gap in current silicon, each with a clear
honesty grade. The chipset family grows from 8 to 12 axioms without
losing any existing design aspect.

## Next steps

1. RTL stubs for SDU, SFU, MOE, ADU (G2 FPGA target)
2. `CAD.EIG`, `CAD.PSI`, `CAD.MOBIUS`, `CAD.DAMP` opcode specs (ISA doc)
3. Soft Silicon demos on `/chipset` (axiom 8 continuity)
4. Update pitch deck with 12-axiom story
