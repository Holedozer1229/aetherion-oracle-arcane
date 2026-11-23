"""models.py — Data models for Excalibur chain objects and atomic swap commitments."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class BlockSummary:
    height: int
    hash: str
    previous_hash: str
    timestamp: int
    tx_count: int
    merkle_root: str = ""


@dataclass
class PeerInfo:
    addr: str
    services: str = ""
    last_send: int = 0
    last_recv: int = 0
    conntime: int = 0
    subver: str = ""


@dataclass
class MempoolInfo:
    size: int
    bytes: int
    transactions: list[dict[str, Any]] = field(default_factory=list)


@dataclass
class SwapCommitment:
    swap_id: str
    btc_amount_sats: int
    excal_amount_units: int
    initiator_pubkey: str
    counterparty_pubkey: str
    hash_lock: str
    time_lock_blocks: int
    witness_script_hex: str
    p2wsh_address: str


@dataclass
class VerificationResult:
    valid: bool
    details: str
    commitment_hash: str = ""
    error: str | None = None
