# Bounded Bitcoin SHA256d header scanner

This is a bounded, offline nonce scanner for a real 80-byte Bitcoin header serialization. It validates compact targets and uses the little-endian numeric hash interpretation Bitcoin PoW requires.

**Not yet a live miner:** no Stratum connection, extranonce/coinbase assembly, merkle calculation, job polling, or block submission. Hash backend is Python hashlib (reference), not the TriFold candidate. This deliberately avoids falsely claiming the experimental engine or live solo mining works.

## Run
```sh
python3 miner.py <76-byte-header-prefix-hex> --bits 1d00ffff --count 1000000
python3 -m unittest -v
```
Header prefix is exactly the first 76 serialized header bytes, excluding nonce. Candidate output is only a locally checked header hash; no reward is possible without a valid network job and submission path.
