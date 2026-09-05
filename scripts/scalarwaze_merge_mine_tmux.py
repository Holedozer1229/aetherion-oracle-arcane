#!/usr/bin/env python3
"""Start/stop/status for 24/7 merge miner tmux session."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SESSION = "scalarwaze-merge-mine-247"
TMUX_CONF = "/exec-daemon/tmux.portal.conf"
ARTIFACT = ROOT / "public/treasure/scalarwaze-merge-mine-daemon.json"


def tmux_conf() -> list[str]:
    return ["-f", TMUX_CONF] if Path(TMUX_CONF).exists() else []


def has_session() -> bool:
    return (
        subprocess.run(
            ["tmux", *tmux_conf(), "has-session", "-t", SESSION],
            capture_output=True,
        ).returncode
        == 0
    )


def cmd_start() -> int:
    conf = tmux_conf()
    if has_session():
        print(f"Session '{SESSION}' already running")
        return 0
    subprocess.run(
        ["tmux", *conf, "new-session", "-d", "-s", SESSION, "-c", str(ROOT)],
        check=True,
    )
    daemon_cmd = "python3 ./scripts/scalarwaze_merge_mine_daemon.py --burst-seconds 300"
    subprocess.run(
        ["tmux", *conf, "send-keys", "-t", f"{SESSION}:0.0", f"cd {ROOT} && {daemon_cmd}", "C-m"],
        check=True,
    )
    print(f"Started 24/7 merge miner in tmux session '{SESSION}'")
    print(f"  Attach: tmux attach -t {SESSION}")
    return 0


def cmd_stop() -> int:
    if not has_session():
        print(f"Session '{SESSION}' not running")
        return 0
    subprocess.run(
        ["tmux", *tmux_conf(), "send-keys", "-t", f"{SESSION}:0.0", "C-c"],
        check=False,
    )
    print(f"Sent stop to '{SESSION}'")
    return 0


def cmd_status() -> int:
    running = has_session()
    print(f"tmux session '{SESSION}': {'RUNNING' if running else 'stopped'}")
    if ARTIFACT.exists():
        data = json.loads(ARTIFACT.read_text())
        print(f"  Uptime:      {data.get('uptimeHours', 0)} h")
        print(f"  Total hashes:{data.get('totalHashes', 0):,}")
        print(f"  Last H/s:    {data.get('lastBurstHps', 0)}")
        print(f"  Peak H/s:    {data.get('peakHps', 0)}")
        print(f"  Bursts:      {data.get('totalBursts', 0)}")
        print(f"  BTC:         {data.get('btcPayout', '')}")
        print(f"  NMC:         {data.get('nmcPayout', '')}")
    return 0


def main() -> int:
    action = sys.argv[1] if len(sys.argv) > 1 else "status"
    if action == "start":
        return cmd_start()
    if action == "stop":
        return cmd_stop()
    return cmd_status()


if __name__ == "__main__":
    raise SystemExit(main())
