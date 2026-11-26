# TriFold SHA-256 Throughput Prototype v0.1

TriFold does **not** alter SHA-256 or shorten its digest. It distributes independent message hashes across three lanes to explore throughput improvements where batch workloads and available cores make parallelism worthwhile. Single-message SHA-256's compression dependency chain remains intact; no speedup is promised.

## Run
```
python -m unittest discover -s tests -v
python trifold_sha256.py --count 10000 --size 4096
```

The benchmark reports serial and three-lane batch time, throughput, and speedup on the local machine. It is not a cryptographic security benchmark. Results depend on message size, CPU, Python/OpenSSL build, and scheduling. Standard-library `hashlib.sha256` is the reference implementation. Every digest must match byte-for-byte.

## TriFold mapping
- Lane 1: independent message subset
- Lane 2: independent message subset
- Lane 3: independent message subset
- Merge: preserve original ordering and return conventional SHA-256 digests

No custom hash, weakened rounds, altered padding, or reduced digest is introduced.
