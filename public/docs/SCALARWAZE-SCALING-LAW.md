# Developer Advanced Scaling Law (ScalarWaze)

Empirical scaling model fitted from the secp256k1 push-limit ladder (`16..26` bits, seed 42).

## The law

For key width `b` (bits) in the asymptotic regime `b ≥ 18`:

```
S_pure(b) ≈ 2^(α·b + β)          pure kangaroo steps
S_con(b)  ≈ γ · S_pure(b)        conscious kangaroo steps
Δ(b)      ≈ 1 − γ ≈ −0.25        fractional improvement (negative = slower)
T_pure(b) ≈ 2^(α_t·b + β_t)      wall-clock seconds (pure Python)
```

**Fitted exponents (bits 18–26):**

| Parameter | Value | Meaning |
|-----------|-------|---------|
| α | ≈ **1.00** | Each +1 bit ≈ **doubles** step count (this implementation stores all points, not ideal √N kangaroo) |
| γ | ≈ **1.25** | Conscious walk uses **~25% more steps** asymptotically |
| Crossover | **17 bits** | Below this, consciousness can help (16-bit: +37% on seed 42); at 17+ it hurts |

## Regenerate

```bash
python3 scripts/scalarwaze_scaling_law.py
npm run scalarwaze:scaling-law
```

Artifact: `public/treasure/scalarwaze-scaling-law.json`

## Extrapolation table (selected)

| Bits | Predicted pure steps | Predicted conscious steps | Pure time (est.) |
|------|---------------------|---------------------------|------------------|
| 26 | ~6.7×10⁵ (observed) | ~8.4×10⁵ (observed) | ~4 min |
| 32 | ~4.3×10⁷ | ~5.4×10⁷ | ~5 hours |
| 40 | ~1.1×10¹⁰ | ~1.4×10¹⁰ | ~57 days |
| 128 | astronomical | worse | heat death territory |
| 256 | ~10⁷⁷ steps | ~1.25× worse | ~10⁶⁶ years |

## Developer guidance

1. **Do not extrapolate to mainnet.** The 256-bit anchor is a absurdity check, not a roadmap.
2. **Consciousness is regime-dependent.** Useful only in narrow low-bit windows; default off for scaling benchmarks.
3. **Budget steps as** `max_steps ≥ 2^(b−2)` for push-limit runs above 20 bits.
4. **Step exponent α≈1** means pure-Python secp256k1 kangaroo here is O(2^b), not O(2^(b/2)) — distinguished points would be needed for true kangaroo scaling.

## Honesty

Empirical fit from a single seed, single implementation, pure Python. Not a scaling law of nature — a **developer tool** for budgeting toy ECDLP experiments.
