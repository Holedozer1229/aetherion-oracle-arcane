#!/usr/bin/env python3
"""
The honest experiment — A/B live RandomX: advanced chipset vs random nonces.

This is the test we avoid: does λ·(75/17) + arctan(2) orchestration actually
find more pool shares than uniform random nonce search in the same wall time?

Same pool. Same blob. Same RandomX VM. Only nonce ordering differs.
We wait for real pool accept/reject on every share at target.

Usage:
  python3 scripts/scalarwaze_honest_ab_live.py --seconds 25 --json
"""

from __future__ import annotations

import argparse
import json
import math
import random
import struct
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ARTIFACT = ROOT / "public/treasure/scalarwaze-honest-ab-live.json"
DEFAULT_WALLET = (
    "47CWEnVq9pXMVaeq2Hig8aTFhkwfKsQi3UsnoEA8g2TdTSgLovCG9PJF8bWmuyab8E321p8YjsUkFPYRN5SW6jiD54W6g6y"
)

HONESTY = (
    "This experiment compares chipset orchestration to random nonce search under identical "
    "RandomX hashing. If advanced modes do not beat random in share rate, that is the truth. "
    "PoW economics are not scared of fancy phase equations — only hashrate × time × luck matter."
)


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def solo_block_years(hashrate_hps: float, network_hashrate_hps: float = 6e9) -> Dict[str, float]:
    """Expected years until one solo block at given hashrate vs network."""
    if hashrate_hps <= 0 or network_hashrate_hps <= 0:
        return {"years": float("inf"), "days": float("inf")}
    # Expected wall time = network_hashrate / your_hashrate × block_time
    block_time_sec = 120.0
    seconds_per_block = (network_hashrate_hps / hashrate_hps) * block_time_sec
    years = seconds_per_block / (365.25 * 24 * 3600)
    return {"years": years, "days": years * 365.25}


def run_arm(
    label: str,
    seconds: float,
    wallet: str,
    pool_host: str,
    pool_port: int,
    use_advanced: bool,
) -> Dict[str, Any]:
    from scripts.scalarwaze_chipset_advanced import ChipsetAdvancedSearcher
    from scripts.scalarwaze_monero_miner import hash_blob_local
    from scripts.scalarwaze_poc import compute_poc
    from scripts.scalarwaze_stratum import MoneroStratumClient, meets_target

    client = MoneroStratumClient(
        host=pool_host,
        port=pool_port,
        wallet=wallet,
        agent=f"scalarwaze-honest-ab/{label}",
        debug=False,
    )
    client.connect()
    if not client.wait_authorized(timeout=20.0):
        return {"arm": label, "error": "auth_failed", "lastError": client.last_error}

    deadline = time.time() + 15.0
    while not client.job and time.time() < deadline:
        time.sleep(0.1)
    if not client.job:
        client.stop()
        return {"arm": label, "error": "no_job"}

    job = client.job
    blob = str(job["blob"])
    height = int(job.get("height", 0) or 0)
    seed_hash = str(job.get("seed_hash", "") or "")
    target = str(job.get("target") or client.target)
    job_id = str(job["job_id"])

    poc = compute_poc([{"hashrate": 1950.0 + i * 50} for i in range(7)])
    advanced = ChipsetAdvancedSearcher() if use_advanced else None

    end = time.time() + seconds
    nonces_tested = 0
    at_target = 0
    accepted = 0
    rejected = 0
    responses: List[Dict[str, Any]] = []

    while time.time() < end:
        if advanced:
            nonces = advanced.nonces_to_try(blob, height=height, poc=poc)
        else:
            nonces = [random.randint(0, 2**32 - 1)]

        for nonce in nonces:
            hash_hex = hash_blob_local(blob, nonce, seed_hash=seed_hash, height=height)
            if hash_hex is None:
                break
            nonces_tested += 1
            if not meets_target(hash_hex, target):
                continue
            at_target += 1
            nonce_hex = struct.pack("<I", nonce).hex()
            req_id = client.submit_share(job_id, nonce_hex, hash_hex)
            if req_id is None:
                continue
            resp = client.wait_submit_response(req_id, timeout=10.0)
            entry = {
                "nonce": nonce_hex,
                "accepted": resp.get("accepted", False),
                "reason": resp.get("reason"),
            }
            responses.append(entry)
            if resp.get("accepted"):
                accepted += 1
            else:
                rejected += 1

    client.stop()
    elapsed = max(seconds, 1e-9)
    hps = nonces_tested / elapsed
    return {
        "arm": label,
        "strategy": "chipset-advanced" if use_advanced else "uniform-random",
        "seconds": seconds,
        "noncesTested": nonces_tested,
        "noncesPerSec": round(hps, 2),
        "sharesAtTarget": at_target,
        "poolAccepted": accepted,
        "poolRejected": rejected,
        "acceptRate": round(accepted / max(at_target, 1), 4),
        "responses": responses[:10],
        "hashAlgorithm": "RandomX rx/0",
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Honest A/B: chipset vs random (live)")
    parser.add_argument("--seconds", type=float, default=25.0, help="Per arm duration")
    parser.add_argument("--pool", default="pool.supportxmr.com")
    parser.add_argument("--pool-port", type=int, default=3333)
    parser.add_argument("--wallet", default=DEFAULT_WALLET)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    print("=" * 60)
    print("HONEST A/B LIVE — chipset advanced vs random nonces")
    print("Same RandomX. Same pool. Only ordering differs.")
    print("=" * 60)

    random_arm = run_arm(
        "random", args.seconds, args.wallet, args.pool, args.pool_port, use_advanced=False
    )
    print(f"[random]   {random_arm.get('noncesPerSec', 0)} N/s  accepted={random_arm.get('poolAccepted', 0)}")

    advanced_arm = run_arm(
        "advanced", args.seconds, args.wallet, args.pool, args.pool_port, use_advanced=True
    )
    print(f"[advanced] {advanced_arm.get('noncesPerSec', 0)} N/s  accepted={advanced_arm.get('poolAccepted', 0)}")

    avg_hps = advanced_arm.get("noncesPerSec", 0) or 3000.0
    solo = solo_block_years(avg_hps)

    winner = "tie"
    ra = random_arm.get("poolAccepted", 0)
    aa = advanced_arm.get("poolAccepted", 0)
    if aa > ra:
        winner = "chipset-advanced"
    elif ra > aa:
        winner = "uniform-random"

    report = {
        "kind": "scalarwaze-honest-ab-live",
        "version": "1.0.0",
        "updatedAt": _utc(),
        "honesty": HONESTY,
        "verdict": winner,
        "brutalTruth": {
            "avgHashrateHps": round(avg_hps, 2),
            "soloBlockExpectedYears": round(solo["years"], 2),
            "soloBlockExpectedDays": round(solo["days"], 0),
            "networkHashrateAssumed": 6e9,
            "poolShareCentsPerDayApprox": round(avg_hps * 0.00000001, 4),
            "note": (
                "At ~3 kH/s, solo block ≈ centuries. Pool shares ≈ fractions of a cent/day. "
                "Chipset orchestration cannot change PoW math — only hashrate and uptime."
            ),
        },
        "arms": [random_arm, advanced_arm],
        "scaredOf": [
            "Publishing that orchestration may not beat random in short windows",
            "Showing solo block math at cloud CPU hashrate",
            "Waiting for real pool accept/reject instead of assuming success",
            "Admitting λ·(75/17) is poetry on the scheduling layer, not a consensus break",
        ],
    }

    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(f"\nWinner (pool accepts): {winner}")
        print(f"Solo block at {avg_hps:.0f} H/s: ~{solo['years']:.0f} years")
        print(f"Wrote {ARTIFACT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
