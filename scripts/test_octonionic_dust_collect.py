#!/usr/bin/env python3
"""Tests for octonionic dust collection (symbolic scores only)."""

from __future__ import annotations

import importlib.util
import math
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "octonionic-dust-collect.py"
spec = importlib.util.spec_from_file_location("octonionic_dust_collect", SCRIPT)
odc = importlib.util.module_from_spec(spec)
assert spec.loader is not None
spec.loader.exec_module(odc)

CANONICAL_SEED = bytes.fromhex("94758b37c7910483ac9858d4511251db")


class OctonionicDustCollectTests(unittest.TestCase):
    def test_fano_completion_is_associative(self) -> None:
        for triple in odc.TRIPLES:
            c = odc.fano_complete(triple)
            a, b, d = odc.basis(c[0]), odc.basis(c[1]), odc.basis(c[2])
            self.assertLess(odc.associator_norm(a, b, d), 1e-12)

    def test_method1_produces_nonzero_dust_and_unique_hashes(self) -> None:
        report = odc.method1_random_mixing(CANONICAL_SEED, 15)
        self.assertGreater(report["total_dust_sats"], 0)
        hashes = {row["state_hash"] for row in report["particles"]}
        self.assertGreater(len(hashes), 1)
        self.assertAlmostEqual(report["final_state_norm"], 1.0, places=8)

    def test_method1_associator_stats_positive(self) -> None:
        report = odc.method1_random_mixing(CANONICAL_SEED, 15)
        assoc = report["associator"]
        self.assertGreater(assoc["max"], 0.0)
        self.assertGreaterEqual(assoc["mean"], assoc["min"])

    def test_method2_cycles_triples_every_seven_particles(self) -> None:
        report = odc.method2_triple_crossing(CANONICAL_SEED, 15)
        for i in range(7):
            a = report["particles"][i]["dust_sats"]
            b = report["particles"][i + 7]["dust_sats"]
            self.assertEqual(a, b)
        self.assertEqual(
            report["particles"][0]["dust_sats"],
            report["particles"][14]["dust_sats"],
        )

    def test_method2_locked_canonical_vectors(self) -> None:
        report = odc.method2_triple_crossing(CANONICAL_SEED, 7)
        norms = [row["associator_norm"] for row in report["particles"]]
        expected = [
            1.5814092151202566,
            1.306527947600854,
            0.989705399846558,
            1.521648956109346,
            1.688359201845222,
            1.5690581137504602,
            1.4877790574523313,
        ]
        for got, want in zip(norms, expected):
            self.assertAlmostEqual(got, want, places=6)

    def test_verification_within_and_across_near_zero(self) -> None:
        verify = odc.verify_associativity(CANONICAL_SEED)
        self.assertLess(verify["within_triple_123"], 1e-12)
        self.assertLess(verify["across_123_x_145"], 1e-12)

    def test_verification_three_way_positive(self) -> None:
        verify = odc.verify_associativity(CANONICAL_SEED)
        self.assertGreater(verify["three_way_123_x_145_x_267"], 0.5)
        self.assertLess(verify["three_way_123_x_145_x_267"], 2.0)

    def test_run_collection_writes_expected_shape(self) -> None:
        report = odc.run_collection(CANONICAL_SEED, 5)
        self.assertEqual(report["kind"], "octonionic-dust-collection")
        self.assertEqual(report["seed_hex"], CANONICAL_SEED.hex())
        self.assertIn("honesty", report)
        self.assertEqual(len(report["method1"]["particles"]), 5)
        self.assertEqual(len(report["method2"]["particles"]), 5)


if __name__ == "__main__":
    unittest.main()
