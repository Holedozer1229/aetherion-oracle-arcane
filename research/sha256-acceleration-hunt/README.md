# SHA-256 Acceleration Hunt — Experiment Plan

**Status:** exploration only. No speedup or novel cryptographic shortcut claimed.

## Objective
Optimize *serial, single-chain SHA-256 compression* while preserving every output bit. Measure compression cycles/latency for a recurrence where the next chaining state depends on the previous compression output.

## Hypotheses ranked for testing
1. **SHA instruction extensions (highest likelihood):** use SHA-NI on x86-64 or ARMv8 SHA2 intrinsics where available. Verify dispatch, compare software baseline, and benchmark on the actual target.
2. **Schedule/round overlap:** experiment with instruction scheduling to hide message-schedule latency behind round work, without changing round order or schedule recurrence.
3. **Register rotation / circular schedule:** compare v3/v4 implementations against compiler-generated assembly; test several compilers and flags.
4. **Boolean-function instruction selection:** test alternate equivalent CH/MAJ formulations (e.g. select/bitwise variants) and inspect assembly.
5. **Benchmark harness discipline:** isolate compression, avoid memcpy/loop overhead dominating, run warm-up and multiple repetitions, report median and variance, prevent dead-code elimination.

## Falsification protocol
- Differential test at least 100,000 random (state, 64-byte block) pairs against a trusted implementation.
- Known vectors and full digest tests (including multi-block messages) for API-level changes.
- Run benchmark on supported architectures, document CPU model, compiler/version, flags, feature dispatch, and environment.
- Compare serial-chain latency and independent-block throughput separately; don't conflate them.
- Publish source and raw output. Reject candidates that are slower, incorrect, or unstable.
- Use a compiler-optimized build and inspect assembly before accepting a performance claim.

## Boundary
SHA-256 compression has sequential state dependencies. Round reordering, omitted rounds, truncation, or phase labels alone do not accelerate standard SHA-256. Any candidate must remain exactly equivalent.
