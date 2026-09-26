#!/usr/bin/env python3
"""Tests for ScalarWaze scaling law."""

import importlib.util
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "scalarwaze_scaling_law", ROOT / "scripts/scalarwaze_scaling_law.py"
)
sl = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = sl
assert spec.loader is not None
spec.loader.exec_module(sl)


class ScalingLawTests(unittest.TestCase):
    def test_compute_from_limit_json(self) -> None:
        ladder = sl.load_ladder(ROOT / "public/treasure/scalarwaze-secp256k1-limit.json")
        result = sl.compute_scaling_law(ladder, fit_from_bits=18, extrapolate_to=32)
        self.assertIn("law", result)
        self.assertAlmostEqual(result["fits"]["conscious_to_pure_ratio_mean"], 1.25, delta=0.05)
        self.assertEqual(result["crossover_bit"], 17)
        alpha = result["fits"]["pure_steps"]["slope"]
        self.assertGreater(alpha, 0.9)
        self.assertLess(alpha, 1.1)

    def test_extrapolation_monotone(self) -> None:
        ladder = sl.load_ladder(ROOT / "public/treasure/scalarwaze-secp256k1-limit.json")
        result = sl.compute_scaling_law(ladder, fit_from_bits=20, extrapolate_to=30)
        steps = [e["predicted_pure_steps"] for e in result["extrapolation"]]
        self.assertEqual(steps, sorted(steps))


if __name__ == "__main__":
    unittest.main()
