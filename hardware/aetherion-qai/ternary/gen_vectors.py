#!/usr/bin/env python3
"""Generate test vectors for ternary_alu_tb.sv from the verified trit.py model.

Each line: <op> <a_hex> <b_hex> <expected_hex>
  op: 0=TADD 1=TSUB 2=TNEG 3=TMUL 4=TCMP
  a_hex/b_hex: 12 trits packed as 24-bit hex (2 bits/trit, MSB first)
               trit encoding: 00=-1, 01=0, 10=+1
  expected_hex: 24-bit hex result (TCMP: only low 2 bits valid)
"""
import random
import sys
sys.path.insert(0, '.')
from trit import int_to_trits, trits_to_int, trit_add, trit_neg_vec, str_to_trits

def trits_to_hex24(trits):
    assert len(trits) == 12
    v = 0
    for t in trits:
        code = { -1: 0b00, 0: 0b01, 1: 0b10 }[t]
        v = (v << 2) | code
    return '%06x' % v

def hex24_to_trits(h):
    v = int(h, 16)
    trits = []
    for _ in range(12):
        code = v & 0b11
        trits.append({0b00: -1, 0b01: 0, 0b10: 1}[code])
        v >>= 2
    return list(reversed(trits))

random.seed(42)
W = 12
MAXV = (3**W - 1) // 2  # 265720

lines = []
# TADD: random pairs
for _ in range(60):
    x = random.randint(-MAXV, MAXV)
    y = random.randint(-MAXV, MAXV)
    a, b = int_to_trits(x, W), int_to_trits(y, W)
    r = trit_add(a, b)
    lines.append((0, trits_to_hex24(a), trits_to_hex24(b), trits_to_hex24(r)))

# TSUB: a - b = a + (-b)
for _ in range(40):
    x = random.randint(-MAXV, MAXV)
    y = random.randint(-MAXV, MAXV)
    a, b = int_to_trits(x, W), int_to_trits(y, W)
    r = trit_add(a, trit_neg_vec(b))
    lines.append((1, trits_to_hex24(a), trits_to_hex24(b), trits_to_hex24(r)))

# TNEG: b ignored
for _ in range(30):
    x = random.randint(-MAXV, MAXV)
    a = int_to_trits(x, W)
    r = trit_neg_vec(a)
    lines.append((2, trits_to_hex24(a), trits_to_hex24(int_to_trits(0, W)), trits_to_hex24(r)))

# TMUL: small values so product fits in 12 trits; RTL truncates to low 12
for _ in range(40):
    x = random.randint(-500, 500)
    y = random.randint(-500, 500)
    a, b = int_to_trits(x, W), int_to_trits(y, W)
    p = x * y
    # wraparound to 12 trits like trit_add does
    pw = p % (3**W)
    if pw > MAXV:
        pw -= 3**W
    r = int_to_trits(pw, W)
    lines.append((3, trits_to_hex24(a), trits_to_hex24(b), trits_to_hex24(r)))

# TCMP: -1/0/+1 as 2-bit code in low bits, rest zero
for _ in range(40):
    x = random.randint(-MAXV, MAXV)
    y = random.randint(-MAXV, MAXV)
    a, b = int_to_trits(x, W), int_to_trits(y, W)
    cmp = 0 if x == y else (1 if x > y else -1)
    exp_val = {-1: 0, 0: 1, 1: 2}[cmp]  # 2-bit trit code in low bits
    lines.append((4, trits_to_hex24(a), trits_to_hex24(b), '%06x' % exp_val))

# Edge cases
z = trits_to_hex24(int_to_trits(0, W))
mx = trits_to_hex24(int_to_trits(MAXV, W))    # ++++++++++++
mn = trits_to_hex24(int_to_trits(-MAXV, W))  # ------------
one = trits_to_hex24(int_to_trits(1, W))
lines.append((0, mx, one, trits_to_hex24(int_to_trits(-MAXV, W))))  # wrap: MAX+1 -> -MAX
lines.append((0, mn, trits_to_hex24(int_to_trits(-1, W)), trits_to_hex24(int_to_trits(MAXV, W))))  # wrap other way
lines.append((2, mx, z, mn))  # TNEG(MAX) = -MAX
lines.append((4, mx, mx, '000001'))  # TCMP equal -> 0
lines.append((4, mx, mn, '000002'))  # TCMP greater -> +1
lines.append((4, mn, mx, '000000'))  # TCMP less -> -1

with open('ternary_vectors.hex', 'w') as f:
    for op, a, b, e in lines:
        f.write('%d %s %s %s\n' % (op, a, b, e))
print('wrote %d vectors to ternary_vectors.hex' % len(lines))
