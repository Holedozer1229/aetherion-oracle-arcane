#!/usr/bin/env python3
"""Tests for merge-miner advanced chipset orchestration."""

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_merge_chipset import (  # noqa: E402
    MergeChipsetOrchestrator,
    extranonce2_lanes,
    _sha256d_from_prefix,
)

chip = sys.modules["scripts.scalarwaze_merge_chipset"]


class MergeChipsetTests(unittest.TestCase):
    def test_orchestrator_batch(self) -> None:
        orch = chip.MergeChipsetOrchestrator(job_seal="test")
        batch = orch.next_batch(20)
        self.assertEqual(len(batch), 20)
        self.assertEqual(len(set(batch)), len(batch))

    def test_iter_nonces_stream(self) -> None:
        orch = chip.MergeChipsetOrchestrator(job_seal="stream")
        got = list(orch.iter_nonces(15))
        self.assertEqual(len(got), 15)

    def test_status_has_all_modes(self) -> None:
        st = chip.MergeChipsetOrchestrator().status()
        self.assertEqual(st["kind"], "scalarwaze-merge-chipset")
        self.assertEqual(len(st["activeModes"]), 7)
        self.assertEqual(len(st["hexagramOrchestra"]["numbers"]), 8)
        self.assertEqual(st["hexagramOrchestra"]["kind"], "hexagram-vortex-8")

    def test_sha256d_prefix(self) -> None:
        prefix = b"\x00" * 76
        h = chip._sha256d_from_prefix(prefix, 12345)
        self.assertEqual(len(h), 32)

    def test_extranonce2_lanes(self) -> None:
        lanes = chip.extranonce2_lanes(4, 6)
        self.assertGreaterEqual(len(lanes), 2)
        self.assertTrue(all(len(l) == 8 for l in lanes))


if __name__ == "__main__":
    unittest.main()
