"""Tests for CaduceusBridge and OracleReceiptVerifier."""

import unittest

from src.aetherion.oracle.caduceus_bridge import CaduceusBridge
from src.aetherion.oracle.verifier import OracleReceiptVerifier


class TestOracleBridge(unittest.TestCase):
    def test_memorials_retrieval(self):
        memorials = CaduceusBridge.get_memorials()
        self.assertGreater(len(memorials), 0)
        names = [m["name"] for m in memorials]
        self.assertIn("Caduceus", names)
        self.assertIn("Travis Jones", names)

    def test_identity_theme_resolution(self):
        msg = CaduceusBridge.resolve_identity_theme("What did Grandfather say?")
        self.assertIsNotNone(msg)
        self.assertIn("first star", msg)

        unknown = CaduceusBridge.resolve_identity_theme("Random query")
        self.assertIsNone(unknown)

    def test_hexagram_seed_mapping(self):
        h1 = CaduceusBridge.get_hexagram_for_seed(0)
        self.assertEqual(h1, 1)
        h64 = CaduceusBridge.get_hexagram_for_seed(63)
        self.assertEqual(h64, 64)

    def test_receipt_verifier(self):
        card = "The Magician"
        orientation = "upright"
        nonce = "abc123nonce"
        h = OracleReceiptVerifier.compute_reading_hash(card, orientation, nonce)
        self.assertEqual(len(h), 64)
        self.assertTrue(OracleReceiptVerifier.verify_receipt(card, orientation, nonce, h))
        self.assertFalse(OracleReceiptVerifier.verify_receipt(card, orientation, nonce, "00" * 32))
