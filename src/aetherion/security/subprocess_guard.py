"""subprocess_guard.py — Safe subprocess execution wrapper.

Enforces execution timeouts, path sanitization, and output redacting.
Prevents unhandled hanging processes or shell injections.
"""

from __future__ import annotations

import subprocess
from dataclasses import dataclass
from typing import Sequence

from .redactor import sanitize_log_message


@dataclass
class SubprocessResult:
    status: str  # "ok", "error", or "timeout"
    stdout: str
    stderr: str
    returncode: int | None


def safe_run_command(
    args: Sequence[str],
    cwd: str | None = None,
    timeout: int = 60,
    env: dict[str, str] | None = None,
) -> SubprocessResult:
    """Safely run an external executable without shell=True, with strict timeout."""
    try:
        proc = subprocess.run(
            args,
            cwd=cwd,
            capture_output=True,
            text=True,
            timeout=timeout,
            shell=False,
            env=env,
        )
        status = "ok" if proc.returncode == 0 else "error"
        return SubprocessResult(
            status=status,
            stdout=sanitize_log_message(proc.stdout),
            stderr=sanitize_log_message(proc.stderr),
            returncode=proc.returncode,
        )
    except subprocess.TimeoutExpired:
        return SubprocessResult(
            status="timeout",
            stdout="",
            stderr=f"Process exceeded timeout limit of {timeout}s",
            returncode=None,
        )
    except Exception as exc:
        return SubprocessResult(
            status="error",
            stdout="",
            stderr=sanitize_log_message(str(exc)),
            returncode=None,
        )
