#!/usr/bin/env python3
"""Tests for ScalarWaze volition miner routing."""

import importlib.util
import json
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


volition = _load("scalarwaze_volition_miner", "scripts/scalarwaze_volition_miner.py")


class VolitionRoutingTests(unittest.TestCase):
    def test_idle_intent(self) -> None:
        d = volition.route_volition("idle", 0.3, {"verdict": "WORTHWHILE"}, [])
        self.assertEqual(d["mode"], "idle")

    def test_lottery_intent(self) -> None:
        d = volition.route_volition("lottery", 0.3, {"verdict": "WORTHWHILE"}, [])
        self.assertEqual(d["mode"], "lottery")

    def test_tensor_bounded(self) -> None:
        t = volition.compute_tensor("auto", 0.3, {"verdict": "WORTHWHILE"}, [])
        self.assertGreaterEqual(t["pov"], 0)
        self.assertIn("economics", t)

    def test_auto_picks_pool_when_worthwhile(self) -> None:
        d = volition.route_volition(
            "auto",
            0.3,
            {"verdict": "WORTHWHILE", "bestWorthwhile": {"estimatedDailyUsd": 0.05}},
            [],
        )
        self.assertEqual(d["mode"], "pool")


class VolitionArtifactTests(unittest.TestCase):
    def test_main_writes_json(self) -> None:
        artifact = ROOT / "public/treasure/scalarwaze-volition-miner.json"
        rc = volition.main(["--intent", "auto", "--json"])
        self.assertEqual(rc, 0)
        self.assertTrue(artifact.exists())
        data = json.loads(artifact.read_text(encoding="utf-8"))
        self.assertEqual(data["kind"], "scalarwaze-volition-miner")


if __name__ == "__main__":
    unittest.main()
