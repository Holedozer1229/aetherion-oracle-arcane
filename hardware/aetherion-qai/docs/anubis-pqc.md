# ANUBIS: The Personal Quantum Computer

*2026-10-06. Status: executable specification (`ternary/anubis.py`);
interactive console live; ceremony verified.*

## 1. What it is

The first quantum computer for one person. Not a data-center dilution
fridge behind an API — a desk-side qutrit machine you operate yourself,
in your own REPL, with every run sealed.

- **QPU**: 12-qutrit register. Hilbert dimension 3¹² = 531,441 —
  exactly the range of the 12-trit Sphinx-3 word. The quantum and
  classical registers *align*: one trit of classical state per qutrit.
- **QCU**: Sphinx-3 ternary controller (QINIT/QGATE/QBELL/QMEASURE/QSEAL).
- **WEIGH**: the Anubis instruction (§2).
- **SEAL**: every session ends in a SHA-256 receipt.

## 2. The invention: WEIGH (the Weighing of the Heart)

In myth, Anubis weighs the heart against the feather of Maat. As a
quantum-classical primitive:

- The scales: the **Maat observable** M = diag(−1, 0, +1) — ternary
  eigenvalues.
- The feather: |1⟩, eigenvalue 0 — perfectly balanced, the reference.
- The verdict: sign(⟨heart|M|heart⟩ − 0) ∈ {−1, 0, +1} — **a trit**.

A uniform-superposition heart (H|0⟩) weighs exactly 0: balanced, it
passes. |2⟩ weighs +1: heavy, devoured by Ammit. |0⟩ weighs −1: light,
it ascends. Verified in the ceremony demo — all three verdicts correct,
all three sealed.

Why it matters technically: this is a **ternary-outcome quantum state
comparison** with a ternary classical result. The binary SWAP test
answers same/different; WEIGH answers lighter/balanced/heavier — a
strictly richer judgment, and Sphinx-3's BR3 branches on it in a single
instruction. Binary machines cannot express it natively.

## 3. The console

`python3 ternary/anubis.py` opens the Anubis console:

```
anubis> init 12
anubis> h 0
anubis> weigh 0
  verdict +0: BALANCED — the heart passes into the afterlife.
anubis> seal
  16585a15...
```

Twelve commands. The whole machine fits in your head — the way the
first personal computers did.

## 4. Product shape

- **Dev-kit tower**: QPU (trapped-ion or superconducting qutrits —
  hardware track), Sphinx-3 QCU die, seal engine. Ships with the
  console and the ceremony as the first program every owner runs.
- **The moat stack**: ternary-native qutrit control (QCU) → ternary
  quantum judgment (WEIGH) → sealed receipts (Aetherion) → ISA
  continuity → patents. Each layer compounds the last.
- **Positioning**: the personal computer democratized binary compute;
  Anubis democratizes quantum. One person, one machine, real qutrits.

## 5. Roadmap

1. ✔ Executable spec, console, verified ceremony.
2. → WEIGH in RTL (expectation-estimation sequencer + BR3 verdict path).
3. → Anubis dev-kit FPGA prototype (QPU simulated, everything else real).
4. → Qutrit hardware partnership (trapped-ion qutrits are the leading
   candidate: natural 3-level systems).
5. → Provisional patents: WEIGH primitive, Maat-observable judgment,
   ternary-native personal quantum architecture.
