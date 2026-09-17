#!/usr/bin/env python3
"""Tests for hexagram 53 gradual nonce orchestration."""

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


hex53 = _load("scalarwaze_hexagram53", "scripts/scalarwaze_hexagram53.py")
orch = _load("scalarwaze_hexagram_orchestra", "scripts/scalarwaze_hexagram_orchestra.py")
hdr = _load("scalarwaze_auxpow_header", "scripts/scalarwaze_auxpow_header.py")


class Hexagram53Tests(unittest.TestCase):
    def test_number_is_53(self) -> None:
        self.assertEqual(hex53.HEXAGRAM_NUMBER, 53)

    def test_gradual_step_positive(self) -> None:
        self.assertGreater(hex53.GRADUAL_STEP, 0)

    def test_gradual_sequence_length(self) -> None:
        seq = hex53.gradual_nonce_sequence(10)
        self.assertEqual(len(seq), 10)
        self.assertEqual(len(set(seq)), 10)

    def test_coinbase_tag_has_chinese(self) -> None:
        self.assertIn("漸", hex53.COINBASE_TAG)
        self.assertIn("53", hex53.COINBASE_TAG)

    def test_metadata_includes_vortex(self) -> None:
        m = hex53.hexagram53_metadata()
        self.assertIn("hexagrams", m)
        self.assertEqual(m["kind"], "hexagram-vortex-8")
        self.assertEqual(len(m["hexagrams"]), 8)

    def test_namecoin_commitment_magic(self) -> None:
        h = bytes(range(32))
        c = hdr.build_namecoin_merged_commitment(h)
        self.assertTrue(c.startswith(hdr.MERGED_MINING_MAGIC))
        self.assertEqual(c[4:8], b"\x01\x00\x00\x00")


if __name__ == "__main__":
    unittest.main()
