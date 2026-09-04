#!/usr/bin/env python3
"""Tests for Proof of Consciousness full node."""

import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("poc_node", ROOT / "scripts/poc_node.py")
poc = importlib.util.module_from_spec(spec)
sys.modules["poc_node"] = poc
assert spec.loader is not None
spec.loader.exec_module(poc)


class PoCNodeTests(unittest.TestCase):
    def test_poc_score_bounded(self) -> None:
        tel = poc.generate_telemetry(11, "0" * 64)
        score = poc.compute_poc(tel)
        self.assertGreater(score, 0.0)
        self.assertLessEqual(score, 1.0)

    def test_constant_telemetry_is_zero(self) -> None:
        self.assertEqual(poc.compute_poc([0.5] * 7), 0.0)

    def test_mine_and_persist(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = str(Path(tmp) / "chain.json")
            chain = poc.Blockchain(storage=path, difficulty=0.30)
            block = chain.mine_block()
            self.assertEqual(block.index, 1)
            self.assertGreaterEqual(block.poc_score(), 0.30)
            self.assertTrue(poc.validate_chain(chain.chain))
            reloaded = poc.Blockchain(storage=path)
            self.assertEqual(reloaded.get_last_block().hash, block.hash)

    def test_rejects_bad_link(self) -> None:
        chain = poc.Blockchain(persist=False, difficulty=0.30)
        mined = chain.mine_block()
        mined.previous_hash = "ff" * 32
        mined.hash = mined.compute_hash()
        self.assertFalse(chain.add_block(mined))

    def test_p2p_sync(self) -> None:
        donor = poc.Blockchain(persist=False, difficulty=0.30)
        donor.mine_block()
        receiver = poc.Blockchain(persist=False, difficulty=0.30)
        server = poc.P2PNode(donor, port=0)
        port = server.start_server()
        client = poc.P2PNode(receiver, port=0)
        try:
            self.assertTrue(client.sync_chain(f"127.0.0.1:{port}"))
            self.assertEqual(receiver.get_last_block().index, donor.get_last_block().index)
        finally:
            server.stop()


if __name__ == "__main__":
    unittest.main()
