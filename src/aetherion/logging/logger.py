"""logger.py — Structured logging with automatic secret redaction."""

import logging
import sys

from src.aetherion.security.redactor import sanitize_log_message


class RedactingFormatter(logging.Formatter):
    """Custom formatter that automatically strips sensitive credentials."""

    def format(self, record: logging.LogRecord) -> str:
        original = super().format(record)
        return sanitize_log_message(original)


def configure_logging(level: str = "INFO") -> None:
    """Configure root and package logger with redacting formatter."""
    handler = logging.StreamHandler(sys.stdout)
    formatter = RedactingFormatter(
        "[%(asctime)s] [%(levelname)s] [%(name)s]: %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )
    handler.setFormatter(formatter)

    logger = logging.getLogger("aetherion")
    logger.setLevel(getattr(logging, level.upper(), logging.INFO))
    logger.handlers.clear()
    logger.addHandler(handler)
    logger.propagate = False


def get_logger(name: str) -> logging.Logger:
    """Return a scoped logger under the aetherion namespace."""
    return logging.getLogger(f"aetherion.{name}")
