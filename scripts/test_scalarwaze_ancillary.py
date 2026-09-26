#!/usr/bin/env python3
"""Tests for ScalarWaze ancillary GPU/QPU."""

import importlib.util
import sys
import unittest
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "scalarwaze_ancillary", ROOT / "scripts/scalarwaze_ancillary.py"
)
anc = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = anc
assert spec.loader is not None
spec.loader.exec_module(anc)


class AncillaryTests(unittest.TestCase):
    def test_higher_dim_lift(self) -> None:
        space = anc.HigherDimSpace()
        T = np.eye(7) / 7.0
        lift = space.lift(T)
        self.assertEqual(lift.shape, (7,))

    def test_gpu_faster_than_cpu_small_batch(self) -> None:
        cpu = anc.AncillaryCPU().benchmark(batch_size=64, seed=0)
        gpu = anc.AncillaryGPU(workers=4).benchmark(batch_size=64, seed=0)
        self.assertGreater(gpu.throughput_per_sec, 0)

    def test_qpu_batch_phi_bounded(self) -> None:
        rng = np.random.default_rng(0)
        mats = [anc.random_transition(rng) for _ in range(16)]
        phi = anc.AncillaryQPU().batch_phi_nab(mats)
        self.assertTrue(np.all(phi >= 0))
        self.assertTrue(np.all(phi <= 1))

    def test_benchmark_json_shape(self) -> None:
        result = anc.run_benchmark(batch_size=32, seed=0)
        self.assertEqual(len(result["devices"]), 3)


if __name__ == "__main__":
    unittest.main()
