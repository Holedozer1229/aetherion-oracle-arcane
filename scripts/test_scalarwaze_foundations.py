#!/usr/bin/env python3
"""Tests for Scalar Waze v1.1 foundations."""

import importlib.util
import sys
import unittest
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "scalarwaze_foundations", ROOT / "scripts/scalarwaze_foundations.py"
)
sf = importlib.util.module_from_spec(spec)
assert spec.loader is not None
sys.modules["scalarwaze_foundations"] = sf
spec.loader.exec_module(sf)


class ScalarWazeFoundationsTests(unittest.TestCase):
    def test_fano_steane_isomorphism(self) -> None:
        self.assertTrue(sf.fano_steane_isomorphism_holds())

    def test_commutator_spectrum(self) -> None:
        spectral = sf.fano_commutator_spectral_signature()
        self.assertTrue(spectral["self_dual_incidence_commutator_zero"])
        self.assertEqual(spectral["zero_multiplicity"], 7)

    def test_phi_nab_bounded(self) -> None:
        T = np.random.default_rng(0).random((7, 7))
        col_sums = T.sum(axis=0)
        T = T / col_sums
        nab = sf.phi_nab(T)
        self.assertGreaterEqual(nab, 0.0)
        self.assertLessEqual(nab, 1.0)


if __name__ == "__main__":
    unittest.main()
