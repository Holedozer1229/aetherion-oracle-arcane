#!/usr/bin/env python3
"""Tests for PoC Stratum merge-mining proxy."""

import importlib.util
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

spec = importlib.util.spec_from_file_location("poc_merge_proxy", ROOT / "scripts/poc_merge_proxy.py")
mp = importlib.util.module_from_spec(spec)
sys.modules["poc_merge_proxy"] = mp
assert spec.loader is not None
spec.loader.exec_module(mp)


class PoCMergeProxyTests(unittest.TestCase):
    def test_hash_meets_difficulty_easy(self) -> None:
        self.assertTrue(mp.hash_meets_difficulty("00" * 32, 1))
        self.assertFalse(mp.hash_meets_difficulty("ff" * 32, 10**12))

    def test_patch_blob_nonce(self) -> None:
        blob = "aa" * 50
        out = mp.patch_blob_nonce(blob, "01020304", offset=39)
        raw = bytes.fromhex(out)
        self.assertEqual(raw[39:43], bytes.fromhex("01020304"))

    def test_stratum_login_and_poc_share(self) -> None:
        proxy = mp.MergeMiningProxy(
            wallet=mp.MINER_ADDRESS,
            simulate=True,
            poc_difficulty=0.25,
            share_difficulty=1,
            storage=None,
        )
        server = mp.StratumServer(proxy, "127.0.0.1", 0)
        port = server.start()
        try:
            demo = mp.stratum_roundtrip("127.0.0.1", port, mp.MINER_ADDRESS, nonce="0000000b")
            self.assertEqual(demo["login"]["result"]["status"], "OK")
            self.assertIn("blob", demo["login"]["result"]["job"])
            self.assertEqual(demo["submit"]["result"]["status"], "OK")
            self.assertTrue(demo["submit"]["poc"]["poc_ok"])
        finally:
            server.stop()

    def test_target_hex_length(self) -> None:
        self.assertEqual(len(mp.difficulty_to_target_hex32(1000)), 8)

    def test_triplebit_daemon_url(self) -> None:
        self.assertEqual(
            mp.resolve_daemon_url(preset="triplebit"),
            "https://xmr.triplebit.org:443",
        )


if __name__ == "__main__":
    unittest.main()
