#!/usr/bin/env python3
"""
Spooky Action Mathematics — live demo + optional RandomX mining driver.

Formalizes arctan(2) phase entanglement, Berry phase, EPR hash correlation,
and Bell/CHSH-style weights for nonce orchestration.

Usage:
  python3 scripts/scalarwaze_spooky_math.py --json
  python3 scripts/scalarwaze_spooky_math.py --steps 12 --json
  python3 scripts/scalarwaze_spooky_math.py --mine --seconds 30
"""

from __future__ import annotations

import argparse
import json
import math
import struct
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_poc import compute_poc
from scripts.scalarwaze_spooky_nonce import (
    PHASE_ATAN2,
    SpookyNonceSearcher,
    ancillary_lift,
    berry_phase_increment,
    epr_pair_hash,
    intanglement_phase,
    longitudinal_wormhole_phase,
)

ARTIFACT = ROOT / "public/treasure/scalarwaze-spooky-math.json"
DEFAULT_WALLET = (
    "47CWEnVq9pXMVaeq2Hig8aTFhkwfKsQi3UsnoEA8g2TdTSgLovCG9PJF8bWmuyab8E321p8YjsUkFPYRN5SW6jiD54W6g6y"
)


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def bell_weights(theta: float) -> Dict[str, float]:
    half = theta / 2.0
    plus = math.cos(half) ** 2
    minus = math.sin(half) ** 2
    norm = plus + minus or 1.0
    return {"plus": plus / norm, "minus": minus / norm}


def chsh_classical_sample(blob_hex: str, height: int) -> Dict[str, Any]:
    """CHSH-style classical correlation — |S| ≤ 2."""
    angles = [PHASE_ATAN2, PHASE_ATAN2 / 2, PHASE_ATAN2 * 1.5, PHASE_ATAN2 / 4]
    eprs = [epr_pair_hash(blob_hex, height, i, i) for i in range(4)]

    def correl(theta: float, seed: str) -> float:
        bit = int(seed[:2], 16) % 2
        w = bell_weights(theta)
        return (w["plus"] - w["minus"]) if bit == 0 else (w["minus"] - w["plus"])

    S = correl(angles[0], eprs[0]) - correl(angles[0], eprs[3]) + correl(angles[1], eprs[2]) + correl(
        angles[1], eprs[3]
    )
    return {
        "S": round(S, 6),
        "classicalBound": 2,
        "quantumBound": round(2 * math.sqrt(2), 6),
        "withinClassical": abs(S) <= 2.0 + 1e-9,
    }


def trace_spooky_steps(
    blob_hex: str,
    height: int,
    poc: float,
    steps: int,
    seed: int = 42,
) -> List[Dict[str, Any]]:
    """Step-by-step mathematical trace of spooky action."""
    searcher = SpookyNonceSearcher(seed=seed)
    trace: List[Dict[str, Any]] = []
    prev_ancillary = None

    for step in range(steps):
        domain = searcher.domain
        tick = searcher.wormhole_tick
        epr = epr_pair_hash(blob_hex, height, domain, tick)
        wormhole = longitudinal_wormhole_phase(tick)
        ancillary = ancillary_lift(poc, domain)
        berry_step = berry_phase_increment(ancillary, prev_ancillary)
        berry_accum = searcher.berry_accum
        theta = intanglement_phase(epr, wormhole, berry_accum)
        weights = bell_weights(theta)

        primary, extra = searcher.next_pair(blob_hex, height=height, poc=poc)
        prev_ancillary = ancillary

        trace.append(
            {
                "step": step + 1,
                "domain": domain,
                "eprHex": epr[:16] + "…",
                "equations": {
                    "phi0": f"arctan(2) = {PHASE_ATAN2:.6f} rad",
                    "wormhole": f"Δτ = {wormhole:.6f} rad",
                    "berryStep": f"γ_step = {berry_step:.6f} rad",
                    "berryAccum": f"γ = {berry_accum:.6f} rad",
                    "theta": f"θ = φ₀ + Δτ + γ + ε·φ₀ = {theta:.6f} rad",
                },
                "bellWeights": {k: round(v, 6) for k, v in weights.items()},
                "pair": {"primary": primary, "extra": extra},
            }
        )
    return trace


def run_spooky_mining_burst(
    seconds: float,
    pool_host: str,
    pool_port: int,
    wallet: str,
) -> Dict[str, Any]:
    """Mine with spooky math driving RandomX nonce order (real PoW)."""
    from scripts.scalarwaze_monero_miner import hash_blob_local
    from scripts.scalarwaze_stratum import MoneroStratumClient, meets_target

    client = MoneroStratumClient(
        host=pool_host,
        port=pool_port,
        wallet=wallet,
        agent="scalarwaze-spooky-math/1.0",
        debug=False,
    )
    client.connect()
    if not client.wait_authorized(timeout=20.0):
        return {"error": "authorization_failed", "lastError": client.last_error}

    deadline_job = time.time() + 15.0
    while not client.job and time.time() < deadline_job:
        time.sleep(0.1)
    if not client.job:
        client.stop()
        return {"error": "no_job"}

    job = client.job
    blob = str(job["blob"])
    height = int(job.get("height", 0) or 0)
    seed_hash = str(job.get("seed_hash", "") or "")
    target = str(job.get("target") or client.target)
    job_id = str(job["job_id"])

    searcher = SpookyNonceSearcher()
    demo = [{"hashrate": 1950.0 + i * 10} for i in range(7)]
    poc = compute_poc(demo)

    end = time.time() + seconds
    nonces_tested = 0
    shares_submitted = 0
    math_trace: List[Dict[str, Any]] = []

    while time.time() < end:
        for nonce in searcher.nonces_to_try(blob, height=height, poc=poc):
            hash_hex = hash_blob_local(blob, nonce, seed_hash=seed_hash, height=height)
            if hash_hex is None:
                break
            nonces_tested += 1
            if meets_target(hash_hex, target):
                nonce_hex = struct.pack("<I", nonce).hex()
                if client.submit_share(job_id, nonce_hex, hash_hex) is not None:
                    shares_submitted += 1

        if len(math_trace) < 5:
            st = searcher.state(blob, height=height, poc=poc)
            math_trace.append(
                {
                    "theta": st["intanglementThetaRad"],
                    "berry": st["berryAccumRad"],
                    "pair": [st["primaryNonce"], st["extraNonce"]],
                }
            )

    client.stop()
    elapsed = max(seconds, 1e-9)
    return {
        "mode": "spooky-math-mining",
        "pool": f"{pool_host}:{pool_port}",
        "height": height,
        "noncesTested": nonces_tested,
        "noncesPerSec": round(nonces_tested / elapsed, 2),
        "sharesSubmitted": shares_submitted,
        "poc": round(poc, 6),
        "mathTrace": math_trace,
        "honesty": "Real RandomX hashing — spooky math only reorders nonce trials.",
    }


def build_report(
    blob_hex: str,
    height: int,
    steps: int,
    mine_result: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    demo = [{"hashrate": 1950.0 * (0.9 + 0.02 * i)} for i in range(7)]
    poc = compute_poc(demo)
    trace = trace_spooky_steps(blob_hex, height, poc, steps)
    chsh = chsh_classical_sample(blob_hex, height)

    report: Dict[str, Any] = {
        "kind": "scalarwaze-spooky-math",
        "version": "1.0.0",
        "updatedAt": _utc(),
        "honesty": (
            "Spooky action mathematics: arctan(2) phase entanglement + Berry phase + "
            "EPR hash correlation for nonce orchestration. Classical CHSH |S|≤2. "
            "Does not break RandomX or PoW."
        ),
        "phaseAtan2Rad": PHASE_ATAN2,
        "phaseAtan2Deg": round(math.degrees(PHASE_ATAN2), 4),
        "poc": round(poc, 6),
        "chsh": chsh,
        "formulas": [
            "φ₀ = arctan(2)",
            "EPR = SHA256(blob, height, domain, τ)",
            "ψ ∈ ℝ⁷ — ancillary lift from POC across Fano vertices",
            "γ_Berry = Σ arg⟨ψₖ|ψₖ₊₁⟩",
            "Δτ = (τ · φ₀ · β) mod 2π",
            "θ = φ₀ + Δτ + γ + ε·φ₀",
            "w₊ = cos²(θ/2), w₋ = sin²(θ/2)",
            "primary ← primary + ⌊2²⁰·|cos θ⌋",
            "extra ← (EPR ⊕ primary) + ⌊2²⁰·|sin(θ+φ₀)⌋",
        ],
        "trace": trace,
        "rails": [
            "Spooky action = correlated nonce stepping, not quantum teleportation",
            "RandomX must still verify for pool acceptance",
            "CHSH classical bound respected — orchestration layer only",
        ],
    }
    if mine_result:
        report["miningBurst"] = mine_result
    return report


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Spooky action mathematics demo")
    parser.add_argument("--blob", default="00" * 80)
    parser.add_argument("--height", type=int, default=3755570)
    parser.add_argument("--steps", type=int, default=7, help="Fano domain trace steps")
    parser.add_argument("--mine", action="store_true", help="Run RandomX burst with spooky math")
    parser.add_argument("--seconds", type=float, default=20.0)
    parser.add_argument("--pool", default="pool.supportxmr.com")
    parser.add_argument("--pool-port", type=int, default=3333)
    parser.add_argument("--wallet", default=DEFAULT_WALLET)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    mine_result = None
    if args.mine:
        print("Spooky math mining burst (real RandomX)…")
        mine_result = run_spooky_mining_burst(
            args.seconds, args.pool, args.pool_port, args.wallet
        )

    report = build_report(args.blob, args.height, args.steps, mine_result)
    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print("=" * 60)
        print("SPOOKY ACTION MATHEMATICS")
        print(f"φ₀ = arctan(2) = {PHASE_ATAN2:.6f} rad ({math.degrees(PHASE_ATAN2):.2f}°)")
        print(f"CHSH S = {report['chsh']['S']} (classical |S| ≤ 2: {report['chsh']['withinClassical']})")
        for row in report["trace"][:3]:
            print(f"  step {row['step']}: {row['equations']['theta']} → pair {row['pair']}")
        if mine_result and "noncesTested" in mine_result:
            print(f"Mining: {mine_result['noncesTested']} nonces @ {mine_result['noncesPerSec']} N/s")
        print(f"Wrote {ARTIFACT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
