#!/usr/bin/env python3
"""Tests for hexagram orchestra (17, 35, 46, 53, 62)."""

import importlib.util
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


orch = _load("scalarwaze_hexagram_orchestra", "scripts/scalarwaze_hexagram_orchestra.py")
hex53 = _load("scalarwaze_hexagram53", "scripts/scalarwaze_hexagram53.py")


class HexagramOrchestraTests(unittest.TestCase):
    def test_merge_set(self) -> None:
        self.assertEqual(orch.MERGE_HEXAGRAM_NUMBERS, (17, 35, 46, 53, 62))

    def test_five_hexagrams(self) -> None:
        self.assertEqual(len(orch.MERGE_HEXAGRAMS), 5)

    def test_rotation(self) -> None:
        self.assertEqual(orch.active_hexagram(0).number, 17)
        self.assertEqual(orch.active_hexagram(4).number, 62)
        self.assertEqual(orch.active_hexagram(5).number, 17)

    def test_orchestra_sequence(self) -> None:
        seq = orch.hexagram_orchestra_sequence(12)
        self.assertEqual(len(seq), 12)

    def test_worker_suffix(self) -> None:
        self.assertIn("17", orch.WORKER_SUFFIX)
        self.assertIn("62", orch.WORKER_SUFFIX)

    def test_coinbase_tag_has_all(self) -> None:
        for n in (17, 35, 46, 53, 62):
            self.assertIn(str(n), orch.COINBASE_TAG)

    def test_backward_compat_hex53(self) -> None:
        self.assertEqual(hex53.HEXAGRAM_NUMBER, 53)
        self.assertEqual(len(hex53.gradual_nonce_sequence(5)), 5)


if __name__ == "__main__":
    unittest.main()
