#!/usr/bin/env python3
"""Bitcoin header SHA256d nonce scanner. hashlib is the correctness baseline backend.
Experimental TriFold backend must pass differential tests before replacing this path."""
import argparse, hashlib, time

def sha256d(data: bytes) -> bytes:
    return hashlib.sha256(hashlib.sha256(data).digest()).digest()

def compact_target(bits: int) -> int:
    exponent = bits >> 24
    mantissa = bits & 0x007fffff
    if bits & 0x00800000 or mantissa == 0:
        raise ValueError("invalid compact target")
    target = mantissa >> (8*(3-exponent)) if exponent <= 3 else mantissa << (8*(exponent-3))
    if target <= 0 or target >= 1 << 256: raise ValueError("target out of range")
    return target

def scan(header76: bytes, target: int, start: int, count: int):
    if len(header76)!=76: raise ValueError("template must be exactly 76 bytes (nonce excluded)")
    for nonce in range(start, min(start+count, 1<<32)):
        h=header76+nonce.to_bytes(4,"little")
        digest=sha256d(h)
        if int.from_bytes(digest,"little") <= target:
            return nonce,digest
    return None

def main():
    p=argparse.ArgumentParser(description="Bounded Bitcoin header SHA256d nonce scanner (not a Stratum client)")
    p.add_argument("header76",help="hex: first 76 bytes of serialized block header")
    p.add_argument("--bits",type=lambda x:int(x,16),default=0x1d00ffff,help="compact target, hex")
    p.add_argument("--start",type=int,default=0)
    p.add_argument("--count",type=int,default=1000000)
    args=p.parse_args()
    try:
        template=bytes.fromhex(args.header76); target=compact_target(args.bits)
        if args.count<=0: raise ValueError("count must be positive")
        t=time.perf_counter(); result=scan(template,target,args.start,args.count); elapsed=time.perf_counter()-t
        rate=args.count/elapsed if elapsed else 0
        if result:
            nonce,digest=result
            print(f"candidate nonce={nonce} hash_display={digest[::-1].hex()} hash_raw={digest.hex()}")
        else: print("no candidate in bounded nonce range")
        print(f"trials={args.count} elapsed={elapsed:.3f}s nominal_rate={rate:.2f} hashes/s")
    except (ValueError,OverflowError) as e: p.error(str(e))
if __name__=="__main__": main()
