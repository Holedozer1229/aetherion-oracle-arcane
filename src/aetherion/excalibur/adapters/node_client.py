"""node_client.py — JSON-RPC client for the Excalibur node.

Communicates with the node via HTTP JSON-RPC with strict timeouts.
Enforces read-only protections by default.
"""
from __future__ import annotations

import json
import socket
import urllib.error
import urllib.request
from typing import Any


class NodeClientError(Exception):
    """Raised when the node RPC call fails."""


class NodeClient:
    """Lightweight, safe JSON-RPC client for the Excalibur blockchain node.

    Usage:
        client = NodeClient("http://127.0.0.1:9432", read_only=True)
        height = client.get_block_count()
    """

    MUTATING_METHODS = {
        "sendrawtransaction",
        "submitblock",
        "generate",
        "generatetoaddress",
    }

    def __init__(
        self,
        url: str = "http://127.0.0.1:9432",
        timeout: int = 30,
        read_only: bool = True,
    ) -> None:
        self.url = url.rstrip("/")
        self.timeout = timeout
        self.read_only = read_only
        self._id = 0

    def call(self, method: str, params: list[Any] | None = None) -> Any:
        """Make a JSON-RPC call and return the result."""
        if self.read_only and method in self.MUTATING_METHODS:
            raise PermissionError(
                f"Mutation rejected: '{method}' is disabled because Excalibur client is running in read-only mode."
            )

        self._id += 1
        payload = {
            "jsonrpc": "2.0",
            "id": self._id,
            "method": method,
            "params": params or [],
        }

        try:
            req = urllib.request.Request(
                self.url,
                data=json.dumps(payload).encode(),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                data = json.loads(resp.read().decode())
        except socket.timeout as e:
            raise NodeClientError(f"RPC {method} timed out after {self.timeout}s") from e
        except urllib.error.URLError as e:
            raise NodeClientError(f"RPC {method} failed: {e.reason}") from e
        except json.JSONDecodeError as e:
            raise NodeClientError(f"RPC {method} returned invalid JSON") from e

        if "error" in data and data["error"] is not None:
            err = data["error"]
            msg = err if isinstance(err, str) else err.get("message", "unknown error")
            raise NodeClientError(f"RPC {method}: {msg}")

        return data.get("result")

    # Convenience methods
    def get_block_count(self) -> int:
        """Return the current chain height."""
        return self.call("getblockcount")

    def get_best_block_hash(self) -> str:
        """Return the hash of the current tip."""
        return self.call("getbestblockhash")

    def get_peer_info(self) -> list[dict[str, Any]]:
        """Return connected peer information."""
        return self.call("getpeerinfo")

    def get_mempool_info(self) -> dict[str, Any]:
        """Return mempool statistics."""
        return self.call("getmempoolinfo")

    def get_balance(self) -> dict[str, Any]:
        """Return wallet balance."""
        return self.call("getbalance")

    def estimate_smart_fee(self, target: int = 2) -> dict[str, Any]:
        """Estimate fee rate for confirmation within target blocks."""
        return self.call("estimatesmartfee", [target])

    def get_network_info(self) -> dict[str, Any]:
        """Return network statistics."""
        return self.call("getnetworkinfo")
