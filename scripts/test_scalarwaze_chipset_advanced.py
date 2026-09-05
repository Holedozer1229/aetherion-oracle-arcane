#!/usr/bin/env python3
"""Tests for advanced chipset λ·(75/17) + arctan(2) orchestration."""

import importlib.util
import math
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def _load(name: str, rel: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


adv = _load("scalarwaze_chipset_advanced", "scripts/scalarwaze_chipset_advanced.py")


class ChipsetAdvancedTests(unittest.TestCase):
    def test_constants(self) -> None:
        self.assertAlmostEqual(adv.PHASE_ATAN2, math.atan(2), places=10)
        self.assertAlmostEqual(adv.THETA_75_17, 75 / 17, places=10)
        self.assertAlmostEqual(adv.CHIPSET_LAMBDA, 0.33333333326, places=10)

    def test_enhanced_phase_includes_lambda_theta(self) -> None:
        epr = "a" * 64
        theta = adv.enhanced_entanglement_phase(epr, 0.0, 0.0, poc=0.3)
        base = adv.PHASE_ATAN2 + adv.CHIPSET_LAMBDA * adv.THETA_75_17
        self.assertGreater(theta, base * 0.5)

    def test_searcher_advances(self) -> None:
        s = adv.ChipsetAdvancedSearcher(seed=1)
        p1, e1 = s.next_pair("00" * 80, height=100, poc=0.3)
        p2, e2 = s.next_pair("00" * 80, height=100, poc=0.3)
        self.assertNotEqual((p1, e1), (p2, e2))

    def test_all_modes_listed(self) -> None:
        self.assertEqual(len(adv.ADVANCED_MODES), 7)

    def test_status_kind(self) -> None:
        s = adv.ChipsetAdvancedSearcher(seed=0)
        st = s.status("ab" * 40, height=1, poc=0.2)
        self.assertEqual(st["kind"], "scalarwaze-chipset-advanced")
        self.assertIn("lambda", st["constants"])


if __name__ == "__main__":
    unittest.main()
