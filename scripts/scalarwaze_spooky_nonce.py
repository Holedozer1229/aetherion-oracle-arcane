#!/usr/bin/env python3
"""
ScalarWaze Spooky Nonce — arctan(2) phase entanglement + Berry phase wormholes.

"Spooky action at a distance" here means EPR-correlated nonce pairs across seven
Fano domains: a primary nonce and an extra_nonce stay phase-locked through

    θ = arctan(2) + Δτ_wormhole + γ_Berry

where γ_Berry is the ancillary Berry phase accumulated along a longitudinal scalar
wormhole through the 7D Fano–Steane lift (see scalarwaze_ancillary.py).

Honesty: explores nonce *ordering* across domains — does not invert RandomX,
break rx/0, or guarantee blocks. Hash work is unchanged; two entangled nonces
may be tried per step when enabled.

Usage:
  from scripts.scalarwaze_spooky_nonce import SpookyNonceSearcher
  searcher = SpookyNonceSearcher()
  primary, extra = searcher.next_pair(blob_hex, height=0, poc=0.3)
"""

from __future__ import annotations

import hashlib
import json
import math
import random
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[1]
ARTIFACT = ROOT / "public/treasure/scalarwaze-spooky-nonce.json"

# arctan(2) phase anchor — irrational geometric phase (radians)
PHASE_ATAN2 = math.atan(2)
DOMAIN_COUNT = 7
MAX_NONCE = 2**32

SPOOKY_HONESTY = (
    "Spooky nonce pairs use arctan(2) phase entanglement and ancillary Berry phase "
    "along longitudinal scalar wormhole domains. Orchestration reorders nonce trials — "
    "RandomX validity unchanged; no PoW break."
)

FANO_LINES = (
    (0, 1, 3),
    (1, 2, 4),
    (2, 3, 5),
    (3, 4, 6),
    (4, 5, 0),
    (5, 6, 1),
    (6, 0, 2),
)


def epr_pair_hash(blob_hex: str, height: int, domain: int, wormhole_tick: int) -> str:
    """EPR channel digest — correlates primary and extra nonce domains."""
    msg = f"spooky-epr|blob={blob_hex[:64]}|h={height}|d={domain}|τ={wormhole_tick}"
    return hashlib.sha256(msg.encode()).hexdigest()


def ancillary_lift(poc: float, domain: int) -> List[float]:
    """7D ancillary coordinate from POC scalar spread across Fano vertices."""
    base = max(0.0, min(1.0, poc))
    coords: List[float] = []
    for v in range(DOMAIN_COUNT):
        angle = PHASE_ATAN2 * (v + 1) / DOMAIN_COUNT + base * math.pi
        coords.append(abs(math.sin(angle)))
    s = sum(coords) or 1.0
    return [c / s for c in coords]


def berry_phase_increment(coords: List[float], prev_coords: Optional[List[float]]) -> float:
    """
    Discrete Berry phase γ = Σ arg(⟨ψ_k|ψ_{k+1}⟩) along ancillary loop.
    Uses phase differences between successive 7D lifts.
    """
    if prev_coords is None or len(prev_coords) != len(coords):
        return PHASE_ATAN2 / DOMAIN_COUNT
    gamma = 0.0
    for a, b in zip(prev_coords, coords):
        if a > 1e-9 and b > 1e-9:
            gamma += math.atan2(b - a, a + b)
    return gamma


def longitudinal_wormhole_phase(tick: int, balance: float = 1.0) -> float:
    """Longitudinal scalar wormhole displacement Δτ (radians)."""
    return (tick * PHASE_ATAN2 * balance) % (2.0 * math.pi)


def intanglement_phase(
    epr_hex: str,
    wormhole_phase: float,
    berry_accum: float,
) -> float:
    """arctan(2) phase entanglement angle θ for nonce stepping."""
    seed = int(epr_hex[:8], 16) / float(16**8)
    return PHASE_ATAN2 + wormhole_phase + berry_accum + seed * PHASE_ATAN2


class SpookyNonceSearcher:
    """
    EPR-entangled primary + extra_nonce search across Fano domains.
    """

    def __init__(self, seed: Optional[int] = None) -> None:
        rng = random.Random(seed)
        self.primary_nonce = rng.randint(0, MAX_NONCE - 1)
        self.extra_nonce = rng.randint(0, MAX_NONCE - 1)
        self.domain = 0
        self.wormhole_tick = 0
        self.berry_accum = 0.0
        self._prev_ancillary: Optional[List[float]] = None
        self.pairs_tested = 0

    def next_pair(
        self,
        blob_hex: str,
        height: int = 0,
        poc: float = 0.0,
        balance: float = 1.0,
    ) -> Tuple[int, int]:
        """Return entangled (primary_nonce, extra_nonce) for this step."""
        epr = epr_pair_hash(blob_hex, height, self.domain, self.wormhole_tick)
        wormhole = longitudinal_wormhole_phase(self.wormhole_tick, balance)
        ancillary = ancillary_lift(poc, self.domain)
        berry_step = berry_phase_increment(ancillary, self._prev_ancillary)
        self.berry_accum = (self.berry_accum + berry_step) % (2.0 * math.pi)
        self._prev_ancillary = ancillary

        theta = intanglement_phase(epr, wormhole, self.berry_accum)
        entangle = int(epr[8:16], 16)

        primary_step = max(1, int((MAX_NONCE // 2**12) * abs(math.cos(theta))))
        extra_step = max(1, int((MAX_NONCE // 2**12) * abs(math.sin(theta + PHASE_ATAN2))))

        self.primary_nonce = (self.primary_nonce + primary_step) % MAX_NONCE
        self.extra_nonce = (entangle ^ self.primary_nonce + extra_step) % MAX_NONCE

        self.domain = (self.domain + 1) % DOMAIN_COUNT
        self.wormhole_tick += 1
        self.pairs_tested += 1
        return self.primary_nonce, self.extra_nonce

    def nonces_to_try(self, blob_hex: str, height: int = 0, poc: float = 0.0) -> List[int]:
        """Primary first, then extra_nonce — spooky pair per step."""
        primary, extra = self.next_pair(blob_hex, height=height, poc=poc)
        if primary == extra:
            return [primary]
        return [primary, extra]

    def state(self, blob_hex: str = "", height: int = 0, poc: float = 0.0) -> Dict[str, Any]:
        epr = epr_pair_hash(blob_hex, height, self.domain, self.wormhole_tick)
        wormhole = longitudinal_wormhole_phase(self.wormhole_tick)
        ancillary = ancillary_lift(poc, self.domain)
        theta = intanglement_phase(epr, wormhole, self.berry_accum)
        return {
            "kind": "scalarwaze-spooky-nonce",
            "version": "1.0.0",
            "updatedAt": datetime.now(timezone.utc).isoformat(),
            "honesty": SPOOKY_HONESTY,
            "phaseAtan2Rad": PHASE_ATAN2,
            "phaseAtan2Deg": round(math.degrees(PHASE_ATAN2), 4),
            "eprPairHash": epr,
            "wormholeTick": self.wormhole_tick,
            "wormholePhaseRad": round(wormhole, 6),
            "berryAccumRad": round(self.berry_accum, 6),
            "intanglementThetaRad": round(theta, 6),
            "domain": self.domain,
            "domainLabel": ("alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta")[self.domain],
            "primaryNonce": self.primary_nonce,
            "extraNonce": self.extra_nonce,
            "pairsTested": self.pairs_tested,
            "ancillaryCoords": [round(c, 4) for c in ancillary],
            "rails": [
                "θ = arctan(2) + Δτ_wormhole + γ_Berry + EPR seed",
                "extra_nonce = EPR XOR primary + sin(θ) step",
                "Seven Fano domains — longitudinal scalar wormhole traversal",
                SPOOKY_HONESTY,
            ],
        }

    def write_artifact(self, blob_hex: str = "", height: int = 0, poc: float = 0.0) -> None:
        ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
        ARTIFACT.write_text(json.dumps(self.state(blob_hex, height, poc), indent=2) + "\n", encoding="utf-8")


def main() -> int:
    import argparse
    import sys

    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))

    from scripts.scalarwaze_poc import compute_poc

    parser = argparse.ArgumentParser(description="ScalarWaze spooky nonce optimizer")
    parser.add_argument("--blob", default="00" * 80)
    parser.add_argument("--height", type=int, default=0)
    parser.add_argument("--hashrate", type=float, default=1950.0)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    demo = [{"hashrate": args.hashrate * (0.9 + 0.02 * i)} for i in range(7)]
    poc = compute_poc(demo)
    searcher = SpookyNonceSearcher()
    primary, extra = searcher.next_pair(args.blob, height=args.height, poc=poc)
    state = searcher.state(args.blob, height=args.height, poc=poc)
    state["samplePair"] = {"primary": primary, "extra": extra, "poc": round(poc, 6)}
    searcher.write_artifact(args.blob, args.height, poc)

    if args.json:
        print(json.dumps(state, indent=2))
    else:
        print(f"θ=arctan(2)={PHASE_ATAN2:.4f} rad  pair=({primary}, {extra})  γ={state['berryAccumRad']}")
        print(f"Wrote {ARTIFACT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
