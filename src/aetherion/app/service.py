"""service.py — Unified coordinator for Aetherion Oracle & Excalibur Chain."""

from __future__ import annotations

from typing import Any

from src.aetherion.config.settings import get_settings
from src.aetherion.excalibur.client import ExcaliburClient
from src.aetherion.logging.logger import get_logger
from src.aetherion.oracle.caduceus_bridge import CaduceusBridge


class AetherionPlatformService:
    """Unified coordinator service."""

    def __init__(self) -> None:
        self.settings = get_settings()
        self.logger = get_logger("service")
        self.excalibur = ExcaliburClient(
            rpc_url=self.settings.excalibur_rpc_url,
            timeout=self.settings.excalibur_rpc_timeout,
            read_only=self.settings.excalibur_read_only,
        )
        self.oracle = CaduceusBridge()

    def get_status_overview(self) -> dict[str, Any]:
        """Return platform status summary without leaking private data."""
        return {
            "status": "operational",
            "environment": self.settings.environment,
            "read_only": self.settings.excalibur_read_only,
            "node_connected": self.excalibur.is_connected(),
            "rpc_endpoint": self.settings.excalibur_rpc_url,
            "memorial_count": len(self.oracle.get_memorials()),
        }
