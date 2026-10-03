#!/usr/bin/env python3
"""Tests for ScalarWaze secp256k1 kangaroo."""

import importlib.util
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "scalarwaze_secp256k1_kangaroo", ROOT / "scripts/scalarwaze-secp256k1-kangaroo.py"
)
sw = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = sw
assert spec.loader is not None
spec.loader.exec_module(sw)


class Secp256k1KangarooTests(unittest.TestCase):
    def test_generator_on_curve(self) -> None:
        p = sw.G
        lhs = (p.y * p.y) % sw.P
        rhs = (p.x * p.x * p.x + sw.A * p.x + sw.B) % sw.P
        self.assertEqual(lhs, rhs)

    def test_consciousness_phi_range(self) -> None:
        phi = sw.consciousness_phi(sw.G)
        self.assertGreaterEqual(phi, 0.0)
        self.assertLess(phi, 1.0)

    def test_kangaroo_finds_small_key(self) -> None:
        k = 12345
        target = sw.mul_point(k, sw.G)
        kang = sw.Kangaroo(sw.G, sw.ORDER, jump_bits=6, conscious=False)
        found, steps = kang.search(target, 1, 20000, max_steps=200_000)
        self.assertEqual(found, k)
        self.assertGreater(steps, 0)

    def test_quick_test_12bit(self) -> None:
        result = sw.quick_test(key_bits=12, max_steps=100_000, seed=0, jump_bits=6)
        self.assertTrue(result["pure"]["success"])

    def test_push_limit_single_level(self) -> None:
        result = sw.push_limit(min_bits=12, max_bits=12, seed=0, jump_bits=6, timeout_per_bit=60.0)
        self.assertEqual(result["peak_bits_solved"], 12)
        self.assertEqual(result["summary"]["levels_solved"], 1)


if __name__ == "__main__":
    unittest.main()
