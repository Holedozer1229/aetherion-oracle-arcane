#!/usr/bin/env python3
"""Bounded Bitcoin header scanner with selectable reference/experimental SHA256d."""
import argparse, hashlib, time
from experimental_backend import sha256d_engine

def sha256d_reference(data: bytes) -> bytes:
    return hashlib.sha256(hashlib.sha256(data).digest()).digest()

def sha256d(data: bytes, backend: str="experimental") -> bytes:
    return sha256d_engine(data) if backend=="experimental" else sha256d_reference(data)

def compact_target(bits: int) -> int:
    exponent=bits>>24
    mantissa=bits&0x007fffff
    if bits&0x00800000 or mantissa==0: raise ValueError("invalid compact target")
    target=mantissa>>(8*(3-exponent)) if exponent<=3 else mantissa<<(8*(exponent-3))
    if target<=0 or target>=1<<256: raise ValueError("target out of range")
    return target

def scan(header76:bytes,target:int,start:int,count:int,backend:str="experimental"):
    if len(header76)!=76: raise ValueError("template must be exactly 76 bytes (nonce excluded)")
    if start<0 or start>=1<<32 or count<=0: raise ValueError("invalid nonce range")
    end=min(start+count,1<<32)
    for nonce in range(start,end):
        digest=sha256d(header76+nonce.to_bytes(4,"little"),backend)
        if int.from_bytes(digest,"little")<=target:return nonce,digest
    return None

def main():
    p=argparse.ArgumentParser(description="Bounded Bitcoin SHA256d nonce scanner (offline; no Stratum)")
    p.add_argument("header76",help="hex: first 76 serialized header bytes")
    p.add_argument("--bits",type=lambda x:int(x,16),default=0x1d00ffff)
    p.add_argument("--start",type=int,default=0)
    p.add_argument("--count",type=int,default=100000)
    p.add_argument("--backend",choices=("experimental","reference"),default="experimental")
    args=p.parse_args()
    try:
        template=bytes.fromhex(args.header76); target=compact_target(args.bits)
        if args.count<=0:raise ValueError("count must be positive")
        t=time.perf_counter();result=scan(template,target,args.start,args.count,args.backend);elapsed=time.perf_counter()-t
        if result:
            nonce,digest=result;print(f"candidate nonce={nonce} hash_display={digest[::-1].hex()}")
        else:print("no candidate in scanned nonce range")
        scanned=min(args.count,(1<<32)-args.start)
        print(f"backend={args.backend} trials={scanned} elapsed={elapsed:.3f}s hashes/s={scanned/elapsed:.2f}" if elapsed else f"backend={args.backend} trials={scanned} elapsed=0 hashes/s=unavailable")
    except (ValueError,OverflowError) as e:p.error(str(e))
if __name__=="__main__":main()
