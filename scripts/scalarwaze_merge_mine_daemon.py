#!/usr/bin/env python3
"""
24/7 dual-reward merge miner — SoloPool BTC + Namecoin.

Runs continuous SHA256d bursts with auto-reconnect on pool errors.
Loads wallets from .env.nmc / .env.mining.

Usage:
  python3 scripts/scalarwaze_merge_mine_daemon.py
  python3 scripts/scalarwaze_merge_mine_daemon.py --burst-seconds 300

Tmux (24/7):
  tmux new-session -d -s scalarwaze-merge-mine-247 \\
    'cd /workspace && python3 scripts/scalarwaze_merge_mine_daemon.py'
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
from typing import Any, Dict, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ARTIFACT = ROOT / "public/treasure/scalarwaze-merge-mine-daemon.json"

_stop = False


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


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


def load_mining_env() -> None:
    _load_dotenv(ROOT / ".env.nmc")
    _load_dotenv(ROOT / ".env.mining")


def _handle_stop(signum, frame) -> None:
    global _stop
    _stop = True
    print(f"\n[{_utc()}] Stop signal — shutting down merge daemon…")


def write_status(status: Dict[str, Any]) -> None:
    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(status, indent=2) + "\n", encoding="utf-8")


def run_daemon(
    burst_seconds: float = 90.0,
    burst_hashes: int = 120_000,
    push_limit: bool = True,
    status_interval: int = 1,
) -> int:
    from scripts.scalarwaze_auxpow_merged_pool import (
        DEFAULT_BTC,
        DEFAULT_NMC,
        MergedMiningStratumClient,
        MERGED_POOLS,
        DEFAULT_POOL,
        build_job_context,
        build_merged_username,
        run_merged_session,
        share_target_from_difficulty,
    )
    from scripts.scalarwaze_hexagram_orchestra import WORKER_SUFFIX
    from scripts.scalarwaze_merge_chipset import (
        KNOWN_LIMIT_HPS,
        MergeChipsetOrchestrator,
        hunt_sha256d_push_limit,
    )
    from scripts.scalarwaze_merge_push_limit import sweep_push_config

    load_mining_env()
    btc = os.environ.get("BTC_PAYOUT_ADDRESS", DEFAULT_BTC)
    nmc = os.environ.get("NMC_PAYOUT_ADDRESS", DEFAULT_NMC)
    username = build_merged_username(btc, nmc)

    started_at = _utc()
    start_mono = time.monotonic()
    total_hashes = 0
    total_bursts = 0
    reconnects = 0
    pool_accepts = 0
    last_hps = 0.0
    peak_hps = 0.0
    errors: list[str] = []

    print("=" * 60)
    print("MERGE MINE DAEMON — 24/7 BTC+NMC dual rewards")
    print("=" * 60)
    print(f"Pool:     btc.solopool.eu:3337")
    print(f"Username: {username}")
    print(f"BTC:      {btc}")
    print(f"NMC:      {nmc}")
    print(f"Worker:   {WORKER_SUFFIX}")
    print(f"Burst:    {burst_seconds}s / {burst_hashes} hashes max")
    print(f"Mode:     {'push-limit turbo' if push_limit else 'advanced chipset'}")
    print("")

    push_config: Dict[str, Any] = {"workers": 1, "maxHashes": burst_hashes, "extranonce2Lanes": 8}

    status: Dict[str, Any] = {
        "kind": "scalarwaze-merge-mine-daemon",
        "version": "1.0.0",
        "running": True,
        "startedAt": started_at,
        "updatedAt": started_at,
        "username": username,
        "btcPayout": btc,
        "nmcPayout": nmc,
        "pool": "btc.solopool.eu:3337",
        "dualRewards": True,
        "honesty": (
            "24/7 merged mining daemon — BTC solo + NMC aux on same SHA256d work. "
            "Mainnet CPU odds remain lottery-tiny; daemon maximizes uptime and ticket rate."
        ),
    }
    write_status(status)

    while not _stop:
        try:
            if push_limit:
                pool = MERGED_POOLS[DEFAULT_POOL]
                client = MergedMiningStratumClient(pool["host"], pool["port"], username)
                hunt: Dict[str, Any] = {}
                diag: Dict[str, Any] = {}
                try:
                    client.connect()
                    client.wait_ready(15.0)
                    client.wait_job(20.0)
                    diag = {
                        "subscribed": client.subscribed,
                        "authorized": client.authorized,
                        "hasJob": client.job is not None,
                        "difficulty": client.difficulty,
                    }
                    if client.job and client.authorized:
                        job = client.job
                        target = share_target_from_difficulty(client.difficulty)
                        extranonce2 = "0" * (client.extranonce2_size * 2)

                        def rebuild_ctx(en2: str):
                            return build_job_context(
                                job, client.extranonce1, en2, client.difficulty, target
                            )

                        ctx = rebuild_ctx(extranonce2)
                        orch = MergeChipsetOrchestrator(job_seal=ctx.job_seal)
                        if total_bursts == 0:
                            sweep = sweep_push_config(client, job, target, orch, rebuild_ctx, fast=True)
                            best = sweep.get("best", {})
                            push_config = {
                                "workers": best.get("workers", 1),
                                "maxHashes": best.get("maxHashes", burst_hashes),
                                "extranonce2Lanes": best.get("extranonce2Lanes", 8),
                            }
                            diag["configSweep"] = sweep

                        deadline = time.time() + burst_seconds
                        total_tried = 0
                        all_subs: list = []
                        hps_samples: list = []
                        while time.time() < deadline and client.job and not _stop:
                            burst = hunt_sha256d_push_limit(
                                rebuild_ctx(extranonce2),
                                orch,
                                max_hashes=push_config["maxHashes"],
                                workers=push_config["workers"],
                                extranonce2_lanes_count=push_config["extranonce2Lanes"],
                                rebuild_ctx_fn=rebuild_ctx,
                                turbo=True,
                            )
                            total_tried += burst.get("hashesTried", 0)
                            if burst.get("hashesPerSec"):
                                hps_samples.append(burst["hashesPerSec"])
                            for hit in burst.get("hits", []):
                                req_id = client.submit_share(
                                    job["job_id"],
                                    hit.get("extranonce2", extranonce2),
                                    ctx.ntime,
                                    hit["nonceHex"],
                                )
                                resp = client.wait_submit_response(req_id, timeout=8.0)
                                all_subs.append({**hit, "poolResponse": resp})
                            if any(s.get("poolResponse", {}).get("accepted") for s in all_subs):
                                hunt = {**burst, "poolAccepted": True, "submissions": all_subs}
                                break
                        if not hunt:
                            hunt = {
                                "hashesTried": total_tried,
                                "hashesPerSec": round(
                                    sum(hps_samples) / max(len(hps_samples), 1), 2
                                ),
                                "submissions": all_subs,
                                "poolAccepted": any(
                                    s.get("poolResponse", {}).get("accepted") for s in all_subs
                                ),
                                "pushLimit": True,
                                "knownLimitHps": KNOWN_LIMIT_HPS,
                            }
                finally:
                    client.stop()
            else:
                report = run_merged_session(
                    btc_address=btc,
                    nmc_address=nmc,
                    max_hashes=burst_hashes,
                    seconds=burst_seconds,
                    advanced=True,
                )
                hunt = report.get("hunt", {})
                diag = report.get("diagnose", {})

            hps = float(hunt.get("hashesPerSec") or 0)
            tried = int(hunt.get("hashesTried") or 0)
            total_hashes += tried
            total_bursts += 1
            last_hps = hps
            peak_hps = max(peak_hps, hps)
            if hunt.get("poolAccepted"):
                pool_accepts += 1

            elapsed_h = max((time.monotonic() - start_mono) / 3600.0, 1e-9)
            avg_hps = total_hashes / (elapsed_h * 3600) if elapsed_h > 0 else 0

            print(
                f"[{_utc()}] burst={total_bursts} +{tried} H/s={hps:.0f} "
                f"total={total_hashes:,} auth={diag.get('authorized')} "
                f"accepts={pool_accepts}"
            )

            status.update({
                "updatedAt": _utc(),
                "running": True,
                "pushLimit": push_limit,
                "pushConfig": push_config if push_limit else None,
                "knownLimitHps": KNOWN_LIMIT_HPS if push_limit else None,
                "totalBursts": total_bursts,
                "totalHashes": total_hashes,
                "lastBurstHps": last_hps,
                "peakHps": peak_hps,
                "avgHps": round(avg_hps, 2),
                "uptimeHours": round(elapsed_h, 3),
                "poolAccepts": pool_accepts,
                "reconnects": reconnects,
                "lastDiagnose": diag,
                "lastHunt": {
                    "hashesTried": tried,
                    "hashesPerSec": hps,
                    "poolAccepted": hunt.get("poolAccepted"),
                    "pastKnownLimit": hps > KNOWN_LIMIT_HPS if push_limit else None,
                },
                "errors": errors[-5:],
            })
            write_status(status)

            if not diag.get("authorized"):
                reconnects += 1
                print(f"[{_utc()}] Not authorized — reconnect in 30s…")
                time.sleep(30)
            elif not _stop:
                time.sleep(2)

        except Exception as exc:
            reconnects += 1
            msg = str(exc)
            errors.append(f"{_utc()}: {msg}")
            print(f"[{_utc()}] Error: {msg} — retry in 45s…", file=sys.stderr)
            status.update({
                "updatedAt": _utc(),
                "reconnects": reconnects,
                "errors": errors[-5:],
            })
            write_status(status)
            time.sleep(45)

    status.update({
        "running": False,
        "stoppedAt": _utc(),
        "totalHashes": total_hashes,
        "totalBursts": total_bursts,
    })
    write_status(status)
    print(f"[{_utc()}] Merge daemon stopped. Total hashes: {total_hashes:,}")
    return 0


def main(argv: Optional[list[str]] = None) -> int:
    signal.signal(signal.SIGINT, _handle_stop)
    signal.signal(signal.SIGTERM, _handle_stop)

    parser = argparse.ArgumentParser(description="24/7 dual-reward merge miner daemon")
    parser.add_argument("--burst-seconds", type=float, default=90.0)
    parser.add_argument("--burst-hashes", type=int, default=120_000)
    parser.add_argument("--no-push-limit", action="store_true", help="Use legacy advanced chipset")
    args = parser.parse_args(argv)

    return run_daemon(
        burst_seconds=args.burst_seconds,
        burst_hashes=args.burst_hashes,
        push_limit=not args.no_push_limit,
    )


if __name__ == "__main__":
    raise SystemExit(main())
