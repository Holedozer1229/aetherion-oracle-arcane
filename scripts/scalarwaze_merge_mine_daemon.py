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
    burst_seconds: float = 300.0,
    burst_hashes: int = 150_000,
    status_interval: int = 1,
) -> int:
    from scripts.scalarwaze_auxpow_merged_pool import (
        DEFAULT_BTC,
        DEFAULT_NMC,
        build_merged_username,
        run_merged_session,
    )
    from scripts.scalarwaze_hexagram_orchestra import WORKER_SUFFIX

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
    print("")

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
    parser.add_argument("--burst-seconds", type=float, default=300.0)
    parser.add_argument("--burst-hashes", type=int, default=150_000)
    args = parser.parse_args(argv)

    return run_daemon(
        burst_seconds=args.burst_seconds,
        burst_hashes=args.burst_hashes,
    )


if __name__ == "__main__":
    raise SystemExit(main())
