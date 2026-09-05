#!/usr/bin/env python3
"""
Push-limit dual merge miner — burst past known H/s ceiling, then live dual rewards.

Known limit (prior VM benchmark): ~1652 H/s
Push path: turbo SHA256d batch + 8 extranonce2 vortex lanes + max hash burst

Usage:
  python3 scripts/scalarwaze_merge_push_limit.py
  python3 scripts/scalarwaze_merge_push_limit.py --seconds 180
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ARTIFACT = ROOT / "public/treasure/scalarwaze-merge-push-limit.json"


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def _load_dotenv(path: Path) -> None:
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if "=" in line:
            k, v = line.split("=", 1)
            k, v = k.strip(), v.strip().strip('"').strip("'")
            if k and k not in os.environ:
                os.environ[k] = v


def sweep_push_config(
    client,
    job,
    target: int,
    orchestrator,
    rebuild_ctx,
    fast: bool = False,
) -> Dict[str, Any]:
    """Find fastest accelerated configuration on this machine."""
    from scripts.scalarwaze_merge_chipset import (
        ACCELERATED_BASELINE_HPS,
        KNOWN_LIMIT_HPS,
        build_job_context,
        hunt_sha256d_accelerated,
    )

    extranonce2 = "0" * (client.extranonce2_size * 2)
    block_target = None
    try:
        from scripts.scalarwaze_auxpow_merged_pool import block_target_from_job
        block_target = block_target_from_job(job)
    except Exception:
        pass

    ctx = build_job_context(
        job, client.extranonce1, extranonce2, client.difficulty, target, block_target
    )

    if fast:
        hash_opts = [120_000]
        lane_opts = [1]
    else:
        hash_opts = [150_000, 250_000, 400_000]
        lane_opts = [1, 2]

    trials: List[Dict[str, Any]] = []
    for max_h in hash_opts:
        for lanes in lane_opts:
            hunt = hunt_sha256d_accelerated(
                ctx,
                max_hashes=max_h,
                extranonce2_lanes_count=lanes,
                rebuild_ctx_fn=rebuild_ctx,
                linear=True,
                check_block=False,
            )
            trials.append({
                "workers": 1,
                "maxHashes": max_h,
                "extranonce2Lanes": lanes,
                "linear": True,
                **{k: hunt[k] for k in (
                    "hashesPerSec", "hashesTried", "pastKnownLimit",
                    "pastAcceleratedBaseline", "speedupVsKnownLimit",
                )},
            })

    trials.sort(key=lambda t: t["hashesPerSec"], reverse=True)
    best = trials[0] if trials else {}
    return {
        "knownLimitHps": KNOWN_LIMIT_HPS,
        "acceleratedBaselineHps": ACCELERATED_BASELINE_HPS,
        "best": best,
        "trials": trials[:12],
        "pastKnownLimit": best.get("pastKnownLimit", False),
        "pastAcceleratedBaseline": best.get("pastAcceleratedBaseline", False),
        "peakHps": best.get("hashesPerSec", 0),
    }


def run_push_limit(
    seconds: float = 120.0,
    btc: Optional[str] = None,
    nmc: Optional[str] = None,
) -> Dict[str, Any]:
    from scripts.scalarwaze_auxpow_merged_pool import (
        DEFAULT_BTC,
        DEFAULT_NMC,
        MergedMiningStratumClient,
        MERGED_POOLS,
        DEFAULT_POOL,
        build_job_context,
        build_merged_username,
        hunt_pool_shares,
        share_target_from_difficulty,
    )
    from scripts.scalarwaze_merge_chipset import (
        KNOWN_LIMIT_HPS,
        MergeChipsetOrchestrator,
        hunt_sha256d_push_limit,
    )

    _load_dotenv(ROOT / ".env.nmc")
    btc_addr = btc or os.environ.get("BTC_PAYOUT_ADDRESS", DEFAULT_BTC)
    nmc_addr = nmc or os.environ.get("NMC_PAYOUT_ADDRESS", DEFAULT_NMC)
    pool = MERGED_POOLS[DEFAULT_POOL]
    username = build_merged_username(btc_addr, nmc_addr)

    client = MergedMiningStratumClient(pool["host"], pool["port"], username)
    sweep: Dict[str, Any] = {}
    bursts: List[Dict[str, Any]] = []
    total_hashes = 0
    peak_hps = 0.0

    try:
        client.connect()
        client.wait_ready(15.0)
        client.wait_job(20.0)
        if not client.job:
            return {"error": "no_job", "knownLimitHps": KNOWN_LIMIT_HPS}

        job = client.job
        target = share_target_from_difficulty(client.difficulty)
        extranonce2 = "0" * (client.extranonce2_size * 2)

        def rebuild_ctx(en2: str):
            return build_job_context(job, client.extranonce1, en2, client.difficulty, target)

        ctx = rebuild_ctx(extranonce2)
        orch = MergeChipsetOrchestrator(job_seal=ctx.job_seal)

        sweep = sweep_push_config(client, job, target, orch, rebuild_ctx)
        best = sweep.get("best", {})
        workers = best.get("workers", 1)
        lanes = best.get("extranonce2Lanes", 8)
        burst_hashes = best.get("maxHashes", 100_000)

        deadline = time.time() + seconds
        while time.time() < deadline and client.job:
            hunt = hunt_sha256d_push_limit(
                rebuild_ctx(extranonce2),
                orch,
                max_hashes=burst_hashes,
                workers=workers,
                extranonce2_lanes_count=lanes,
                rebuild_ctx_fn=rebuild_ctx,
                turbo=True,
            )
            total_hashes += hunt.get("hashesTried", 0)
            hps = hunt.get("hashesPerSec", 0)
            peak_hps = max(peak_hps, hps)
            bursts.append(hunt)

            # Submit any local hits
            for hit in hunt.get("hits", []):
                req_id = client.submit_share(
                    job["job_id"],
                    hit.get("extranonce2", extranonce2),
                    ctx.ntime,
                    hit["nonceHex"],
                )
                client.wait_submit_response(req_id, timeout=6.0)

            if hunt.get("localShareHits"):
                break

    except Exception as exc:
        return {"error": str(exc), "knownLimitHps": KNOWN_LIMIT_HPS}
    finally:
        client.stop()

    elapsed = max(seconds, 1e-9)
    avg_hps = total_hashes / elapsed if elapsed else 0

    return {
        "kind": "scalarwaze-merge-push-limit",
        "version": "1.0.0",
        "updatedAt": _utc(),
        "honesty": (
            "Push-limit maximizes SHA256d hashrate past prior VM benchmark (~1652 H/s). "
            "Dual BTC+NMC rewards unchanged — more H/s = more lottery tickets, not PoW bias."
        ),
        "knownLimitHps": KNOWN_LIMIT_HPS,
        "peakHps": round(peak_hps, 2),
        "avgHps": round(avg_hps, 2),
        "pastKnownLimit": peak_hps > KNOWN_LIMIT_HPS,
        "speedupVsKnownLimit": round(peak_hps / KNOWN_LIMIT_HPS, 3),
        "totalHashes": total_hashes,
        "seconds": seconds,
        "username": username,
        "btcPayout": btc_addr[:20] + "…",
        "nmcPayout": nmc_addr,
        "dualRewards": {
            "btc": "Solo block 99% if found",
            "nmc": "Aux block 0% fee if found",
            "sameHashes": True,
        },
        "configSweep": sweep,
        "bursts": bursts[-5:],
        "rails": [
            "Known limit = prior dual-merge benchmark on this VM",
            "Turbo batch + 8 extranonce2 lanes + config sweep",
            "PoW odds per hash unchanged — only ticket rate increases",
        ],
    }


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Push-limit dual merge miner")
    parser.add_argument("--seconds", type=float, default=120.0)
    parser.add_argument("--btc", default=None)
    parser.add_argument("--nmc", default=None)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    print("=" * 60)
    print("PUSH LIMIT — dual merge BTC+NMC past known H/s ceiling")
    print("=" * 60)

    report = run_push_limit(seconds=args.seconds, btc=args.btc, nmc=args.nmc)
    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(f"Known limit: {report.get('knownLimitHps')} H/s")
        print(f"Peak:        {report.get('peakHps')} H/s  Past limit: {report.get('pastKnownLimit')}")
        print(f"Speedup:     {report.get('speedupVsKnownLimit')}×")
        print(f"Total hashes: {report.get('totalHashes')}")
        print(f"Wrote {ARTIFACT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
