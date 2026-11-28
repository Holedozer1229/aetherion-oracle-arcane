"""Bitcoin SHA256d backend using the repo's experimental TriFold compression.

This deliberately invokes the experimental compression routine for both SHA-256
passes. It is a correctness integration, not a claim of speedup.
"""
from pathlib import Path
import sys

ENGINE = Path(__file__).resolve().parents[1] / "trifold-tesseract-369"
sys.path.insert(0, str(ENGINE))
from trifold_sha256 import IV, compress  # noqa: E402

MASK = 0xffffffff

def sha256_engine(data: bytes) -> bytes:
    bitlen = len(data) * 8
    padded = data + b"\x80"
    padded += b"\x00" * ((56 - len(padded) % 64) % 64)
    padded += bitlen.to_bytes(8, "big")
    state = IV
    for off in range(0, len(padded), 64):
        state = compress(state, padded[off:off+64], folded=True)
    return b"".join(w.to_bytes(4, "big") for w in state)

def sha256d_engine(data: bytes) -> bytes:
    return sha256_engine(sha256_engine(data))
