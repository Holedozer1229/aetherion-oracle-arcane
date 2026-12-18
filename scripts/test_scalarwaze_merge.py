#!/usr/bin/env python3
"""Tests for ScalarWaze merge worker and miner helpers."""

import importlib.util
import sys
import unittest
from unittest import mock
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def _load(name: str, rel: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


merge_worker = _load("scalarwaze_merge_worker", "scripts/scalarwaze_merge_worker.py")
merge_miner = _load("scalarwaze_merge_miner", "scripts/scalarwaze_merge_miner.py")


class MergeWorkerHashTests(unittest.TestCase):
    def test_keccak_deterministic(self) -> None:
        ctx = {"prev_hash": "ab" * 32, "ntime": "5f5e100"}
        h1 = merge_worker.keccak_hash(42, ctx)
        h2 = merge_worker.keccak_hash(42, ctx)
        self.assertEqual(h1, h2)
        self.assertEqual(len(h1), 64)

    def test_blake2b_deterministic(self) -> None:
        ctx = {"prev_hash": "cd" * 32, "ntime": "1234"}
        h = merge_worker.blake2b_hash(7, ctx)
        self.assertEqual(len(h), 64)

    def test_hash_batch_multiple_algos(self) -> None:
        response = merge_worker.hash_batch(
            {
                "nonces": [1, 2],
                "algos": ["keccak", "blake2b"],
                "generic": {"prev_hash": "00" * 64, "ntime": "0"},
            }
        )
        self.assertTrue(response["ok"])
        self.assertEqual(len(response["hashes"]["keccak"]), 2)
        self.assertEqual(len(response["hashes"]["blake2b"]), 2)

    def test_hash_batch_randomx_requires_blob(self) -> None:
        response = merge_worker.hash_batch(
            {"nonces": [1], "algos": ["randomx"], "randomx": {}}
        )
        self.assertFalse(response["ok"])

    def test_hash_batch_rejects_non_randomx_fallback(self) -> None:
        with mock.patch.object(
            merge_worker, "randomx_hash_blob", return_value=("ab" * 32, False)
        ):
            response = merge_worker.hash_batch(
                {
                    "nonces": [1],
                    "algos": ["randomx"],
                    "randomx": {"blob": "00" * 80},
                }
            )
        self.assertFalse(response["ok"])
        self.assertIn("randomx", response["errors"])


class MergeMinerConfigTests(unittest.TestCase):
    def test_default_pools_has_monero(self) -> None:
        pools = merge_miner.default_pools("192.168.1.100")
        algos = [p["algo"] for p in pools]
        self.assertIn("randomx", algos)
        self.assertIn("keccak", algos)
        self.assertIn("blake2b", algos)

    def test_bitcoin_target_scales_with_difficulty(self) -> None:
        client = merge_miner.BitcoinStratumClient("127.0.0.1", 1, "wallet")
        client.difficulty = 2.0
        t2 = client.share_target_int()
        client.difficulty = 4.0
        t4 = client.share_target_int()
        self.assertGreater(t2, t4)


if __name__ == "__main__":
    unittest.main()
