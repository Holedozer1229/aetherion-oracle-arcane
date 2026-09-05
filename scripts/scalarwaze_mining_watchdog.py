#!/usr/bin/env python3
"""
ScalarWaze mining watchdog — keeps lottery hunt + XMRig alive 24/7.

Runs scale optimizations periodically, restarts hunt if it stopped (e.g. false
positive block detection), and kills CPU parasites.

Usage:
  python3 scripts/scalarwaze_mining_watchdog.py
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ARTIFACT = ROOT / "public/treasure/scalarwaze-mining-watchdog.json"
HUNT_LOG = Path("/tmp/scalarwaze-lottery-hunt.log")
TMUX_SESSION = "scalarwaze-lottery-hunt"


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def hunt_running() -> bool:
    try:
        out = subprocess.check_output(["pgrep", "-f", "scalarwaze_lottery_hunt.py"], text=True)
        return bool(out.strip())
    except subprocess.CalledProcessError:
        return False


def xmrig_running() -> bool:
    try:
        out = subprocess.check_output(["pgrep", "-f", "scalarwaze-lottery-xmrig"], text=True)
        return bool(out.strip())
    except subprocess.CalledProcessError:
        return False


def hashrate_hps() -> float:
    try:
        import urllib.request

        with urllib.request.urlopen("http://127.0.0.1:18080/1/summary", timeout=3) as resp:
            d = json.loads(resp.read().decode())
        hr = d.get("hashrate", {})
        if isinstance(hr, dict):
            t = hr.get("total") or [0]
            return float(t[1] or t[0] or 0)
    except Exception:
        pass
    return 0.0


def ensure_tmux_hunt() -> bool:
    if hunt_running():
        return False
    subprocess.run(
        [
            "tmux",
            "-f",
            "/exec-daemon/tmux.portal.conf",
            "has-session",
            "-t",
            TMUX_SESSION,
        ],
        capture_output=True,
    )
    # Create or reuse session
    subprocess.run(
        [
            "tmux",
            "-f",
            "/exec-daemon/tmux.portal.conf",
            "new-session",
            "-d",
            "-s",
            TMUX_SESSION,
            "-c",
            str(ROOT),
        ],
        capture_output=True,
    )
    subprocess.run(
        [
            "tmux",
            "-f",
            "/exec-daemon/tmux.portal.conf",
            "send-keys",
            "-t",
            f"{TMUX_SESSION}:0.0",
            f"cd {ROOT} && python3 ./scripts/scalarwaze_lottery_hunt.py",
            "C-m",
        ],
        check=False,
    )
    return True


def watchdog_loop(interval: int = 120) -> None:
    from scripts.scalarwaze_mining_scale import apply_max_scale, stop_parasites

    print(f"[watchdog] started {_utc()}", flush=True)
    cycles = 0
    volition_mode = "lottery"
    while True:
        cycles += 1
        stopped = stop_parasites()
        hr = hashrate_hps()
        restarted_hunt = False

        if cycles % 5 == 1:
            try:
                from scripts.scalarwaze_volition_miner import build_status, load_profit_gate

                gate = load_profit_gate()
                if gate.get("verdict") != "IDLE" or os.environ.get("MINING_FORCE") == "1":
                    v = build_status(os.environ.get("VOLITION_INTENT", "auto"), 0.3, hr)
                    volition_mode = v["decision"]["mode"]
            except Exception:
                pass

        if volition_mode == "lottery" and not hunt_running():
            restarted_hunt = ensure_tmux_hunt()
        elif volition_mode == "idle" and hunt_running():
            subprocess.run(["pkill", "-f", "scalarwaze_lottery_hunt.py"], capture_output=True)

        if hr < 1500 and cycles % 3 == 1:
            apply_max_scale(restart=True)
            hr = hashrate_hps()

        report: Dict[str, Any] = {
            "kind": "scalarwaze-mining-watchdog",
            "updatedAt": _utc(),
            "cycles": cycles,
            "hashrateHps": round(hr, 1),
            "huntRunning": hunt_running(),
            "xmrigRunning": xmrig_running(),
            "parasitesStopped": stopped,
            "huntRestarted": restarted_hunt,
            "volitionMode": volition_mode,
        }
        ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        print(
            f"[watchdog] hr={hr:.0f} hunt={report['huntRunning']} xmrig={report['xmrigRunning']}",
            flush=True,
        )
        time.sleep(interval)


def main(argv: Optional[list[str]] = None) -> int:
    import argparse

    parser = argparse.ArgumentParser(description="ScalarWaze mining watchdog")
    parser.add_argument("--interval", type=int, default=120)
    parser.add_argument("--once", action="store_true")
    args = parser.parse_args(argv)

    if args.once:
        from scripts.scalarwaze_mining_scale import stop_parasites

        stop_parasites()
        if not hunt_running():
            ensure_tmux_hunt()
        print(json.dumps({"hashrateHps": hashrate_hps(), "hunt": hunt_running()}, indent=2))
        return 0

    watchdog_loop(interval=args.interval)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
