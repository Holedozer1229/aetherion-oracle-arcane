"""verifier.py — Cryptographic verification of oracle receipts and ATART hashes."""

from __future__ import annotations

import hashlib


class OracleReceiptVerifier:
    """Verifies that an on-chain or local receipt matches its canonical input payload."""

    @staticmethod
    def compute_reading_hash(card_name: str, orientation: str, nonce: str) -> str:
        payload = f"{card_name}:{orientation}:{nonce}".encode("utf-8")
        return hashlib.sha256(payload).hexdigest()

    @staticmethod
    def verify_receipt(card_name: str, orientation: str, nonce: str, expected_hash: str) -> bool:
        calculated = OracleReceiptVerifier.compute_reading_hash(card_name, orientation, nonce)
        return calculated.lower() == expected_hash.strip().lower()
