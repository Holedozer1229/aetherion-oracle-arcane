# TriFold–Tesseract–369 SHA-256 compression research (v0.1)

**Status: experimental architecture / falsifiable prototype. No speedup claim.**

Goal: explore whether a state-folding representation and round scheduling can improve *single-block compression* on particular hardware while preserving the standard SHA-256 compression result exactly.

## Model
- **Midstate:** treat the eight 32-bit chaining words as the authoritative input state. Midstate reuse is only valid when the preceding message blocks are identical.
- **TriFold:** partition the 64 round indices into three deterministic scheduling bands (0 mod 3, 1 mod 3, 2 mod 3). This is a visualization/scheduling hypothesis, not permission to reorder dependent rounds.
- **Tesseract fold:** embed the eight state words in an 8-vertex cube (a 3D substructure of a 4D hypercube). Coordinates are labels; no state information is discarded and no algebraic shortcut is assumed.
- **3–6–9 vortex notation:** use phase tags 3, 6, 9 for round groups, cycling every three rounds. Tags are mnemonic metadata, not a mathematical property of SHA-256.

## Why this may or may not accelerate
SHA-256 rounds are tightly sequential because each round consumes the prior state. This prototype keeps the recurrence intact and is a portable correctness oracle. Actual acceleration would require hardware-specific scheduling, instruction-level parallelism, compiler analysis, or a rigorously equivalent transformation—not merely renaming round groups.

## Run
```sh
python -m unittest discover -s research/trifold-tesseract-369/tests -v
python research/trifold-tesseract-369/bench.py --iterations 2000
```

Benchmarks report time per compression and throughput for the experimental Python implementation. Python is not a hardware-performance proxy. Compare against optimized native SHA implementations and hardware instructions before making performance claims.

## Safety / crypto status
This is a research implementation, not a replacement for validated SHA-256. It does not weaken rounds, omit rounds, truncate outputs, or claim collision resistance beyond standard SHA-256.