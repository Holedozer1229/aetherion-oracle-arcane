#!/usr/bin/env python3
"""
ScalarWaze mining watchdog — volition stack + Fano music + lottery hunt 24/7.

Runs scale optimizations periodically, routes via Proof of Volition (PoV),
optimizes with Fano √7 music (renice / intervals), and keeps hunt alive.

Usage:
  python3 scripts/scalarwaze_mining_watchdog.py
  python3 scripts/scalarwaze_mining_watchdog.py --once
  VOLITION_INTENT=lottery MINING_LOTTERY=1 python3 scripts/scalarwaze_mining_watchdog.py
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import Any, Dict, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ARTIFACT = ROOT / "public/treasure/scalarwaze-mining-watchdog.json"


def watchdog_loop(interval: int = 120) -> None:
    from scripts.scalarwaze_mining_scale import apply_max_scale, stop_parasites
    from scripts.scalarwaze_volition_stack import VolitionStack

    stack = VolitionStack(default_intent=os.environ.get("VOLITION_INTENT", "lottery"))
    print(f"[watchdog] volition stack + fano music started", flush=True)
    cycles = 0
    while True:
        cycles += 1
        report = stack.watchdog_cycle(
            cycle=cycles,
            stop_parasites_fn=stop_parasites,
            scale_fn=apply_max_scale,
        )
        print(
            f"[watchdog] hr={report['hashrateHps']:.0f} mode={report['volitionMode']} "
            f"chord={report.get('fanoChord', 0):.3f} hunt={report['huntRunning']}",
            flush=True,
        )
        import time

        time.sleep(interval)


def main(argv: Optional[list[str]] = None) -> int:
    import argparse

    parser = argparse.ArgumentParser(description="ScalarWaze mining watchdog (volition + Fano music)")
    parser.add_argument("--interval", type=int, default=120)
    parser.add_argument("--once", action="store_true")
    parser.add_argument("--intent", default=os.environ.get("VOLITION_INTENT", "lottery"))
    args = parser.parse_args(argv)

    os.environ.setdefault("VOLITION_INTENT", args.intent)
    os.environ.setdefault("MINING_LOTTERY", "1")

    if args.once:
        from scripts.scalarwaze_mining_scale import stop_parasites
        from scripts.scalarwaze_volition_stack import VolitionStack

        stack = VolitionStack(default_intent=args.intent)
        report = stack.watchdog_cycle(cycle=1, stop_parasites_fn=stop_parasites)
        print(json.dumps(report, indent=2))
        return 0

    watchdog_loop(interval=args.interval)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
