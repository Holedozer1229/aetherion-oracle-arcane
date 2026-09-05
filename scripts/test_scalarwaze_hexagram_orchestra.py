#!/usr/bin/env python3
"""Tests for 8-hex vortex orchestra."""

import importlib.util
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


def _load(name: str, rel: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


orch = _load("scalarwaze_hexagram_orchestra", "scripts/scalarwaze_hexagram_orchestra.py")
hex53 = _load("scalarwaze_hexagram53", "scripts/scalarwaze_hexagram53.py")


class HexagramVortexTests(unittest.TestCase):
    def test_vortex_size_eight(self) -> None:
        self.assertEqual(orch.VORTEX_SIZE, 8)
        self.assertEqual(len(orch.MERGE_HEXAGRAMS), 8)

    def test_vortex_numbers(self) -> None:
        self.assertEqual(
            orch.VORTEX_HEXAGRAM_NUMBERS,
            (1, 2, 17, 35, 46, 53, 62, 63),
        )

    def test_rotation_wraps_at_eight(self) -> None:
        self.assertEqual(orch.active_hexagram(0).number, 1)
        self.assertEqual(orch.active_hexagram(7).number, 63)
        self.assertEqual(orch.active_hexagram(8).number, 1)

    def test_vortex_angle(self) -> None:
        self.assertEqual(orch.vortex_angle_deg(0), 0.0)
        self.assertEqual(orch.vortex_angle_deg(2), 90.0)

    def test_orchestra_sequence(self) -> None:
        seq = orch.hexagram_orchestra_sequence(16)
        self.assertEqual(len(seq), 16)

    def test_worker_suffix_compact(self) -> None:
        self.assertEqual(orch.WORKER_SUFFIX, "hex8vortex")

    def test_coinbase_tag_has_all_eight(self) -> None:
        for n in (1, 2, 17, 35, 46, 53, 62, 63):
            self.assertIn(str(n), orch.COINBASE_TAG)

    def test_metadata_kind(self) -> None:
        m = orch.hexagram_orchestra_metadata()
        self.assertEqual(m["kind"], "hexagram-vortex-8")

    def test_backward_compat_hex53(self) -> None:
        self.assertEqual(hex53.HEXAGRAM_NUMBER, 53)
        m = hex53.hexagram53_metadata()
        self.assertEqual(len(m["hexagrams"]), 8)


if __name__ == "__main__":
    unittest.main()
