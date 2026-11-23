"""Tests for Excalibur NodeClient, VerifierClient, StatusAPI, and LockVerifier."""

import unittest
from unittest.mock import MagicMock, patch

from src.aetherion.excalibur.adapters.node_client import NodeClient, NodeClientError
from src.aetherion.excalibur.adapters.status_api import StatusAPI
from src.aetherion.excalibur.client import ExcaliburClient
from src.aetherion.excalibur.verifier import LockVerifier


class TestExcaliburAdapters(unittest.TestCase):
    def test_node_client_connection_failure(self):
        client = NodeClient("http://127.0.0.1:19999", timeout=1)
        with self.assertRaises(NodeClientError):
            client.get_block_count()

    def test_read_only_mutation_guard(self):
        client = NodeClient("http://127.0.0.1:9432", read_only=True)
        with self.assertRaises(PermissionError):
            client.call("sendrawtransaction", ["01000000..."])

    def test_lock_verifier_valid_commitment(self):
        script_hex = "00140123456789abcdef0123456789abcdef01234567"
        import hashlib
        expected_hash = hashlib.sha256(bytes.fromhex(script_hex)).hexdigest()

        res = LockVerifier.verify_p2wsh_commitment(script_hex, expected_hash)
        self.assertTrue(res.valid)
        self.assertEqual(res.commitment_hash, expected_hash)

    def test_lock_verifier_invalid_hash(self):
        script_hex = "00140123456789abcdef0123456789abcdef01234567"
        res = LockVerifier.verify_p2wsh_commitment(script_hex, "deadbeef" * 8)
        self.assertFalse(res.valid)

    def test_status_api_build_status(self):
        mock_node = MagicMock()
        mock_node.get_block_count.return_value = 100
        mock_node.get_best_block_hash.return_value = "000000abc"
        mock_node.get_peer_info.return_value = [{"addr": "1.2.3.4"}]
        mock_node.read_only = True

        status_api = StatusAPI(mock_node, port=9435)
        st = status_api.build_status()
        self.assertTrue(st["online"])
        self.assertEqual(st["height"], 100)
        self.assertEqual(st["peer_count"], 1)
        self.assertTrue(st["read_only"])

    def test_excalibur_high_level_client_mocked(self):
        client = ExcaliburClient(rpc_url="http://127.0.0.1:9432", read_only=True)
        with patch.object(client._adapter, "get_block_count", return_value=42):
            self.assertEqual(client.get_height(), 42)
            self.assertTrue(client.is_connected())
