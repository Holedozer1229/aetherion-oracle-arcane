"""terminal.py — ASCII/ANSI console status renderer."""

from typing import Any


def render_status_banner(status: dict[str, Any]) -> str:
    """Format a clean terminal banner of platform state."""
    border = "=" * 62
    lines = [
        border,
        "   AETHERION ORACLE ARCANE ⚚ EXCALIBUR CHAIN PLATFORM",
        border,
        f" Operational Status: {status.get('status', 'unknown').upper()}",
        f" Environment:        {status.get('environment', 'unknown')}",
        f" Read-Only Mode:     {'READ-ONLY ACTIVE' if status.get('read_only') else 'MUTABLE'}",
        f" Node RPC Connected: {'YES' if status.get('node_connected') else 'STANDALONE'}",
        f" RPC Endpoint:       {status.get('rpc_endpoint', 'n/a')}",
        border,
    ]
    return "\n".join(lines)
