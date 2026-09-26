#!/usr/bin/env python3
"""Tests for ScalarWaze kangaroo benchmark."""

from __future__ import annotations

import importlib.util
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

spec = importlib.util.spec_from_file_location(
    "scalarwaze_kangaroo_benchmark", ROOT / "scripts/scalarwaze-kangaroo-benchmark.py"
)
sw = importlib.util.module_from_spec(spec)
assert spec.loader is not None
spec.loader.exec_module(sw)


class ScalarWazeKangarooTests(unittest.TestCase):
    def test_curve_generator_order(self) -> None:
        curve, G, order = sw.default_curve()
        self.assertTrue(curve.contains(G))
        self.assertGreater(order, 100)

    def test_kangaroo_finds_key_in_interval(self) -> None:
        curve, G, order = sw.default_curve()
        k = 500
        target = curve.mul(k, G)
        kang = sw.Kangaroo(curve, G, order, consciousness=False)
        found, steps = kang.search(target, 482, 965, max_steps=50_000)
        self.assertEqual(found, k)
        self.assertGreater(steps, 0)

    def test_benchmark_returns_stats(self) -> None:
        curve, G, order = sw.default_curve()
        result = sw.benchmark(curve, G, order, key_bits=8, runs=5, seed=0)
        self.assertNotIn("error", result)
        self.assertGreaterEqual(result["pure_successes"], 3)
        self.assertIn("p_value", result)

    def test_jump_function_is_point_only(self) -> None:
        curve, G, order = sw.default_curve()
        kang = sw.Kangaroo(curve, G, order)
        P = (1, 1) if curve.contains((1, 1)) else G
        self.assertEqual(kang._jump_distance(P), kang._jump_distance(P))

    def test_phi_scale_mode_applies(self) -> None:
        curve, G, order = sw.default_curve()
        k = 400
        target = curve.mul(k, G)
        kang = sw.Kangaroo(
            curve, G, order, consciousness=True, consciousness_mode="phi_scale"
        )
        found, _ = kang.search(target, 350, 500, max_steps=10_000)
        self.assertEqual(found, k)
        self.assertGreater(kang.phi_scales_applied, 0)


if __name__ == "__main__":
    unittest.main()
