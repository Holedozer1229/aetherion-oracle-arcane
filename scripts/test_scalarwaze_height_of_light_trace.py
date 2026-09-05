#!/usr/bin/env python3
"""Tests for 6D Height of Light null trace orchestration."""

from __future__ import annotations

import unittest

from scripts.scalarwaze_height_of_light_trace import (
    apply_null_trace,
    nonce_offset_from_H_L,
    resonance_band_label,
    theta_lanes,
    trace_from_job,
)


class TestHeightOfLightTrace(unittest.TestCase):
    def _sample_job(self, job_id: str = "00006d51") -> dict:
        return {
            "job_id": job_id,
            "prev_hash": "a8f5058d0131aa46" + "00" * 24,
            "nbits": "17023cc1",
            "ntime": "68bad001",
        }

    def test_trace_deterministic(self) -> None:
        job = self._sample_job()
        t1 = trace_from_job(job)
        t2 = trace_from_job(job)
        self.assertEqual(t1.H_L, t2.H_L)
        self.assertEqual(t1.theta_L, t2.theta_L)

    def test_nonce_offset_seeded(self) -> None:
        trace = trace_from_job(self._sample_job())
        off = nonce_offset_from_H_L(trace, 0)
        self.assertGreaterEqual(off, 0)
        self.assertLess(off, 2**32)

    def test_theta_lanes_unique(self) -> None:
        trace = trace_from_job(self._sample_job())
        lanes = theta_lanes(4, 4, trace)
        self.assertGreaterEqual(len(lanes), 2)
        self.assertEqual(len(lanes), len(set(lanes)))

    def test_null_trace_segment(self) -> None:
        hol = apply_null_trace(self._sample_job(), "00006d50", 3, 4, lane_count=4)
        self.assertEqual(hol["segment"]["segmentIndex"], 3)
        self.assertEqual(hol["segment"]["prevJobId"], "00006d50")
        self.assertIn("nonceOffset", hol)
        self.assertEqual(len(hol["extranonce2Lanes"]), hol["laneCount"])

    def test_resonance_bands(self) -> None:
        self.assertEqual(resonance_band_label(0.0), "classical-light")
        self.assertEqual(resonance_band_label(0.28), "quantum-resonance-corridor")


if __name__ == "__main__":
    unittest.main()
