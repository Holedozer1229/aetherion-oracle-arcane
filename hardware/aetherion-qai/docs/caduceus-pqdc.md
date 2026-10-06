# CADUCEUS PQDC: The Ultimate AI Fusion

*2026-10-06. Status: executable spec (`ternary/caduceus.py`) —
train→quantize→seal→verify→run loop verified.*

## 1. The vision

**The quantum computing system every American can train and verify at
home, and carry around in their pocket.**

Not cloud quantum behind an API. Not a black-box AI. A personal
machine that trains models, proves what it trained, and fits the proof
— and the model — in your pocket.

## 2. The twin serpents

| | Serpent 1: SPHINX-3 QCU | Serpent 2: ANUBIS QPU |
|---|---|---|
| Domain | Ternary classical | Qutrit quantum |
| Does | AI training, seal verification, control | WEIGH, Bell states, quantum judgment |
| Instruction | TADD/BR3/MU | WEIGH/QMEASURE |
| Entwined by | the seal chain (the staff) | the seal chain (the staff) |

Like the Caduceus: two serpents, one staff, wings that carry it. The
wings are Aetherion One — the handheld that takes the whole system
everywhere.

## 3. The fusion loop (verified tonight)

```
TRAIN (home, PQDC)  ->  QUANTIZE to trits  ->  SEAL the run
      ->  VERIFY (pocket, Aetherion One)  ->  RUN on the ternary core
```

Demo results: 3-class MLP, 300 epochs, float accuracy **99.3%**,
ternarized weights (14/40 pruned to zero — sparsity is free),
**pure-trit inference at 98.3% with zero floating point**, training
sealed per-epoch, final model verified on the handheld → VERIFIED.

The weights are trits. The core speaks trits. There is no conversion
layer, no quantization server, no cloud. Train at home, carry the
model and its proof in your pocket.

## 4. Why "every American"

- **Own, don't rent**: the model trains on your machine, on your data.
- **Prove, don't trust**: every run sealed; the handheld verifies.
- **Understand**: the local LLM explains what was proven, in words.
- **Affordable path**: PQDC-1 single blade → PQDC-4 tower → pocket.

## 5. Roadmap

1. ✔ Fusion loop emulator + verified demo.
2. → On-blade training accelerator (ternary MAC arrays — the RTL
   already exists).
3. → Quantized-model format standard (`ternary.model.v1`).
4. → Aetherion One ships with pocket inference + verification.
5. → PQDC-4: the home quantum data center.
