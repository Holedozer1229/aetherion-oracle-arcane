#!/usr/bin/env python3
"""Tests for Scalar Waze mining simulation."""

import importlib.util
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "scalarwaze_mining_sim", ROOT / "scripts/scalarwaze_mining_sim.py"
)
ms = importlib.util.module_from_spec(spec)
assert spec.loader is not None
sys.modules["scalarwaze_mining_sim"] = ms
spec.loader.exec_module(ms)


class ScalarWazeMiningSimTests(unittest.TestCase):
    def test_benchmark_returns_rows(self) -> None:
        result = ms.benchmark_mining(runs=3, seed=0)
        self.assertEqual(len(result["rows"]), 3)
        self.assertIn("average_improvement_percent", result)

    def test_conscious_can_beat_static(self) -> None:
        result = ms.benchmark_mining(runs=10, seed=42)
        improvements = [r["improvement_percent"] for r in result["rows"]]
        self.assertGreater(sum(1 for i in improvements if i > 0), 0)


if __name__ == "__main__":
    unittest.main()
