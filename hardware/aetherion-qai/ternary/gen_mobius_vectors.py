#!/usr/bin/env python3
"""Generate μ(n) test vectors for mobius_unit_tb.sv. Format: <n_hex> <mu_trit>"""
import sys
sys.path.insert(0, '.')
from mobius import mobius

code = {-1: 0, 0: 1, 1: 2}  # 2-bit trit: 00=-1, 01=0, 10=+1
with open('mobius_vectors.hex', 'w') as f:
    # 1..300 dense, plus sparse large values incl. prime powers and primorials
    ns = list(range(1, 301))
    ns += [997, 1009, 1024, 2048, 4096, 8192, 16384, 32768,
           9973, 32749, 65521, 65535,
           2*3*5*7*11*13,      # primorial 30030: 6 primes -> +1
           2*3*5*7*11*13*17,   # 510510: 7 primes -> -1
           36, 49, 121, 169,   # prime squares -> 0
           72, 100, 1000, 10000, 50000]
    for n in sorted(set(ns)):
        if n > 65535 or n < 1:
            continue
        f.write('%04x %d\n' % (n, code[mobius(n)]))
print('wrote mobius_vectors.hex')
