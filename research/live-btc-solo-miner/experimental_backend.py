"""Bitcoin SHA256d adapter invoking the vendored experimental compression core."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from trifold_sha256 import IV, compress

def sha256_engine(data: bytes) -> bytes:
    bitlen=len(data)*8
    padded=data+b"\x80"
    padded+=b"\x00"* ((56-len(padded)%64)%64)
    padded+=bitlen.to_bytes(8,"big")
    state=IV
    for off in range(0,len(padded),64):
        state=compress(state,padded[off:off+64],folded=True)
    return b"".join(w.to_bytes(4,"big") for w in state)

def sha256d_engine(data:bytes)->bytes:
    return sha256_engine(sha256_engine(data))
