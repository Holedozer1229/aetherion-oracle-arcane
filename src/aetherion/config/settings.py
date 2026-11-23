"""settings.py — Centralized configuration for Aetherion & Excalibur subsystems.

Reads configuration from environment variables with safe, defensive defaults.
Enforces read-only mode by default for blockchain node interactions.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from typing import Any


@dataclass
class Settings:
    """Application settings with secure defaults."""

    # Excalibur Node Settings
    excalibur_rpc_url: str = field(
        default_factory=lambda: os.getenv("EXCALIBUR_RPC_URL", "http://127.0.0.1:9432")
    )
    excalibur_rpc_timeout: int = field(
        default_factory=lambda: int(os.getenv("EXCALIBUR_RPC_TIMEOUT", "30"))
    )
    excalibur_status_port: int = field(
        default_factory=lambda: int(os.getenv("EXCALIBUR_STATUS_PORT", "9434"))
    )
    excalibur_status_host: str = field(
        default_factory=lambda: os.getenv("EXCALIBUR_STATUS_HOST", "127.0.0.1")
    )
    excalibur_read_only: bool = field(
        default_factory=lambda: os.getenv("EXCALIBUR_READ_ONLY", "1").lower() in ("1", "true", "yes")
    )
    excalibur_genealogy_script: str | None = field(
        default_factory=lambda: os.getenv("EXCALIBUR_GENEALOGY_SCRIPT")
    )

    # Logging & Environment
    log_level: str = field(
        default_factory=lambda: os.getenv("LOG_LEVEL", "INFO").upper()
    )
    environment: str = field(
        default_factory=lambda: os.getenv("APP_ENV", "production")
    )

    def to_safe_dict(self) -> dict[str, Any]:
        """Return non-sensitive settings dictionary suitable for logging."""
        return {
            "excalibur_rpc_url": self.excalibur_rpc_url,
            "excalibur_rpc_timeout": self.excalibur_rpc_timeout,
            "excalibur_status_port": self.excalibur_status_port,
            "excalibur_status_host": self.excalibur_status_host,
            "excalibur_read_only": self.excalibur_read_only,
            "log_level": self.log_level,
            "environment": self.environment,
        }


_settings_instance: Settings | None = None


def get_settings() -> Settings:
    """Retrieve singleton Settings instance."""
    global _settings_instance
    if _settings_instance is None:
        _settings_instance = Settings()
    return _settings_instance
