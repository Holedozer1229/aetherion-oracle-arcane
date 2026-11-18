#!/usr/bin/env python3
"""
Aetherion QAI / Ternary Architecture: Metatron & Jordan Determinant Engine
========================================================================
Author: Travis Dale Jones <sphinxqasi@gmail.com>
Location: Blanco, Texas
Attestation: Travis Dale Jones of Blanco, Tx
System: Sphinx-3 QCU / Caduceus PQDC / Albert Algebra J3(O)

Implements the Freudenthal cubic determinant for 3x3 Hermitian states in
the exceptional Jordan algebra J3(O) (Albert algebra) and its Metatron
diagonal quantum state reduction.
"""

from __future__ import annotations

import math
from typing import List, Sequence, Tuple

# Octonion representation: 8-vector of floats [e0, e1, ..., e7]
Octonion = Sequence[float]

# Fano plane lines defining octonion imaginary unit multiplication
FANO_LINES: Tuple[Tuple[int, int, int], ...] = (
    (0, 1, 3),
    (1, 2, 4),
    (2, 3, 5),
    (3, 4, 6),
    (4, 5, 0),
    (5, 6, 1),
    (6, 0, 2),
)


def build_octonion_tables() -> Tuple[List[List[int]], List[List[int]]]:
    """Construct Cayley-Dickson multiplication index and sign tables via Fano plane."""
    mul = [[0] * 8 for _ in range(8)]
    sign = [[0] * 8 for _ in range(8)]
    for i in range(8):
        mul[0][i] = i
        sign[0][i] = 1
        mul[i][0] = i
        sign[i][0] = 1
    for i in range(1, 8):
        mul[i][i] = 0
        sign[i][i] = -1

    def set_triple(i: int, j: int, k: int, s: int) -> None:
        mul[i][j] = k
        sign[i][j] = s

    for a, b, c in FANO_LINES:
        ea, eb, ec = a + 1, b + 1, c + 1
        set_triple(ea, eb, ec, 1)
        set_triple(eb, ec, ea, 1)
        set_triple(ec, ea, eb, 1)
        set_triple(eb, ea, ec, -1)
        set_triple(ec, eb, ea, -1)
        set_triple(ea, ec, eb, -1)
    return mul, sign


_MUL_TABLE, _SIGN_TABLE = build_octonion_tables()


def octonion_mul(a: Octonion, b: Octonion) -> List[float]:
    """Multiply two 8D octonions a and b using the canonical Fano multiplication table."""
    out = [0.0] * 8
    for i in range(8):
        ai = a[i]
        if ai == 0.0:
            continue
        for j in range(8):
            bj = b[j]
            if bj == 0.0:
                continue
            k = _MUL_TABLE[i][j]
            s = _SIGN_TABLE[i][j]
            out[k] += s * ai * bj
    return out


def octonion_conj(a: Octonion) -> List[float]:
    """Octonionic conjugate: negates imaginary basis components e1..e7."""
    return [a[0]] + [-x for x in a[1:8]]


def octonion_norm_sq(a: Octonion) -> float:
    """Squared Euclidean norm |a|^2 = sum(a_i^2)."""
    return sum(x * x for x in a)


def octonion_norm(a: Octonion) -> float:
    """Euclidean norm |a| = sqrt(sum(a_i^2))."""
    return math.sqrt(octonion_norm_sq(a))


def octonion_real(a: Octonion) -> float:
    """Scalar real part e0."""
    return float(a[0])


def metatron_determinant_diagonal(state: Sequence[float]) -> float:
    """
    Metatron determinant for a 3-element real diagonal quantum state.

    Given diagonal state (a, b, c):
        M = diag(a, b, c)
        det(M) = a * b * c

    Note on the cofactor expansion:
        det = a * (b * c - 0) - b * (a * c - 0) + c * (a * b - 0)
            = abc - abc + abc
            = abc
    """
    if len(state) != 3:
        raise ValueError(f"State must have exactly 3 components, got {len(state)}")
    a, b, c = state[0], state[1], state[2]
    return float(a * b * c)


def jordan_determinant(
    diag: Sequence[float],
    off_diag: Sequence[Octonion] = ((0.0,) * 8, (0.0,) * 8, (0.0,) * 8),
) -> float:
    """
    Freudenthal cubic determinant (cubic norm) on J3(O) (Albert Algebra):

    Matrix representation:
        X = [  xi_1    x_3    x_2* ]
            [  x_3*   xi_2    x_1  ]
            [   x_2   x_1*   xi_3  ]

    where xi_1, xi_2, xi_3 in R (diag)
    and   x_1, x_2, x_3 in O (off_diag octonions)

    det(X) = xi_1*xi_2*xi_3
           - xi_1*|x_1|^2 - xi_2*|x_2|^2 - xi_3*|x_3|^2
           + 2 * Re(x_1 * (x_2 * x_3))

    In the real diagonal limit (off_diag = 0):
        det(X) = xi_1 * xi_2 * xi_3 = a * b * c
    """
    if len(diag) != 3:
        raise ValueError(f"diag must have 3 components, got {len(diag)}")
    if len(off_diag) != 3:
        raise ValueError(f"off_diag must have 3 octonions, got {len(off_diag)}")

    xi1, xi2, xi3 = float(diag[0]), float(diag[1]), float(diag[2])
    x1, x2, x3 = off_diag[0], off_diag[1], off_diag[2]

    # |x_i|^2 terms
    n1_sq = octonion_norm_sq(x1)
    n2_sq = octonion_norm_sq(x2)
    n3_sq = octonion_norm_sq(x3)

    # 2 * Re(x1 * (x2 * x3))
    x23 = octonion_mul(x2, x3)
    x123 = octonion_mul(x1, x23)
    re_triple = octonion_real(x123)

    return (
        xi1 * xi2 * xi3
        - xi1 * n1_sq
        - xi2 * n2_sq
        - xi3 * n3_sq
        + 2.0 * re_triple
    )


if __name__ == "__main__":
    # Self-test verification
    diag_state = (2.0, 3.0, 5.0)
    det_diag = metatron_determinant_diagonal(diag_state)
    assert math.isclose(det_diag, 30.0), f"Expected 30.0, got {det_diag}"

    det_jordan = jordan_determinant(diag_state)
    assert math.isclose(det_jordan, 30.0), f"Expected 30.0, got {det_jordan}"
    print(f"Metatron & Jordan determinant self-test passed: det = {det_jordan}")
