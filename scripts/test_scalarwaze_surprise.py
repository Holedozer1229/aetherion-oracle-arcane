#!/usr/bin/env python3
"""Tests for ScalarWaze surprise."""

import importlib.util
import sys
import unittest
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "scalarwaze_surprise", ROOT / "scripts/scalarwaze_surprise.py"
)
sur = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = sur
assert spec.loader is not None
spec.loader.exec_module(sur)


class SurpriseTests(unittest.TestCase):
    def test_fano_sqrt7_spectrum(self) -> None:
        reveal = sur.fano_spectral_reveal()
        self.assertTrue(reveal["paper_claim_matches"])
        self.assertAlmostEqual(reveal["sqrt7"], np.sqrt(7), places=6)

    def test_hunt_finds_goldilocks_key(self) -> None:
        secp = sur.load_secp()
        hunt = sur.hunt_goldilocks_key(secp, key_bits=16, seed=0, max_tries=10_000)
        self.assertNotIn("error", hunt)
        self.assertGreaterEqual(hunt["phi"], sur.GOLDILOCKS_MIN)
        self.assertLessEqual(hunt["phi"], sur.GOLDILOCKS_MAX)


if __name__ == "__main__":
    unittest.main()
