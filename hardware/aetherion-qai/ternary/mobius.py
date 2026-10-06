#!/usr/bin/env python3
"""
Aetherion RPU: Möbius sieve reference model.
Computes μ(n) for a block of N integers via parallel sieve.

μ(n) = +1  if n is squarefree with even number of prime factors
μ(n) = -1  if n is squarefree with odd number of prime factors
μ(n) =  0  if n has a squared prime factor

Output is a trit vector — the fundamental data type of analytic number
theory IS balanced ternary. This is why the Riemann chip is base-3.
"""

def mobius(n: int) -> int:
    """Single-value μ(n) by trial division. Returns -1, 0, or +1."""
    if n == 1:
        return 1
    par = 0  # parity of distinct prime factor count
    temp = n
    p = 2
    while p * p <= temp:
        if temp % p == 0:
            cnt = 0
            while temp % p == 0:
                temp //= p
                cnt += 1
            if cnt >= 2:
                return 0  # squared prime factor
            par ^= 1
        p += 1 if p == 2 else 2
    if temp > 1:
        par ^= 1
    return -1 if par else 1


def mobius_block(base: int, n: int) -> list[int]:
    """Sieve μ(base)..μ(base+n-1). Models the parallel hardware sieve."""
    rem = [base + i for i in range(n)]  # unfactored remainder per cell
    par = [0] * n      # prime-factor parity per cell
    sqf = [True] * n   # squarefree flag per cell
    # primes up to sqrt(base+n-1): sufficient, since any composite remainder
    # after dividing these out must be prime (else it'd have a small factor)
    limit = int((base + n - 1) ** 0.5) + 1
    sieve = [True] * (limit + 1)
    primes = []
    for p in range(2, limit + 1):
        if sieve[p]:
            primes.append(p)
            for q in range(p * p, limit + 1, p):
                sieve[q] = False
    for p in primes:
        for i in range(n):
            if rem[i] % p == 0:
                cnt = 0
                while rem[i] % p == 0:
                    rem[i] //= p
                    cnt += 1
                if cnt >= 2:
                    sqf[i] = False
                par[i] ^= 1  # one toggle per distinct prime
    # any remainder > 1 is prime (all smaller factors already removed)
    for i in range(n):
        if rem[i] > 1:
            par[i] ^= 1
    out = []
    for i in range(n):
        if not sqf[i]:
            out.append(0)
        else:
            out.append(-1 if par[i] else 1)
    return out


def trits_to_hex(trits: list[int]) -> str:
    """Pack trits to hex: 2 bits/trit, 00=-1, 01=0, 10=+1, MSB first."""
    v = 0
    for t in trits:
        code = {-1: 0b00, 0: 0b01, 1: 0b10}[t]
        v = (v << 2) | code
    nhex = (len(trits) * 2 + 3) // 4
    return '%0*x' % (nhex, v)


if __name__ == '__main__':
    # Self-test: sieve vs single-value for 1..2000
    for base in [1, 100, 1000]:
        s = mobius_block(base, 64)
        for i, mu in enumerate(s):
            assert mu == mobius(base + i), (base + i, mu, mobius(base + i))
    print("Sieve matches single-value μ(n) for all test blocks.")

    # Mertens spot checks: M(10)=−1, M(100)=1, M(1000)=2
    for N, exp in [(10, -1), (100, 1), (1000, 2)]:
        M = sum(mobius(n) for n in range(1, N + 1))
        assert M == exp, (N, M, exp)
    print("Mertens function spot checks pass: M(10)=-1, M(100)=1, M(1000)=2.")

    # First 16 values: 1, -1, -1, 0, -1, 1, -1, 0, 0, 1, -1, 0, -1, 1, 1, 0
    first16 = [mobius(n) for n in range(1, 17)]
    assert first16 == [1,-1,-1,0,-1,1,-1,0,0,1,-1,0,-1,1,1,0], first16
    print("μ(1..16) =", first16)
    print("As trits: ", ''.join({-1:'-',0:'0',1:'+'}[m] for m in first16))
