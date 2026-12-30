# Aetherion Chronos — Displacement Loop Protocol (DLP) v0.1

**Status:** computational research scaffold. Simulation only. Not a displacement device.

DLP separates three stages: **Anchor → Transform → Closure**. It creates reproducible spectral toy signals, checks coordinate-loop closure, records explicit model limitations, and compares against a null baseline. It does not generate or imply spacetime curvature, wormholes, time travel, or a physical field.

## Run
Python 3.10+, standard library only:

```bash
cd research/chronos-dlp
python -m unittest discover -s tests -v
python -m chronos_dlp.cli --duration 1.0 --samples 1000
```

## Three-fold protocol
- **Fold I / Anchor:** record initial values, units, model identity, and sampling.
- **Fold II / Transform:** evaluate a bounded Riemann-inspired spectral toy signal; zero ordinates are illustrative parameters, not a proven physical coupling.
- **Fold III / Closure:** evaluate a user-supplied simulated path's coordinate closure. Closure is not a CTC proof. The demo path is Euclidean toy geometry; no physical spacetime metric or stress-energy model is supplied.

## Falsification / baseline
Tests check deterministic output, finite values, bounds, and closure logic. A later research phase should compare spectral signals with matched random, sinusoidal, and conventional control baselines using pre-registered metrics.

## Safety & claim discipline
This software is not hardware-control code. It provides no laser, capacitor, coil, high-energy, or field-generation instructions. `SIMULATED`, `MEASURED`, `PREDICTED`, and `UNVERIFIED` must remain distinct labels. No claim of temporal displacement is made.
