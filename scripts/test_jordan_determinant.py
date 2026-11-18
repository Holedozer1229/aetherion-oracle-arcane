#!/usr/bin/env python3
"""
Unit tests for SphinxOS & Ternary Jordan/Metatron Determinant Engines.
Author: Travis Dale Jones <sphinxqasi@gmail.com>
"""

import math
import unittest
import sys
from pathlib import Path

# Add project root and ternary directory to path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "hardware" / "aetherion-qai" / "ternary"))

from sphinxos.jordan import (
    metatron_determinant_diagonal,
    jordan_determinant,
    octonion_mul,
    octonion_conj,
    octonion_norm_sq,
    octonion_real,
    FANO_LINES,
)
import jordan as ternary_jordan


class TestJordanDeterminant(unittest.TestCase):

    def test_diagonal_metatron_determinant(self):
        state = (2.0, 3.0, 5.0)
        self.assertAlmostEqual(metatron_determinant_diagonal(state), 30.0)
        self.assertAlmostEqual(ternary_jordan.metatron_determinant_diagonal(state), 30.0)

    def test_diagonal_jordan_determinant(self):
        diag = (1.5, -2.0, 4.0)
        expected = 1.5 * (-2.0) * 4.0
        self.assertAlmostEqual(jordan_determinant(diag), expected)
        self.assertAlmostEqual(ternary_jordan.jordan_determinant(diag), expected)

    def test_fano_multiplication(self):
        # Basis vector e1 and e2 on line (0, 1, 3) -> e1 * e2 = e4 (indices 1, 2, 4 in 1-based, or Fano line)
        # Check that e_i^2 = -1 for imaginary units
        e1 = [0.0] * 8
        e1[1] = 1.0
        e1_sq = octonion_mul(e1, e1)
        self.assertAlmostEqual(e1_sq[0], -1.0)
        for i in range(1, 8):
            self.assertAlmostEqual(e1_sq[i], 0.0)

    def test_jordan_determinant_with_off_diagonals(self):
        diag = (1.0, 1.0, 1.0)
        # Choose off-diagonals with known norms
        # x1 = [0, 0.5, 0, ...] -> |x1|^2 = 0.25
        x1 = [0.0] * 8
        x1[1] = 0.5
        x2 = [0.0] * 8
        x3 = [0.0] * 8
        det = jordan_determinant(diag, (x1, x2, x3))
        # 1*1*1 - 1*0.25 - 0 - 0 + 0 = 0.75
        self.assertAlmostEqual(det, 0.75)


if __name__ == "__main__":
    unittest.main()
