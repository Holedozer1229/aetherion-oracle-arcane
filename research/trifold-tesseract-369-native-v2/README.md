# Native TriFold 369 SHA-256 microbenchmark v2

This C harness compares two identical SHA-256 compression implementations:
- baseline loop, one round per loop iteration
- TriFold-inspired three-round grouping, maintaining the same serial recurrence and round order

It measures elapsed nanoseconds/compression and, on x86, indicative RDTSC ticks. RDTSC is not serialized and is not a rigorous cycle counter; results are approximate and may be affected by CPU frequency, scheduling, and compiler. Run several times, pin to a core if you know how, and compare assembly.

Midstate/register allocation: all eight state words are held as scalar variables, not an array in the round loop. The code still uses a 64-word schedule. No cryptographic shortcut is claimed.

Build:
```
cc -O3 -std=c11 -Wall -Wextra -o bench_sha256 bench_sha256.c
./bench_sha256 1000000
```
For inspection, compile with `-S` and compare assembly. Use a compiler version and flags in published results. This is a microbenchmark, not a full SHA-256 API; it intentionally hashes a repeated zero block chained as a compression stress loop. Benchmarking includes copying state each iteration.

A correctness oracle and vector tests are provided in Python in the parent research folder. This C microbenchmark currently prints its final chaining state but does not implement message padding or a digest API.
