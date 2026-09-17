#!/usr/bin/env python3
"""Tests for ScalarWaze XMRig miner."""

import importlib.util
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "scalar_waze_miner_xmrig", ROOT / "scripts/scalar_waze_miner_xmrig.py"
)
miner_mod = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = miner_mod
assert spec.loader is not None
spec.loader.exec_module(miner_mod)


class ScalarWazeMinerXMRigTests(unittest.TestCase):
    def test_simulated_benchmark_returns_improvement(self) -> None:
        controller = miner_mod.XMRigController(use_api=False)
        miner = miner_mod.ScalarWazeMiner(num_threads=4, controller=controller)
        result = miner.benchmark(duration_seconds=1)
        self.assertIn("static_efficiency", result)
        self.assertIn("conscious_efficiency", result)
        self.assertIn("improvement_percent", result)

    def test_mining_thread_step_accumulates_hashes(self) -> None:
        t = miner_mod.MiningThread(0, base_hashrate=100.0)
        t.step(10.0)
        self.assertGreater(t.hashes_completed, 0.0)

    def test_consciousness_from_history(self) -> None:
        engine = miner_mod.IITv7Engine()
        t = miner_mod.MiningThread(0)
        for i in range(8):
            t.history.append(
                {
                    "hashrate": 100 + i,
                    "cache_misses": i * 2,
                    "ipc": 1.0 + i * 0.01,
                    "cpu_time": float(i),
                }
            )
        t.compute_consciousness(engine)
        self.assertGreaterEqual(t.phi_nab, 0.0)
        self.assertLessEqual(t.phi_nab, 1.0)


if __name__ == "__main__":
    unittest.main()
