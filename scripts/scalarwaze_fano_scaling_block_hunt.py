#!/usr/bin/env python3
"""
Fano scaling block hunt — find block/share using isomorphic Fano scaling law.

Maps kangaroo S(b)≈2^(α·b+β) onto SHA256d bursts distributed across seven Fano
lines (√7)^(k/7), gated by Fano music chord. Runs until pool accepts or block hit.

Usage:
  python3 scripts/scalarwaze_fano_scaling_block_hunt.py
  python3 scripts/scalarwaze_fano_scaling_block_hunt.py --json
"""

from __future__ import annotations

import argparse
import json
import os
import signal
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ARTIFACT = ROOT / "public/treasure/scalarwaze-fano-scaling-block-hunt.json"
LOG_PATH = Path("/tmp/scalarwaze-fano-scaling-block-hunt.log")

_stop = False
_found = False


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def _log(msg: str) -> None:
    line = f"[{_utc()}] {msg}"
    print(line, flush=True)
    with LOG_PATH.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def _load_dotenv(path: Path) -> None:
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k, v = k.strip(), v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


def write_status(status: Dict[str, Any]) -> None:
    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(status, indent=2) + "\n", encoding="utf-8")


def run_fano_scaling_hunt(max_cycles: int = 0) -> Dict[str, Any]:
    global _found

    from scripts.scalarwaze_auxpow_merged_pool import (
        DEFAULT_BTC,
        DEFAULT_NMC,
        MergedMiningStratumClient,
        MERGED_POOLS,
        DEFAULT_POOL,
        block_target_from_job,
        build_job_context,
        build_merged_username,
        share_target_from_difficulty,
    )
    from scripts.scalarwaze_merge_chipset import hunt_sha256d_accelerated
    from scripts.scalarwaze_fano_scaling_law import IsomorphicFanoScaler
    from scripts.scalarwaze_fano_music import FanoMusicEngine, apply_renice
    from scripts.scalarwaze_height_of_light_trace import HeightOfLightScheduler, write_height_of_light_artifact
    from scripts.scalarwaze_poc import compute_poc, in_poc_goldilocks
    from scripts.scalarwaze_merge_reward_hunt import submit_hits

    _load_dotenv(ROOT / ".env.nmc")
    btc = os.environ.get("BTC_PAYOUT_ADDRESS", DEFAULT_BTC)
    nmc = os.environ.get("NMC_PAYOUT_ADDRESS", DEFAULT_NMC)
    pool = MERGED_POOLS[DEFAULT_POOL]
    username = build_merged_username(btc, nmc)

    scaler = IsomorphicFanoScaler()
    fano_engine = FanoMusicEngine()
    hol = HeightOfLightScheduler(extranonce2_size=4, theta_lane_count=7)
    telemetry: List[Dict[str, float]] = []

    started = _utc()
    total_hashes = 0
    cycles = 0
    pool_accepts = 0
    block_hits = 0
    peak_hps = 0.0
    last_hps = 0.0
    current_job_id: Optional[str] = None
    nonce_offset = 0
    hol_lanes: Optional[List[str]] = None

    status: Dict[str, Any] = {
        "kind": "scalarwaze-fano-scaling-block-hunt",
        "version": "1.0.0",
        "running": True,
        "startedAt": started,
        "targetFound": False,
        "honesty": (
            "Isomorphic Fano scaling maps kangaroo step law onto PoW hash bursts "
            "across seven Fano lines. PoW odds per hash unchanged."
        ),
    }
    write_status(status)

    _log("=" * 60)
    _log("FANO SCALING BLOCK HUNT — isomorphic sqrt7 burst law")
    _log(f"Pool: {pool['host']}:{pool['port']}")
    _log("")

    client = MergedMiningStratumClient(pool["host"], pool["port"], username)
    client.connect()
    if not client.wait_ready(20.0) or not client.wait_job(25.0):
        status["error"] = "pool_not_ready"
        write_status(status)
        return status

    extranonce2 = "0" * (client.extranonce2_size * 2)

    while not _stop and not _found and (max_cycles == 0 or cycles < max_cycles):
        if not client.job or not client.authorized:
            time.sleep(5)
            try:
                client.connect()
                client.wait_job(20.0)
            except Exception:
                continue

        job = client.job
        job_id = str(job.get("job_id", ""))
        is_new_job = bool(job_id and job_id != current_job_id)
        share_target = share_target_from_difficulty(client.difficulty)
        block_target = block_target_from_job(job)

        if is_new_job:
            current_job_id = job_id
            hol_state = hol.on_job(job, client.extranonce1, extranonce2)
            nonce_offset = hol.nonce_offset
            hol_lanes = hol.lane_values
            write_height_of_light_artifact({
                "kind": "scalarwaze-height-of-light",
                "wiredInto": "scalarwaze_fano_scaling_block_hunt",
                "updatedAt": _utc(),
                "nullTrace": hol_state,
            })
            _log(f"NEW JOB {job_id} — Fano isomorphic block burst")

        telemetry.append({"hashrate": last_hps})
        poc = compute_poc(telemetry[-20:]) if len(telemetry) >= 7 else 0.0
        poc_gold = in_poc_goldilocks(poc)

        scale = scaler.sample(share_target, block_target, last_hps, poc, poc_gold)
        scaler.write_artifact(scale)
        fano_state = fano_engine.sample(last_hps, poc=poc, poc_goldilocks=poc_gold)
        fano_engine.write_artifact(fano_state)
        if fano_state["optimization"]["musicGateOpen"]:
            apply_renice(fano_state["optimization"]["renice"])

        burst = scale["primaryBurst"]
        if is_new_job:
            burst = min(burst, scale["totalBlockBurst"] // 7)

        def rebuild(en2: str):
            return build_job_context(
                job, client.extranonce1, en2, client.difficulty, share_target, block_target
            )

        ctx = rebuild(extranonce2)
        hunt = hunt_sha256d_accelerated(
            ctx,
            max_hashes=burst,
            start_nonce=nonce_offset,
            extranonce2_lanes_count=7,
            extranonce2_lane_values=hol_lanes if is_new_job else None,
            rebuild_ctx_fn=rebuild,
            linear=True,
            check_block=is_new_job,
        )

        tried = int(hunt.get("hashesTried") or 0)
        hps = float(hunt.get("hashesPerSec") or 0)
        total_hashes += tried
        last_hps = hps
        peak_hps = max(peak_hps, hps)
        nonce_offset = (nonce_offset + tried) & 0xFFFFFFFF
        cycles += 1

        if hunt.get("blockHits", 0):
            block_hits += int(hunt["blockHits"])

        hits = hunt.get("hits", [])
        if hits:
            subs = submit_hits(client, job, ctx, extranonce2, hits)
            if any(s.get("poolResponse", {}).get("accepted") for s in subs):
                pool_accepts += 1
                _found = True
                kind = hits[0].get("kind", "share")
                _log(f"*** TARGET FOUND — Fano scaling pool accepted {kind}! ***")

        if cycles % 3 == 0 or _found:
            _log(
                f"cycle={cycles} burst={burst:,} H/s={hps:.0f} "
                f"chord={scale['fanoMusic']['chord']:.3f} "
                f"d_share={scale['difficultyBits']['share']:.1f} "
                f"accepts={pool_accepts} block_hits={block_hits}"
            )

        status.update({
            "updatedAt": _utc(),
            "cycles": cycles,
            "totalHashes": total_hashes,
            "lastHps": last_hps,
            "peakHps": peak_hps,
            "poolAccepts": pool_accepts,
            "blockHits": block_hits,
            "targetFound": _found,
            "lastScale": scale,
            "lastFanoMusic": fano_state,
            "lastHunt": {
                "hashesTried": tried,
                "hashesPerSec": hps,
                "bestLeadingZeroBits": hunt.get("bestLeadingZeroBits"),
            },
        })
        write_status(status)

        if _found:
            break

    client.stop()
    status["running"] = False
    status["stoppedAt"] = _utc()
    write_status(status)
    return status


def main(argv: Optional[List[str]] = None) -> int:
    global _stop

    def handle_sig(_s: int, _f: Any) -> None:
        global _stop
        _stop = True

    signal.signal(signal.SIGINT, handle_sig)
    signal.signal(signal.SIGTERM, handle_sig)

    parser = argparse.ArgumentParser(description="Fano scaling block hunt")
    parser.add_argument("--max-cycles", type=int, default=0)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    result = run_fano_scaling_hunt(max_cycles=args.max_cycles)
    if args.json:
        print(json.dumps(result, indent=2))
    return 0 if result.get("targetFound") else 1


if __name__ == "__main__":
    raise SystemExit(main())
