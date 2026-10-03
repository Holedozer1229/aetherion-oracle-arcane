#!/usr/bin/env python3
"""Tests for ScalarWaze POC (Proof of Oriented Consciousness)."""

import importlib.util
import sys
import unittest
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("scalarwaze_poc", ROOT / "scripts/scalarwaze_poc.py")
poc_mod = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = poc_mod
assert spec.loader is not None
spec.loader.exec_module(poc_mod)


class PocTests(unittest.TestCase):
    def test_flat_hashrate_zero_poc(self) -> None:
        hist = [{"hashrate": 100.0}] * 7
        self.assertAlmostEqual(poc_mod.compute_poc(hist), 0.0, places=6)

    def test_varying_hashrate_positive_poc(self) -> None:
        hist = [{"hashrate": 50 + i * 10} for i in range(7)]
        v = poc_mod.compute_poc(hist)
        self.assertGreater(v, 0.1)
        self.assertLess(v, 1.0)

    def test_raw_float_history(self) -> None:
        hist = [float(i) for i in range(7)]
        self.assertGreater(poc_mod.compute_poc(hist), 0.0)

    def test_oriented_skew_sqrt7(self) -> None:
        S = poc_mod.oriented_fano_skew()
        mags = sorted(abs(x) for x in np.linalg.eigvals(S))
        self.assertAlmostEqual(mags[-1], np.sqrt(7), places=4)


if __name__ == "__main__":
    unittest.main()
