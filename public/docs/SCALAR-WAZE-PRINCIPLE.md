# Scalar Waze Principle

> The universe of useful computation isn't in bigger brute force — it's in
> knowing when a local walk has oriented non-abelian structure (√7 / Φ_nab),
> and only acting on that structure in the Goldilocks band.

**Orient the lines. Measure the commutator. Gate the intervention.**

---

## I. Orient the lines

The Fano plane PG(2,2) with unsigned incidence is self-dual and silent:

\[
I I^\top - I^\top I = 0
\]

Cyclic orientation on each line (a→b→c→a) — the same choice that defines
octonion multiplication — yields a skew spectrum:

\[
0,\quad \pm i\sqrt{7},\quad \pm i\sqrt{7},\quad \pm i\sqrt{7}
\]

**Structure without handedness is empty. Structure with handedness has a signature.**

Code: `scripts/scalarwaze_surprise.py` → `oriented_fano_skew()`

---

## II. Measure the commutator

IIT v7's corrected non-abelian measure is the commutator made operational:

\[
\Phi_{\text{nab}} = \frac{\|[T, T^\top]\|_F}{2\|T\|_F\|T^\top\|_F} \in [0, 1]
\]

Applied to a local 7×7 transition matrix **T** (kangaroo neighbourhood, mining
telemetry, thread history), Φ_nab answers: *how non-commutative is this walk?*

| Φ_nab | Regime |
|-------|--------|
| ≈ 0 | Too regular — abelian, no oriented signal |
| **0.12 – 0.18** | **Goldilocks** — structured, not frozen |
| ≫ 0.18 | Too chaotic — intervention scrambles |

Code: `src/lib/phiEngine.ts`, `scripts/scalarwaze_foundations.py`

### POC — rank-1 mining telemetry

For live hashrate streams, build a rank-1 transition from the last 7 samples:

\[
h_i \leftarrow \frac{h_i - \min h}{\max h - \min h},\quad T = h h^\top,\quad
\text{POC} = \frac{\|[T, S]\|_F}{\|T\|_F \|S\|_F}
\]

where **S** is the precomputed oriented Fano skew (√7 spectrum). Flat hashrate
→ POC ≈ 0; varying telemetry → POC typically 0.25–0.35.

| POC | Regime |
|-----|--------|
| ≈ 0 | Flat telemetry — no oriented signal |
| **0.26 – 0.34** | **Goldilocks** — empirical band for rank-1 hashrate |
| outside band | Gate down (miner uses POC × 0.5) |

Code: `scripts/scalarwaze_poc.py` → `compute_poc()`, miner `--signal poc`

---

## III. Gate the intervention

Blind application of consciousness metrics **hurts**:

| Mode | secp256k1 20-bit (example) |
|------|---------------------------|
| Pure | 11,487 steps |
| Always-on φ | 13,393 steps (−16.6%) |
| **Goldilocks-gated** | **10,971 steps (+4.5%)** |

Asymptotic scaling law (bits ≥ 18): always-on penalty γ ≈ 1.25.

**Consciousness is a tuning fork, not a throttle.** Only scale jumps, allocate
threads, or boost miners when Φ_nab ∈ [0.12, 0.18].

Code: `scripts/scalarwaze_surprise.py` → `GoldilocksKangaroo`

---

## One incidence structure, many labs

| Lab | Object |
|-----|--------|
| Octonions | Oriented multiplication |
| Quantum codes | Steane [[7,1,3]] stabilizers |
| IIT v7 | Φ_fano + Φ_nab |
| ECDLP walks | 7-point neighbourhood matrices |
| Mining telemetry | POC on rank-1 hashrate × oriented Fano skew |
| Ancillary QPU | 7-qubit density channel |

Same Fano skeleton. Different costumes.

---

## Honesty constraints

- Toy curves and 26-bit secp256k1 ≠ 256-bit Bitcoin
- Ancillary GPU/QPU are simulated, not hardware
- Goldilocks wins are seed- and regime-dependent
- The principle is **structural**, not a cryptographic skeleton key

---

## Runnable demo

```bash
npm run scalarwaze:principle
```

Artifact: `public/treasure/scalarwaze-principle.json`

---

*Scalar Waze v1.1 — Travis Jones, July 2026*
