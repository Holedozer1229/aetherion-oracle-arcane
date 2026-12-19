"""__main__.py — Entrypoint for Aetherion & Excalibur production services daemon.

Usage:
    python -m src.aetherion
    python -m src.aetherion --status
    python -m src.aetherion --port 9434
"""

from __future__ import annotations

import argparse
import sys
import time

from src.aetherion.app.service import AetherionPlatformService
from src.aetherion.config.settings import get_settings
from src.aetherion.excalibur.adapters.node_client import NodeClient
from src.aetherion.excalibur.adapters.status_api import StatusAPI
from src.aetherion.logging.logger import configure_logging, get_logger
from src.aetherion.ui.terminal import render_status_banner


def main() -> None:
    parser = argparse.ArgumentParser(description="Aetherion-Excalibur Production Infrastructure Daemon")
    parser.add_argument("--status", action="store_true", help="Print status banner and exit")
    parser.add_argument("--port", type=int, default=None, help="Port for Status API server")
    parser.add_argument("--host", type=str, default="127.0.0.1", help="Host interface for Status API server")
    args = parser.parse_args()

    settings = get_settings()
    configure_logging(level=settings.log_level)
    logger = get_logger("daemon")

    service = AetherionPlatformService()
    overview = service.get_status_overview()

    if args.status:
        print(render_status_banner(overview))
        sys.exit(0)

    port = args.port or settings.excalibur_status_port
    host = args.host or settings.excalibur_status_host

    print(render_status_banner(overview))
    logger.info(f"Starting Excalibur Status API server on http://{host}:{port}/api/status")

    node_client = NodeClient(
        url=settings.excalibur_rpc_url,
        timeout=settings.excalibur_rpc_timeout,
        read_only=settings.excalibur_read_only,
    )

    status_server = StatusAPI(
        node_client=node_client,
        port=port,
        host=host,
    )

    try:
        status_server.start()
        logger.info(f"Production daemon operational (Read-Only: {settings.excalibur_read_only}). Press Ctrl+C to terminate.")
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        logger.info("Gracefully shutting down production daemon...")
        status_server.stop()
        logger.info("Shutdown complete.")


if __name__ == "__main__":
    main()
