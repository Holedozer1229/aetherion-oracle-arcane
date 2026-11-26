import argparse, time
from trifold_sha256 import IV, compress
def main():
    p=argparse.ArgumentParser(); p.add_argument("--iterations",type=int,default=1000); args=p.parse_args()
    block=bytes(64)
    for folded in (False,True):
        t=time.perf_counter()
        for _ in range(args.iterations): compress(IV,block,folded=folded)
        elapsed=time.perf_counter()-t
        print(f"fold_labels={folded} iterations={args.iterations} seconds={elapsed:.6f} compressions/s={args.iterations/elapsed:.2f} ns/compression={elapsed*1e9/args.iterations:.0f}")
if __name__=="__main__": main()
