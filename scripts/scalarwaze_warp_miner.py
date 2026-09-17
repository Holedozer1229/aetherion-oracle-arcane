#!/usr/bin/env python3
"""
Warp Miner — wormhole-phase nonce warp + isomorphic Fano scaling block hunt.

Combines:
  Δτ wormhole displacement → nonce warp offset per job/cycle
  Fano √7 isomorphic burst law → hash budget per line
  HOL null trace + precognitive spooky lookahead

Honesty: warp reorders nonce search lanes via phase offsets — PoW per hash unchanged.

Usage:
  python3 scripts/scalarwaze_warp_miner.py
  python3 scripts/scalarwaze_warp_miner.py --json
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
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

ARTIFACT = ROOT / "public/treasure/scalarwaze-warp-miner.json"
LOG_PATH = Path("/tmp/scalarwaze-warp-miner.log")

_stop = False
_reward_found = False

WARP_HONESTY = (
    "Warp miner applies longitudinal wormhole phase Δτ to nonce start offsets "
    "and Fano isomorphic burst scaling. Search order warps across jobs — "
    "SHA256d PoW validity and per-hash odds are unchanged."
)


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


def warp_nonce_offset(
    wormhole_tick: int,
    job_id: str,
    hol_offset: int,
    precog_nonce: Optional[int] = None,
) -> int:
    """Map wormhole phase + job seal to 32-bit nonce warp landing."""
    from scripts.scalarwaze_spooky_nonce import longitudinal_wormhole_phase

    tau = longitudinal_wormhole_phase(wormhole_tick)
    phase_frac = tau / (2.0 * math.pi)
    warp_jump = int(phase_frac * 0xFFFFFFFF)
    job_seed = int(hashlib.sha256(job_id.encode()).hexdigest()[:8], 16)
    base = (hol_offset + warp_jump + job_seed) & 0xFFFFFFFF
    if precog_nonce is not None:
        base = (base ^ precog_nonce) & 0xFFFFFFFF
    return base


def write_status(status: Dict[str, Any]) -> None:
    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(status, indent=2) + "\n", encoding="utf-8")


def run_warp_miner(max_cycles: int = 0) -> Dict[str, Any]:
    global _reward_found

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
    from scripts.scalarwaze_precognitive_nonce import PrecognitiveSpookyScheduler
    from scripts.scalarwaze_spooky_nonce import SpookyNonceSearcher, longitudinal_wormhole_phase

    _load_dotenv(ROOT / ".env.nmc")
    btc = os.environ.get("BTC_PAYOUT_ADDRESS", DEFAULT_BTC)
    nmc = os.environ.get("NMC_PAYOUT_ADDRESS", DEFAULT_NMC)
    pool = MERGED_POOLS[DEFAULT_POOL]
    username = build_merged_username(btc, nmc)

    scaler = IsomorphicFanoScaler()
    fano_engine = FanoMusicEngine()
    hol = HeightOfLightScheduler(extranonce2_size=4, theta_lane_count=7)
    precog = PrecognitiveSpookyScheduler(lookahead=512)
    spooky = SpookyNonceSearcher()
    telemetry: List[Dict[str, float]] = []

    started = _utc()
    total_hashes = 0
    cycles = 0
    warps = 0
    pool_accepts = 0
    block_hits = 0
    peak_hps = 0.0
    last_hps = 0.0
    current_job_id: Optional[str] = None
    hol_lanes: Optional[List[str]] = None
    wormhole_tick = 0

    status: Dict[str, Any] = {
        "kind": "scalarwaze-warp-miner",
        "version": "1.0.0",
        "running": True,
        "startedAt": started,
        "rewardFound": False,
        "honesty": WARP_HONESTY,
    }
    write_status(status)

    _log("=" * 60)
    _log("WARP MINER ENGAGED — wormhole Δτ + Fano isomorphic scaling")
    _log(f"Pool: {pool['host']}:{pool['port']}")
    _log(f"BTC: {btc}")
    _log(f"NMC: {nmc}")
    _log("")

    client = MergedMiningStratumClient(pool["host"], pool["port"], username)
    client.connect()
    if not client.wait_ready(20.0) or not client.wait_job(25.0):
        status["error"] = "pool_not_ready"
        write_status(status)
        return status

    extranonce2 = "0" * (client.extranonce2_size * 2)

    while not _stop and not _reward_found and (max_cycles == 0 or cycles < max_cycles):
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

        hol_offset = 0
        if is_new_job:
            current_job_id = job_id
            hol_state = hol.on_job(job, client.extranonce1, extranonce2)
            hol_offset = hol.nonce_offset
            hol_lanes = hol.lane_values
            blob = f"{job.get('prevhash','')}{job_id}"
            precog.on_job(blob_hex=blob, height=cycles, poc=0.53)
            precog.write_artifact()
            write_height_of_light_artifact({
                "kind": "scalarwaze-height-of-light",
                "wiredInto": "scalarwaze_warp_miner",
                "updatedAt": _utc(),
                "nullTrace": hol_state,
            })
            wormhole_tick += 1
            warps += 1
            _log(
                f"WARP job={job_id} τ={longitudinal_wormhole_phase(wormhole_tick):.4f} "
                f"tick={wormhole_tick}"
            )

        telemetry.append({"hashrate": last_hps})
        poc = compute_poc(telemetry[-20:]) if len(telemetry) >= 7 else 0.0
        poc_gold = in_poc_goldilocks(poc)

        scale = scaler.sample(share_target, block_target, last_hps, poc, poc_gold)
        scaler.write_artifact(scale)
        fano_state = fano_engine.sample(last_hps, poc=poc, poc_goldilocks=poc_gold)
        fano_engine.write_artifact(fano_state)
        opt = fano_state["optimization"]
        if opt["musicGateOpen"]:
            apply_renice(opt["renice"])

        burst = scale["primaryBurst"]
        if opt["musicGateOpen"]:
            burst = min(int(burst * math.sqrt(7)), 2_000_000)
        if is_new_job:
            burst = min(burst, scale["totalBlockBurst"] // 7)

        precog_batch = precog.next_batch(1, blob_hex=job_id, height=cycles, poc=poc)
        precog_nonce = precog_batch[0] if precog_batch else None
        nonce_start = warp_nonce_offset(wormhole_tick, job_id, hol_offset, precog_nonce)
        spooky_state = spooky.state(blob_hex=job_id, height=cycles, poc=poc)
        spooky.write_artifact(blob_hex=job_id, height=cycles, poc=poc)

        def rebuild(en2: str):
            return build_job_context(
                job, client.extranonce1, en2, client.difficulty, share_target, block_target
            )

        ctx = rebuild(extranonce2)
        hunt = hunt_sha256d_accelerated(
            ctx,
            max_hashes=burst,
            start_nonce=nonce_start,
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
        wormhole_tick += 1
        cycles += 1

        if hunt.get("blockHits", 0):
            block_hits += int(hunt["blockHits"])

        hits = hunt.get("hits", [])
        if hits:
            subs = submit_hits(client, job, ctx, extranonce2, hits)
            if any(s.get("poolResponse", {}).get("accepted") for s in subs):
                pool_accepts += 1
                _reward_found = True
                kind = hits[0].get("kind", "share")
                _log(f"*** WARP REWARD — pool accepted {kind}! ***")

        if cycles % 3 == 0 or _reward_found:
            _log(
                f"warp={warps} cycle={cycles} burst={burst:,} H/s={hps:.0f} "
                f"nonce@{nonce_start} τ={longitudinal_wormhole_phase(wormhole_tick):.3f} "
                f"chord={scale['fanoMusic']['chord']:.3f} accepts={pool_accepts}"
            )

        status.update({
            "updatedAt": _utc(),
            "cycles": cycles,
            "warps": warps,
            "wormholeTick": wormhole_tick,
            "wormholePhaseRad": round(longitudinal_wormhole_phase(wormhole_tick), 6),
            "totalHashes": total_hashes,
            "lastHps": last_hps,
            "peakHps": peak_hps,
            "poolAccepts": pool_accepts,
            "blockHits": block_hits,
            "rewardFound": _reward_found,
            "lastWarp": {
                "jobId": job_id,
                "nonceStart": nonce_start,
                "precogNonce": precog_nonce,
                "burst": burst,
                "spookyThetaRad": spooky_state.get("intanglementThetaRad"),
            },
            "lastScale": scale,
            "lastFanoMusic": fano_state,
        })
        write_status(status)

        if _reward_found:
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
        _log("Signal — warp miner continues until reward")

    signal.signal(signal.SIGINT, handle_sig)
    signal.signal(signal.SIGTERM, handle_sig)

    parser = argparse.ArgumentParser(description="Warp miner — wormhole + Fano scaling")
    parser.add_argument("--max-cycles", type=int, default=0)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    result = run_warp_miner(max_cycles=args.max_cycles)
    if args.json:
        print(json.dumps(result, indent=2))
    return 0 if result.get("rewardFound") else 1


if __name__ == "__main__":
    raise SystemExit(main())
