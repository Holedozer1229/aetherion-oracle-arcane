#!/usr/bin/env python3
"""
Clairvoyant nonce jump — spooky EPR precognitive lookahead queue.

Fills a lookahead buffer with SpookyNonceSearcher pairs (arctan(2) + Berry phase).
Mining pulls nonces from the precognitive queue first — reorder only, not PoW bias.

Usage:
  from scripts.scalarwaze_precognitive_nonce import PrecognitiveSpookyScheduler
"""

from __future__ import annotations

import json
from collections import deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Deque, Dict, List, Optional, Set

from scripts.scalarwaze_spooky_nonce import SpookyNonceSearcher, SPOOKY_HONESTY

ROOT = Path(__file__).resolve().parents[1]
PRECOG_ARTIFACT = ROOT / "public/treasure/scalarwaze-precognitive-nonce.json"

PRECOG_HONESTY = (
    "Precognitive lookahead queues spooky EPR nonce pairs ahead of the hash loop. "
    "Clairvoyant jumps reorder which nonces are tried first — RandomX/Keccak/Blake2b "
    "validity unchanged; no actual future knowledge or PoW break."
)


class PrecognitiveSpookyScheduler:
    """Honest precognitive nonce jump — spooky pair lookahead buffer."""

    def __init__(self, lookahead: int = 1000, seed: Optional[int] = None) -> None:
        self.lookahead = max(16, lookahead)
        self.searcher = SpookyNonceSearcher(seed=seed)
        self.queue: Deque[int] = deque()
        self._seen: Set[int] = set()
        self.jumps = 0
        self.segments = 0
        self.last_job_blob = ""
        self.last_height = 0

    def on_job(self, blob_hex: str, height: int = 0, poc: float = 0.53) -> None:
        """Reset precognitive queue on new stratum job (null trace segment)."""
        self.queue.clear()
        self._seen.clear()
        self.segments += 1
        self.last_job_blob = blob_hex
        self.last_height = height
        self._fill(blob_hex, height, poc)

    def _fill(self, blob_hex: str, height: int, poc: float) -> None:
        guard = 0
        while len(self.queue) < self.lookahead and guard < self.lookahead * 4:
            guard += 1
            for nonce in self.searcher.nonces_to_try(blob_hex, height=height, poc=poc):
                if nonce in self._seen:
                    continue
                self._seen.add(nonce)
                self.queue.append(nonce)
                if len(self.queue) >= self.lookahead:
                    return

    def next_batch(self, size: int, blob_hex: str, height: int = 0, poc: float = 0.53) -> List[int]:
        """Pull up to `size` precognitive nonces; refill lookahead when low."""
        out: List[int] = []
        while len(out) < size:
            if not self.queue:
                self._fill(blob_hex, height, poc)
            if not self.queue:
                break
            out.append(self.queue.popleft())
            self.jumps += 1
        if len(self.queue) < self.lookahead // 2:
            self._fill(blob_hex, height, poc)
        return out

    def state(self, poc: float = 0.0) -> Dict[str, Any]:
        spooky = self.searcher.state(self.last_job_blob, self.last_height, poc)
        return {
            "kind": "scalarwaze-precognitive-nonce",
            "version": "1.0.0",
            "updatedAt": datetime.now(timezone.utc).isoformat(),
            "honesty": PRECOG_HONESTY,
            "lookahead": self.lookahead,
            "queueDepth": len(self.queue),
            "jumps": self.jumps,
            "nullSegments": self.segments,
            "spookyNonce": spooky,
            "rails": [
                "Spooky EPR pairs pre-filled into lookahead deque",
                "Job transition clears queue — new null path segment",
                PRECOG_HONESTY,
                SPOOKY_HONESTY,
            ],
        }

    def write_artifact(self, poc: float = 0.0) -> None:
        PRECOG_ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
        PRECOG_ARTIFACT.write_text(json.dumps(self.state(poc), indent=2) + "\n", encoding="utf-8")
