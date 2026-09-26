#!/usr/bin/env python3
"""Tests for spooky nonce arctan(2) entanglement."""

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


spooky = _load("scalarwaze_spooky_nonce", "scripts/scalarwaze_spooky_nonce.py")


class SpookyNonceTests(unittest.TestCase):
    def test_phase_atan2(self) -> None:
        self.assertAlmostEqual(spooky.PHASE_ATAN2, math.atan(2), places=10)

    def test_epr_deterministic(self) -> None:
        a = spooky.epr_pair_hash("ab" * 40, 100, 0, 0)
        b = spooky.epr_pair_hash("ab" * 40, 100, 0, 0)
        self.assertEqual(a, b)
        self.assertEqual(len(a), 64)

    def test_pair_changes(self) -> None:
        s = spooky.SpookyNonceSearcher(seed=42)
        p1, e1 = s.next_pair("00" * 80, height=1, poc=0.3)
        p2, e2 = s.next_pair("00" * 80, height=1, poc=0.3)
        self.assertNotEqual((p1, e1), (p2, e2))

    def test_nonces_to_try(self) -> None:
        s = spooky.SpookyNonceSearcher(seed=1)
        nonces = s.nonces_to_try("cd" * 40, height=0, poc=0.2)
        self.assertGreaterEqual(len(nonces), 1)
        self.assertLessEqual(len(nonces), 2)

    def test_state_kind(self) -> None:
        s = spooky.SpookyNonceSearcher(seed=0)
        st = s.state("00" * 80, height=0, poc=0.3)
        self.assertEqual(st["kind"], "scalarwaze-spooky-nonce")
        self.assertIn("berryAccumRad", st)


if __name__ == "__main__":
    unittest.main()
