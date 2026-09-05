#!/usr/bin/env python3
"""Tests for precognitive spooky nonce scheduler."""

from __future__ import annotations

import unittest

from scripts.scalarwaze_precognitive_nonce import PrecognitiveSpookyScheduler


class TestPrecognitiveNonce(unittest.TestCase):
    def test_lookahead_fill(self) -> None:
        sched = PrecognitiveSpookyScheduler(lookahead=32, seed=42)
        sched.on_job("ab" * 40, height=100, poc=0.3)
        self.assertGreater(len(sched.queue), 0)
        batch = sched.next_batch(8, "ab" * 40, 100, 0.3)
        self.assertEqual(len(batch), 8)

    def test_job_reset(self) -> None:
        sched = PrecognitiveSpookyScheduler(lookahead=16, seed=1)
        sched.on_job("00" * 80, 0, 0.5)
        seg1 = sched.segments
        sched.on_job("ff" * 80, 1, 0.5)
        self.assertEqual(sched.segments, seg1 + 1)


if __name__ == "__main__":
    unittest.main()
