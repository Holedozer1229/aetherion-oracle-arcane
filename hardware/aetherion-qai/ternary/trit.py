#!/usr/bin/env python3
"""
Aetherion Base-3: Balanced Ternary Arithmetic Core
==================================================
A working model of balanced-ternary (-1, 0, +1) arithmetic — the mathematical
foundation for a ternary Aetherion ISA extension.

Balanced ternary: each trit ∈ {-1, 0, +1} (written -, 0, +).
Value of trit string t_n...t_1 t_0 = Σ t_i * 3^i.

Why balanced ternary:
- Negation is trivial: flip every trit (- ↔ +). No two's complement.
- Single zero. Symmetric range: n trits cover [-(3^n - 1)/2, +(3^n - 1)/2].
- 1 trit ≈ 1.585 bits of information.
- Rounding = truncation (no round-half bias).

This models what a ternary ALU slice would compute. On sky130 CMOS the
gates themselves remain binary; the *semantics* are ternary (each trit
encoded on 2 binary wires). True single-wire ternary awaits multi-Vt
or emerging devices — see docs/ternary-design-study.md.
"""

# Trit values: -1, 0, +1
TRIT_NEG = -1
TRIT_ZERO = 0
TRIT_POS = +1

_TRIT_CHARS = {TRIT_NEG: '-', TRIT_ZERO: '0', TRIT_POS: '+'}
_CHAR_TRITS = {'-': TRIT_NEG, '0': TRIT_ZERO, '+': TRIT_POS,
               'N': TRIT_NEG, 'P': TRIT_POS, 'T': TRIT_POS}


def int_to_trits(n: int, width: int = 0) -> list[int]:
    """Convert integer to balanced-ternary trit list (MSB first)."""
    if n == 0:
        t = [TRIT_ZERO]
    else:
        t = []
        v = n
        while v != 0:
            v, r = divmod(v, 3)
            # divmod gives r in {0,1,2}; map 2 -> -1 with carry
            if r == 2:
                r = -1
                v += 1
            t.append(r)
        t.reverse()
    if width > len(t):
        t = [TRIT_ZERO] * (width - len(t)) + t
    return t


def trits_to_int(trits: list[int]) -> int:
    """Convert balanced-ternary trit list (MSB first) to integer."""
    v = 0
    for t in trits:
        v = v * 3 + t
    return v


def trits_to_str(trits: list[int]) -> str:
    return ''.join(_TRIT_CHARS[t] for t in trits)


def str_to_trits(s: str) -> list[int]:
    return [_CHAR_TRITS[c] for c in s.strip()]


def trit_neg(t: int) -> int:
    """Balanced-ternary negation: flip the trit. (The whole point.)"""
    return -t


def _full_adder(a: int, b: int, cin: int) -> tuple[int, int]:
    """Single-trit full adder. Returns (sum_trit, carry_trit)."""
    s = a + b + cin
    # s ∈ {-3..+3}; normalize to sum ∈ {-1,0,1}, carry ∈ {-1,0,1}
    if s >= 2:
        return s - 3, TRIT_POS
    if s <= -2:
        return s + 3, TRIT_NEG
    return s, TRIT_ZERO


def trit_add(a: list[int], b: list[int]) -> list[int]:
    """Add two equal-width trit vectors (MSB first). Wraps on overflow."""
    n = max(len(a), len(b))
    a = [TRIT_ZERO] * (n - len(a)) + a
    b = [TRIT_ZERO] * (n - len(b)) + b
    carry = TRIT_ZERO
    out = []
    for x, y in zip(reversed(a), reversed(b)):
        s, carry = _full_adder(x, y, carry)
        out.append(s)
    out.reverse()
    return out  # final carry discarded = wraparound, like binary


def trit_mul(a: list[int], b: list[int]) -> list[int]:
    """Multiply via shift-and-add (tritwise). Width = len(a)+len(b)."""
    ai, bi = trits_to_int(a), trits_to_int(b)
    return int_to_trits(ai * bi, len(a) + len(b))


def trit_neg_vec(t: list[int]) -> list[int]:
    return [trit_neg(x) for x in t]


# --- Ternary logic gates (Kleene 3-valued logic) ---
def t_not(a: int) -> int:
    return -a

def t_and(a: int, b: int) -> int:
    return min(a, b)

def t_or(a: int, b: int) -> int:
    return max(a, b)

def t_xor(a: int, b: int) -> int:
    # balanced-ternary XOR: sum mod 3 mapped back
    s = (a + b) % 3
    return {0: 0, 1: 1, 2: -1}[s]


if __name__ == '__main__':
    # Self-test
    import random
    random.seed(3)

    # Round-trip
    for v in range(-500, 501):
        assert trits_to_int(int_to_trits(v)) == v, v

    # Addition vs integer arithmetic (6-trit vectors, wraparound range check)
    for _ in range(2000):
        x = random.randint(-364, 364)   # 6 trits: ±(3^6-1)/2 = ±364
        y = random.randint(-364, 364)
        r = trit_add(int_to_trits(x, 6), int_to_trits(y, 6))
        got = trits_to_int(r)
        # wraparound mod 3^6, centered
        exp = (x + y) % 729
        if exp > 364:
            exp -= 729
        assert got == exp, (x, y, got, exp)

    # Negation symmetry: -(-x) == x, and -x computed by trit-flip
    for v in range(-364, 365):
        t = int_to_trits(v, 6)
        assert trits_to_int(trit_neg_vec(t)) == -v

    # Multiplication spot checks
    assert trits_to_int(trit_mul(str_to_trits('++'), str_to_trits('++'))) == 16   # 4*4
    assert trits_to_int(trit_mul(str_to_trits('+-'), str_to_trits('-+'))) == -4   # 2*-2

    # Logic gates
    assert t_not(TRIT_POS) == TRIT_NEG and t_not(TRIT_ZERO) == TRIT_ZERO
    assert t_and(TRIT_POS, TRIT_NEG) == TRIT_NEG
    assert t_or(TRIT_POS, TRIT_NEG) == TRIT_POS

    print("All ternary self-tests pass.")
    print("  27  ->", trits_to_str(int_to_trits(27)))    # +000
    print(" -42  ->", trits_to_str(int_to_trits(-42)))   # -++-0
    print(" 364+1 wraps ->", trits_to_int(trit_add(int_to_trits(364, 6), int_to_trits(1, 6))))
