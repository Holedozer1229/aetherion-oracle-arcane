# Bounded Bitcoin SHA256d header scanner — experimental backend connected

The nonce scanner now invokes the vendored TriFold/Tesseract/369 compression
implementation for both SHA-256 passes by default. The `reference` backend uses
Python `hashlib` for comparison.

**Not a live miner:** no Stratum, job/coinbase assembly, merkle construction,
or block submission. The integration is unvalidated until its differential
tests run. It makes no performance claim; the experimental compression
bookkeeping does not reorder SHA-256 rounds.

## Run tests
```
python3 -m unittest -v
```

## Run scanner
```
python3 miner.py <76-byte-header-prefix-hex> --bits 1d00ffff --count 1000
python3 miner.py <76-byte-header-prefix-hex> --backend reference --count 1000
```
