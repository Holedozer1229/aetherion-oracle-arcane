"""redactor.py — Redacts private keys, seeds, passwords, and sensitive tokens."""

import re
from typing import Any

# Regex patterns for sensitive credentials
SENSITIVE_PATTERNS = [
    # Bitcoin WIF private keys (starts with 5, K, or L, 51-52 chars base58)
    re.compile(r"\b[5KL][1-9A-HJ-NP-Za-km-z]{50,51}\b"),
    # Hex private keys (64 hex characters)
    re.compile(r"\b(?:0x)?[0-9a-fA-F]{64}\b"),
    # BIP-39 mnemonic seeds (common 12 or 24 word patterns or passwords)
    re.compile(r"(?i)(password|secret|token|api_key|private_key|mnemonic|seed)\s*[:=]\s*['\"]?([^'\"\s]+)['\"]?"),
    # Bearer tokens
    re.compile(r"(?i)bearer\s+[a-zA-Z0-9_\-\.]+"),
]


def sanitize_log_message(message: str) -> str:
    """Sanitize a log message string by masking sensitive patterns."""
    sanitized = message
    for pattern in SENSITIVE_PATTERNS:
        if "password" in pattern.pattern:
            sanitized = pattern.sub(r"\1: [REDACTED]", sanitized)
        elif "bearer" in pattern.pattern.lower():
            sanitized = pattern.sub("Bearer [REDACTED]", sanitized)
        else:
            sanitized = pattern.sub("[REDACTED_KEY]", sanitized)
    return sanitized


def redact_sensitive_data(data: Any) -> Any:
    """Recursively mask sensitive values in dictionaries, lists, or strings."""
    if isinstance(data, str):
        return sanitize_log_message(data)
    if isinstance(data, dict):
        redacted_dict = {}
        for k, v in data.items():
            if any(s in k.lower() for s in ("password", "secret", "token", "private_key", "mnemonic", "seed", "wif")):
                redacted_dict[k] = "[REDACTED]"
            else:
                redacted_dict[k] = redact_sensitive_data(v)
        return redacted_dict
    if isinstance(data, (list, tuple, set)):
        redacted_list = [redact_sensitive_data(item) for item in data]
        return type(data)(redacted_list)
    return data
