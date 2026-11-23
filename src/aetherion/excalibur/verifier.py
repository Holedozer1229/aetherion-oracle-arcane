"""verifier.py — Bitcoin P2WSH lock commitment check.

Complies with AGENTS.md rule:
'Treat the lock verifier as a BTC P2WSH commitment check only, not HTLC
or chain validation, until an authoritative fork script specification is supplied.'
"""
from __future__ import annotations

import hashlib

from src.aetherion.excalibur.models import VerificationResult


class LockVerifier:
    """Verifies that a witness script matches its claimed SHA-256 commitment hash."""

    @staticmethod
    def verify_p2wsh_commitment(witness_script_hex: str, expected_commitment_hex: str) -> VerificationResult:
        """Verify witness script commitment via SHA-256.

        Note: Per architectural rules, this is a BTC P2WSH commitment check only,
        not full HTLC execution or chain consensus validation.
        """
        try:
            script_bytes = bytes.fromhex(witness_script_hex)
        except ValueError as exc:
            return VerificationResult(
                valid=False,
                details="Invalid hex encoding in witness script",
                error=str(exc),
            )

        calculated_hash = hashlib.sha256(script_bytes).hexdigest()
        is_match = calculated_hash.lower() == expected_commitment_hex.strip().lower()

        if is_match:
            return VerificationResult(
                valid=True,
                details="BTC P2WSH witness commitment matches SHA-256 script hash.",
                commitment_hash=calculated_hash,
            )

        return VerificationResult(
            valid=False,
            details=f"Hash mismatch: calculated {calculated_hash} != expected {expected_commitment_hex}",
            commitment_hash=calculated_hash,
            error="Commitment hash mismatch",
        )
