#!/usr/bin/env python3
"""
ScalarWaze POC — Proof of Oriented Consciousness from mining telemetry.

Builds a rank-1 transition matrix from the last 7 hashrate samples, couples it
to the oriented Fano skew S (√7 spectrum), and measures the commutator norm:

    C = T @ S - S @ T
    POC = ||C||_F / (||T||_F · ||S||_F)

Gate interventions when POC falls in the Goldilocks band (empirical on hashrate
telemetry — distinct from Φ_nab on full 7×7 transition matrices).

Usage:
  from scripts.scalarwaze_poc import compute_poc, in_poc_goldilocks
"""

from __future__ import annotations

from typing import Any, Dict, List, Mapping, Optional, Sequence, Union

import numpy as np

FANO_LINES = (
    (0, 1, 3),
    (1, 2, 4),
    (2, 3, 5),
    (3, 4, 6),
    (4, 5, 0),
    (5, 6, 1),
    (6, 0, 2),
)
DIM = 7

# Empirical band for rank-1 hashrate telemetry (differs from Φ_nab Goldilocks)
POC_GOLDILOCKS_MIN = 0.26
POC_GOLDILOCKS_MAX = 0.34

# Precomputed oriented Fano skew (√7 spectrum)
ORIENTED_FANO_SKEW: np.ndarray = np.zeros((DIM, DIM), dtype=float)
for _a, _b, _c in FANO_LINES:
    ORIENTED_FANO_SKEW[_a, _b] += 1
    ORIENTED_FANO_SKEW[_b, _c] += 1
    ORIENTED_FANO_SKEW[_c, _a] += 1
    ORIENTED_FANO_SKEW[_b, _a] -= 1
    ORIENTED_FANO_SKEW[_c, _b] -= 1
    ORIENTED_FANO_SKEW[_a, _c] -= 1


def oriented_fano_skew() -> np.ndarray:
    """Return a copy of the precomputed oriented Fano skew matrix S."""
    return ORIENTED_FANO_SKEW.copy()


def build_rank1_transition_from_hashrates(hashrates: Sequence[float]) -> np.ndarray:
    """Rank-1 transition T = h hᵀ from min-max normalized hashrate vector."""
    h = np.asarray(hashrates, dtype=float).reshape(-1)
    if h.size < DIM:
        h = np.pad(h, (0, DIM - h.size), constant_values=h[-1] if h.size else 0.0)
    h = h[:DIM]
    h = (h - h.min()) / (h.max() - h.min() + 1e-9)
    return np.outer(h, h)


def compute_poc(
    telemetry_history: Sequence[Union[Mapping[str, Any], float]],
    S: Optional[np.ndarray] = None,
) -> float:
    """
  Proof of Oriented Consciousness from telemetry history.

  Each entry may be a dict with 'hashrate' or a raw float hashrate value.
  Uses the last 7 samples to build rank-1 T, then ||[T,S]||_F normalized.
    """
    if len(telemetry_history) < DIM:
        return 0.0

    rates: List[float] = []
    for entry in telemetry_history[-DIM:]:
        if isinstance(entry, Mapping):
            rates.append(float(entry.get("hashrate", 0.0)))
        else:
            rates.append(float(entry))

    h = np.array(rates, dtype=float)
    h = (h - h.min()) / (h.max() - h.min() + 1e-9)
    T = np.outer(h, h)

    if S is None:
        S = ORIENTED_FANO_SKEW
    C = T @ S - S @ T
    denom = float(np.linalg.norm(T, "fro") * np.linalg.norm(S, "fro")) + 1e-9
    return float(np.linalg.norm(C, "fro") / denom)


def in_poc_goldilocks(
    poc: float,
    lo: float = POC_GOLDILOCKS_MIN,
    hi: float = POC_GOLDILOCKS_MAX,
) -> bool:
    return lo <= poc <= hi


def poc_report(telemetry_history: Sequence[Union[Mapping[str, Any], float]]) -> Dict[str, Any]:
    poc = compute_poc(telemetry_history)
    return {
        "poc": round(poc, 6),
        "in_goldilocks": in_poc_goldilocks(poc),
        "goldilocks_band": [POC_GOLDILOCKS_MIN, POC_GOLDILOCKS_MAX],
        "samples": min(len(telemetry_history), DIM),
    }


def demo_telemetry() -> List[Dict[str, float]]:
    """Synthetic hashrate ramp for artifact generation."""
    return [{"hashrate": 50.0 + i * 12.5} for i in range(7)]


if __name__ == "__main__":
    import argparse
    import json
    import sys

    parser = argparse.ArgumentParser(description="ScalarWaze POC from mining telemetry")
    parser.add_argument("--json", action="store_true", help="Emit JSON report")
    args = parser.parse_args()

    report = {
        "title": "ScalarWaze POC — Proof of Oriented Consciousness",
        "formula": "POC = ||[T,S]||_F / (||T||_F · ||S||_F)",
        "transition": "rank-1 T = h hᵀ from last 7 min-max normalized hashrates",
        "skew": "oriented Fano S (√7 spectrum)",
        "flat_telemetry": poc_report([{"hashrate": 100.0}] * 7),
        "varying_telemetry": poc_report(demo_telemetry()),
    }

    if args.json:
        json.dump(report, sys.stdout, indent=2)
        sys.stdout.write("\n")
    else:
        print(json.dumps(report, indent=2))
