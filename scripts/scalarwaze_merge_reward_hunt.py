#!/usr/bin/env python3
"""
Optimize and merge-mine until pool accepts a share (dual BTC+NMC reward path).

Runs push-limit config sweep, then continuous turbo bursts with share submission.
Re-sweeps when H/s drops or every N cycles. Exits on poolAccepted=True.

Honesty: CPU mainnet share at diff ~512 is rare; block reward astronomically unlikely.
This maximizes ticket rate (H/s + uptime), not PoW bias.

Usage:
  python3 scripts/scalarwaze_merge_reward_hunt.py
  python3 scripts/scalarwaze_merge_reward_hunt.py --reopt-every 15 --burst-hashes 120000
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

ARTIFACT = ROOT / "public/treasure/scalarwaze-merge-reward-hunt.json"
LOG_PATH = Path("/tmp/scalarwaze-merge-reward-hunt.log")

_stop = False
_reward_found = False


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


def _handle_stop(signum, frame) -> None:
    global _stop
    _stop = True
    _log("Stop signal — shutting down reward hunt…")


def write_status(status: Dict[str, Any]) -> None:
    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(status, indent=2) + "\n", encoding="utf-8")


def submit_hits(
    client,
    job: Dict[str, Any],
    ctx,
    extranonce2: str,
    hits: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    submissions: List[Dict[str, Any]] = []
    for hit in hits:
        req_id = client.submit_share(
            job["job_id"],
            hit.get("extranonce2", extranonce2),
            ctx.ntime,
            hit["nonceHex"],
        )
        resp = client.wait_submit_response(req_id, timeout=8.0)
        entry = {**hit, "poolResponse": resp}
        submissions.append(entry)
        if resp.get("accepted"):
            _log(f"POOL ACCEPTED share nonce={hit['nonceHex']} hash={hit.get('hashHex', '')[:16]}…")
    return submissions


def run_reward_hunt(
    reopt_every: int = 20,
    burst_hashes: int = 120_000,
    max_runtime_hours: float = 0.0,
) -> int:
    from scripts.scalarwaze_auxpow_merged_pool import (
        DEFAULT_BTC,
        DEFAULT_NMC,
        MergedMiningStratumClient,
        MERGED_POOLS,
        DEFAULT_POOL,
        block_target_from_job,
        build_job_context,
        build_merged_username,
        job_block_metadata,
        share_target_from_difficulty,
    )
    from scripts.scalarwaze_merge_chipset import (
        ACCELERATED_BASELINE_HPS,
        KNOWN_LIMIT_HPS,
        MergeChipsetOrchestrator,
        hunt_sha256d_accelerated,
    )
    from scripts.scalarwaze_merge_push_limit import sweep_push_config
    from scripts.scalarwaze_hexagram_orchestra import WORKER_SUFFIX
    from scripts.scalarwaze_height_of_light_trace import (
        HeightOfLightScheduler,
        height_of_light_metadata,
        write_height_of_light_artifact,
    )

    _load_dotenv(ROOT / ".env.nmc")
    _load_dotenv(ROOT / ".env.mining")

    btc = os.environ.get("BTC_PAYOUT_ADDRESS", DEFAULT_BTC)
    nmc = os.environ.get("NMC_PAYOUT_ADDRESS", DEFAULT_NMC)
    pool = MERGED_POOLS[DEFAULT_POOL]
    username = build_merged_username(btc, nmc)

    started_at = _utc()
    start_mono = time.monotonic()
    total_hashes = 0
    cycles = 0
    pool_accepts = 0
    local_hits = 0
    peak_hps = 0.0
    last_hps = 0.0
    reconnects = 0
    errors: List[str] = []
    config: Dict[str, Any] = {
        "maxHashes": burst_hashes,
        "extranonce2Lanes": 1,
        "thetaLanes": 4,
        "linear": True,
    }
    sweep_history: List[Dict[str, Any]] = []
    current_job_id: Optional[str] = None
    hol_scheduler = HeightOfLightScheduler(
        extranonce2_size=4,
        theta_lane_count=config.get("thetaLanes", 4),
    )
    hol_lane_values: Optional[List[str]] = None
    nonce_offset = 0
    block_attempts = 0
    best_block_zeros = 0
    last_block_attempt: Optional[Dict[str, Any]] = None
    ctx_cache: Dict[str, Any] = {}

    def write_hol_from_scheduler(job_meta: Optional[Dict[str, Any]] = None) -> None:
        if not hol_scheduler.state:
            return
        hol = hol_scheduler.state
        write_height_of_light_artifact({
            "kind": "scalarwaze-height-of-light",
            "version": "1.0.0",
            "updatedAt": _utc(),
            "honesty": height_of_light_metadata()["honesty"],
            "running": True,
            "wiredInto": "scalarwaze_merge_reward_hunt",
            "jobSeal": hol.get("jobSeal"),
            "metrics": hol.get("metrics"),
            "nullTrace": {
                "segment": hol.get("segment"),
                "nonceOffset": hol.get("nonceOffset"),
                "extranonce2Lanes": hol.get("extranonce2Lanes"),
            },
            "scheduler": {
                "segmentIndex": hol_scheduler.segment_index,
                "prevJobId": hol_scheduler.prev_job_id,
            },
            "lastJob": job_meta,
        })

    def cached_rebuild(active_job: Dict[str, Any], en2: str, share_target: int, block_target: int):
        key = f"{active_job.get('job_id')}|{en2}"
        if key not in ctx_cache:
            ctx_cache[key] = build_job_context(
                active_job,
                client.extranonce1,
                en2,
                client.difficulty,
                share_target,
                block_target,
            )
        return ctx_cache[key]

    def accelerated_burst(
        active_job: Dict[str, Any],
        is_new_job: bool = False,
    ) -> Optional[Dict[str, Any]]:
        """Fused accelerated burst — block + share targets in one linear turbo pass."""
        nonlocal total_hashes, last_hps, peak_hps, local_hits, pool_accepts
        nonlocal block_attempts, best_block_zeros, last_block_attempt, nonce_offset, hol_lane_values

        block_target = block_target_from_job(active_job)
        share_target = share_target_from_difficulty(client.difficulty)
        meta = job_block_metadata(active_job)

        if is_new_job:
            ctx_cache.clear()
            hol = hol_scheduler.on_job(active_job, client.extranonce1, extranonce2)
            nonce_offset = hol_scheduler.nonce_offset
            hol_lane_values = hol_scheduler.lane_values
            seg = hol["segment"]
            tr = hol["metrics"]
            write_hol_from_scheduler(meta)
            _log(
                f"NULL TRACE {seg['label']} id={seg['nullPathId']} "
                f"job={meta['jobId']} H_L={tr['H_L']:.4f} Θ_L={tr['theta_L']:.4f} "
                f"band={tr['resonanceBand']} seal={hol.get('jobSeal', '')[:16]}… nonce@{nonce_offset}"
            )
            _log(
                f"NEW JOB {meta['jobId']} nbits={meta['nbits']} "
                f"target~{meta['blockTargetBits']}b — accelerated direct block…"
            )
            block_attempts += 1

        def rebuild(en2: str):
            return cached_rebuild(active_job, en2, share_target, block_target)

        burst_ctx = rebuild(extranonce2)
        if is_new_job:
            burst_hashes_job = min(config["maxHashes"], 120_000)
        else:
            burst_hashes_job = config["maxHashes"]

        hunt = hunt_sha256d_accelerated(
            burst_ctx,
            max_hashes=burst_hashes_job,
            start_nonce=nonce_offset,
            extranonce2_lanes_count=config["extranonce2Lanes"],
            extranonce2_lane_values=hol_lane_values if is_new_job else None,
            rebuild_ctx_fn=rebuild,
            linear=config.get("linear", True),
            check_block=is_new_job,
        )
        nonce_offset = (nonce_offset + int(hunt.get("hashesTried") or 0)) & 0xFFFFFFFF

        tried = int(hunt.get("hashesTried") or 0)
        hps = float(hunt.get("hashesPerSec") or 0)
        total_hashes += tried
        last_hps = hps
        peak_hps = max(peak_hps, hps)
        lz = int(hunt.get("bestLeadingZeroBits") or 0)
        if lz > best_block_zeros:
            best_block_zeros = lz

        if is_new_job:
            last_block_attempt = {
                "at": _utc(),
                "job": meta,
                "nullTrace": hol_scheduler.state.get("segment") if hol_scheduler.state else None,
                "heightOfLight": hol_scheduler.state.get("metrics") if hol_scheduler.state else None,
                "jobSeal": hol_scheduler.state.get("jobSeal") if hol_scheduler.state else None,
                "hashesTried": tried,
                "hashesPerSec": hps,
                "bestLeadingZeroBits": lz,
                "blockHits": hunt.get("blockHits", 0),
                "shareHits": hunt.get("localShareHits", 0),
                "bestHash": hunt.get("bestHash", "")[:24] + "…",
                "accelerated": True,
            }
            _log(
                f"accel burst +{tried} H/s={hps:.0f} best_zeros={lz} "
                f"block={hunt.get('blockHits', 0)} share={hunt.get('localShareHits', 0)}"
            )

        hits = hunt.get("hits", [])
        if hits:
            local_hits += len(hits)
            subs = submit_hits(client, active_job, burst_ctx, extranonce2, hits)
            if any(s.get("poolResponse", {}).get("accepted") for s in subs):
                pool_accepts += 1
                global _reward_found
                _reward_found = True
                kind = hits[0].get("kind", "share")
                _log(f"REWARD FOUND — pool accepted {kind}! Dual BTC+NMC path active.")
                return {"accepted": True, "kind": kind, "submission": subs[0], "hunt": hunt}

        return {"accepted": False, "hunt": hunt, "meta": meta}

    _log("=" * 60)
    _log("MERGE REWARD HUNT — optimize until pool accepts share")
    _log(f"Pool: {pool['host']}:{pool['port']}  Worker: {WORKER_SUFFIX}")
    _log(f"BTC: {btc}")
    _log(f"NMC: {nmc}")
    _log(f"Known limit: {KNOWN_LIMIT_HPS} H/s | accelerated baseline: {ACCELERATED_BASELINE_HPS} H/s")
    _log("Mode: linear turbo + 6D null trace (H_L nonce, Θ_L lanes)")
    _log("")

    status: Dict[str, Any] = {
        "kind": "scalarwaze-merge-reward-hunt",
        "version": "1.0.0",
        "running": True,
        "rewardFound": False,
        "startedAt": started_at,
        "updatedAt": started_at,
        "username": username,
        "btcPayout": btc,
        "nmcPayout": nmc,
        "pool": f"{pool['host']}:{pool['port']}",
        "dualRewards": True,
        "knownLimitHps": KNOWN_LIMIT_HPS,
        "acceleratedBaselineHps": ACCELERATED_BASELINE_HPS,
        "heightOfLight": height_of_light_metadata(),
        "honesty": (
            "Accelerated linear SHA256d turbo + dual block/share target checks. "
            "PoW odds per hash are fixed; only hashrate and uptime increase ticket rate. "
            "CPU mainnet block odds remain astronomically tiny."
        ),
    }
    write_status(status)

    client = MergedMiningStratumClient(pool["host"], pool["port"], username)

    def reconnect() -> bool:
        nonlocal reconnects
        try:
            client.stop()
            time.sleep(3)
            client.connect()
            ready = client.wait_ready(20.0)
            has_job = client.wait_job(25.0)
            if not ready or not has_job:
                reconnects += 1
                return False
            return True
        except Exception as exc:
            reconnects += 1
            errors.append(f"{_utc()}: reconnect {exc}")
            return False

    try:
        client.connect()
        if not client.wait_ready(20.0) or not client.wait_job(25.0):
            _log("Pool not ready — retrying…")
            if not reconnect():
                _log("Failed to connect to pool")
                return 1

        job = client.job
        target = share_target_from_difficulty(client.difficulty)
        extranonce2 = "0" * (client.extranonce2_size * 2)

        def rebuild_ctx(en2: str):
            return build_job_context(
                job,
                client.extranonce1,
                en2,
                client.difficulty,
                target,
                block_target_from_job(job),
            )

        ctx = rebuild_ctx(extranonce2)
        orch = MergeChipsetOrchestrator(job_seal=ctx.job_seal)

        _log("Running accelerated config sweep…")
        sweep = sweep_push_config(client, job, target, orch, rebuild_ctx, fast=True)
        sweep_history.append({"at": _utc(), **sweep})
        best = sweep.get("best", {})
        config = {
            "maxHashes": best.get("maxHashes", burst_hashes),
            "extranonce2Lanes": best.get("extranonce2Lanes", 1),
            "linear": True,
        }
        _log(
            f"Best config: hashes={config['maxHashes']} lanes={config['extranonce2Lanes']} "
            f"peak={best.get('hashesPerSec', 0)} H/s"
        )

        if job:
            current_job_id = str(job.get("job_id", ""))
            block_result = accelerated_burst(job, is_new_job=True)
            if block_result and block_result.get("accepted"):
                status.update({
                    "rewardFound": True,
                    "rewardAt": _utc(),
                    "rewardKind": block_result.get("kind"),
                    "rewardSubmission": block_result.get("submission"),
                    "running": False,
                    "accelerated": True,
                })
                write_status(status)
                return 0
            cycles += 1

        deadline = (
            start_mono + max_runtime_hours * 3600.0 if max_runtime_hours > 0 else float("inf")
        )

        while not _stop and time.monotonic() < deadline:
            if not client.job or not client.authorized:
                _log("Lost pool connection — reconnecting…")
                if not reconnect():
                    time.sleep(30)
                    continue
                job = client.job
                target = share_target_from_difficulty(client.difficulty)
                extranonce2 = "0" * (client.extranonce2_size * 2)
                ctx = rebuild_ctx(extranonce2)
                orch.bind_job(ctx.job_seal)
                current_job_id = None

            job_id = str(client.job.get("job_id", "")) if client.job else ""
            is_new_job = bool(job_id and job_id != current_job_id)
            if is_new_job:
                job = client.job
                target = share_target_from_difficulty(client.difficulty)
                current_job_id = job_id

            if cycles > 0 and cycles % reopt_every == 0 and not is_new_job:
                _log(f"Re-optimizing config (cycle {cycles})…")
                sweep = sweep_push_config(client, job, target, orch, rebuild_ctx)
                sweep_history.append({"at": _utc(), **sweep})
                best = sweep.get("best", {})
                new_hps = best.get("hashesPerSec", 0)
                if new_hps >= last_hps * 0.85:
                    config = {
                        "maxHashes": best.get("maxHashes", config["maxHashes"]),
                        "extranonce2Lanes": best.get("extranonce2Lanes", config["extranonce2Lanes"]),
                        "linear": True,
                    }
                    _log(f"Updated config peak={new_hps} H/s")

            result = accelerated_burst(job, is_new_job=is_new_job)
            if result and result.get("accepted"):
                status.update({
                    "rewardFound": True,
                    "rewardAt": _utc(),
                    "rewardKind": result.get("kind"),
                    "rewardSubmission": result.get("submission"),
                    "running": False,
                    "accelerated": True,
                })
                write_status(status)
                return 0

            hunt = result.get("hunt", {}) if result else {}
            cycles += 1
            tried = int(hunt.get("hashesTried") or 0)
            hps = float(hunt.get("hashesPerSec") or 0)

            elapsed_h = max((time.monotonic() - start_mono) / 3600.0, 1e-9)
            avg_hps = total_hashes / (elapsed_h * 3600) if elapsed_h > 0 else 0

            if cycles % 5 == 0 or hunt.get("pastAcceleratedBaseline"):
                _log(
                    f"cycle={cycles} +{tried} H/s={hps:.0f} peak={peak_hps:.0f} "
                    f"total={total_hashes:,} zeros={best_block_zeros} accepts={pool_accepts}"
                )

            status.update({
                "updatedAt": _utc(),
                "running": True,
                "accelerated": True,
                "cycles": cycles,
                "totalHashes": total_hashes,
                "lastHps": last_hps,
                "peakHps": peak_hps,
                "avgHps": round(avg_hps, 2),
                "uptimeHours": round(elapsed_h, 4),
                "pastKnownLimit": peak_hps > KNOWN_LIMIT_HPS,
                "pastAcceleratedBaseline": peak_hps > ACCELERATED_BASELINE_HPS,
                "speedupVsKnownLimit": round(peak_hps / KNOWN_LIMIT_HPS, 3),
                "speedupVsAcceleratedBaseline": round(peak_hps / ACCELERATED_BASELINE_HPS, 3),
                "poolAccepts": pool_accepts,
                "localShareHits": local_hits,
                "directBlock": {
                    "attempts": block_attempts,
                    "bestLeadingZeroBits": best_block_zeros,
                    "lastAttempt": last_block_attempt,
                },
                "heightOfLightTrace": hol_scheduler.state,
                "nullSegmentIndex": hol_scheduler.segment_index,
                "config": config,
                "lastSweep": sweep_history[-1] if sweep_history else None,
                "lastHunt": {
                    "hashesTried": tried,
                    "hashesPerSec": hps,
                    "bestHash": hunt.get("bestHash", "")[:20] + "…",
                    "bestLeadingZeroBits": hunt.get("bestLeadingZeroBits"),
                    "pastAcceleratedBaseline": hunt.get("pastAcceleratedBaseline"),
                },
                "reconnects": reconnects,
                "errors": errors[-5:],
            })
            write_status(status)

    except Exception as exc:
        errors.append(f"{_utc()}: {exc}")
        _log(f"Error: {exc} — retry in 30s…")
        write_status({**status, "errors": errors[-5:], "updatedAt": _utc()})
        time.sleep(30)
        if not _stop:
            return run_reward_hunt(reopt_every=reopt_every, burst_hashes=burst_hashes)
    finally:
        client.stop()

    status.update({
        "running": False,
        "stoppedAt": _utc(),
        "totalHashes": total_hashes,
        "cycles": cycles,
        "rewardFound": _reward_found,
    })
    write_status(status)
    _log(f"Reward hunt stopped. Total hashes: {total_hashes:,}  accepts: {pool_accepts}")
    return 0 if _reward_found else 0


def main(argv: Optional[list[str]] = None) -> int:
    signal.signal(signal.SIGINT, _handle_stop)
    signal.signal(signal.SIGTERM, _handle_stop)

    parser = argparse.ArgumentParser(description="Optimize merge-miner until pool accepts share")
    parser.add_argument("--reopt-every", type=int, default=20, help="Re-sweep config every N cycles")
    parser.add_argument("--burst-hashes", type=int, default=250_000)
    parser.add_argument("--max-hours", type=float, default=0.0, help="0 = run until reward or stop")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    rc = run_reward_hunt(
        reopt_every=args.reopt_every,
        burst_hashes=args.burst_hashes,
        max_runtime_hours=args.max_hours,
    )

    if args.json and ARTIFACT.exists():
        print(ARTIFACT.read_text())
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
