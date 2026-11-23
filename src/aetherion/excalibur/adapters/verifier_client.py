"""verifier_client.py — Subprocess wrapper for genealogy_verify.py.

Runs genealogy_verify.py in a sandboxed subprocess and parses results.
Never imports consensus code directly to ensure isolation.
"""
from __future__ import annotations

import os
import sys
from typing import Any

from src.aetherion.security.subprocess_guard import safe_run_command


class VerifierError(Exception):
    """Raised when genealogy verification encounters an unrecoverable failure."""


class VerifierClient:
    """Runs genealogy_verify.py as an isolated subprocess and parses output."""

    def __init__(self, timeout: int = 120, script_path: str | None = None) -> None:
        self.timeout = timeout
        self._script = script_path or self._resolve_script_path()

    def _resolve_script_path(self) -> str:
        """Resolve genealogy_verify.py from local or peer paths."""
        env_path = os.getenv("EXCALIBUR_GENEALOGY_SCRIPT")
        if env_path and os.path.exists(env_path):
            return env_path

        # Candidate locations
        candidates = [
            os.path.abspath("genealogy_verify.py"),
            os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "genealogy_verify.py"),
            r"C:\Users\gregj\PycharmProjects\excalibur-chain\genealogy_verify.py",
        ]
        for c in candidates:
            if os.path.exists(c):
                return c

        return candidates[0]

    def verify(self) -> dict[str, Any]:
        """Run genealogy verification and return structured results."""
        if not os.path.exists(self._script):
            return {
                "status": "error",
                "output": "",
                "errors": f"genealogy_verify.py not found at {self._script}",
                "returncode": None,
            }

        res = safe_run_command(
            [sys.executable, self._script],
            timeout=self.timeout,
            cwd=os.path.dirname(self._script),
        )
        return {
            "status": res.status,
            "output": res.stdout,
            "errors": res.stderr,
            "returncode": res.returncode,
        }

    def is_chain_valid(self) -> bool:
        """Return True if genealogy verification passes."""
        result = self.verify()
        return result["status"] == "ok"
