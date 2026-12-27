# Experimental TriFold backend integration

The scanner's SHA256d calls can be redirected to this experimental compression
implementation. This integration is **not yet a live Stratum miner** and does
not establish any speedup.

## Validation blocker

The upstream experimental engine's one-block padding currently appears to use
literal backslash characters instead of byte 0x80/0x00. The integration adapter
constructs standard SHA-256 padding itself and invokes the upstream compression
function for all blocks, bypassing that defective padding helper. It does not
alter round order or compression arithmetic.

## Run differential tests

```
python3 -m unittest -v
```

The tests compare lengths spanning SHA-256 padding boundaries and an 80-byte
Bitcoin header against hashlib. Do not use the backend for mining until these
tests pass in the repository CI/runtime.
