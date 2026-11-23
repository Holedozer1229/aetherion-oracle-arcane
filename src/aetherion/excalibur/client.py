"""client.py — High-level typed client for Excalibur chain."""

from __future__ import annotations

from src.aetherion.config.settings import get_settings
from src.aetherion.excalibur.adapters.node_client import NodeClient
from src.aetherion.excalibur.models import MempoolInfo, PeerInfo


class ExcaliburClient:
    """High-level typed client wrapping NodeClient."""

    def __init__(
        self,
        rpc_url: str | None = None,
        timeout: int | None = None,
        read_only: bool | None = None,
    ) -> None:
        settings = get_settings()
        self.rpc_url = rpc_url or settings.excalibur_rpc_url
        self.timeout = timeout or settings.excalibur_rpc_timeout
        self.read_only = settings.excalibur_read_only if read_only is None else read_only

        self._adapter = NodeClient(
            url=self.rpc_url,
            timeout=self.timeout,
            read_only=self.read_only,
        )

    def get_height(self) -> int:
        """Get the current tip height."""
        res = self._adapter.get_block_count()
        return int(res) if res is not None else 0

    def get_tip_hash(self) -> str:
        """Get the hash of the current tip block."""
        return str(self._adapter.get_best_block_hash() or "")

    def get_peers(self) -> list[PeerInfo]:
        """Get list of connected peers."""
        raw = self._adapter.get_peer_info() or []
        peers = []
        for p in raw:
            peers.append(
                PeerInfo(
                    addr=p.get("addr", ""),
                    subver=p.get("subver", ""),
                    conntime=p.get("conntime", 0),
                )
            )
        return peers

    def get_mempool(self) -> MempoolInfo:
        """Get mempool state."""
        raw = self._adapter.get_mempool_info() or {}
        return MempoolInfo(
            size=raw.get("size", 0),
            bytes=raw.get("bytes", 0),
            transactions=raw.get("transactions", []),
        )

    def is_connected(self) -> bool:
        """Return True if node responds to basic block count request."""
        try:
            return self.get_height() >= 0
        except Exception:
            return False
