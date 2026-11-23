"""Compatibility tests ensuring consensus parameters and model invariants are preserved."""

import unittest

from src.aetherion.excalibur.models import BlockSummary, SwapCommitment
from src.aetherion.oracle.caduceus_bridge import CaduceusBridge


class TestCompatibility(unittest.TestCase):
    def test_swap_commitment_fields(self):
        swap = SwapCommitment(
            swap_id="swap-001",
            btc_amount_sats=50000,
            excal_amount_units=100,
            initiator_pubkey="02abc",
            counterparty_pubkey="03def",
            hash_lock="a" * 64,
            time_lock_blocks=144,
            witness_script_hex="0014abcd",
            p2wsh_address="bc1qtest",
        )
        self.assertEqual(swap.swap_id, "swap-001")
        self.assertEqual(swap.btc_amount_sats, 50000)
        self.assertEqual(swap.time_lock_blocks, 144)

    def test_block_summary_fields(self):
        block = BlockSummary(
            height=123,
            hash="000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f",
            previous_hash="0000000000000000000000000000000000000000000000000000000000000000",
            timestamp=1231006505,
            tx_count=1,
            merkle_root="4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b",
        )
        self.assertEqual(block.height, 123)
        self.assertEqual(block.tx_count, 1)

    def test_caduceus_33_geometry_preservation(self):
        memorials = CaduceusBridge.get_memorials()
        sqmt = next((m for m in memorials if m["name"] == "SQMT-33"), None)
        self.assertIsNotNone(sqmt)
        self.assertIn("Thirty three steps", sqmt["message"])
