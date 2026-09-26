#!/usr/bin/env python3
"""
ScalarWaze Volition Stack — unified lottery hunt / watchdog / volition wiring.

Central controller for:
  - Volition routing (pool / lottery / merge / idle)
  - Fano music optimization (√7 chord → renice / intervals)
  - Tmux subprocess lifecycle (hunt, daemon, merge)

Used by scalarwaze_mining_watchdog.py and scalarwaze_lottery_hunt.py.

Usage:
  from scripts.scalarwaze_volition_stack import VolitionStack
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
TMUX_CONF = "/exec-daemon/tmux.portal.conf"
WATCHDOG_ARTIFACT = ROOT / "public/treasure/scalarwaze-mining-watchdog.json"
STACK_ARTIFACT = ROOT / "public/treasure/scalarwaze-volition-stack.json"

SESSIONS = {
    "lottery": "scalarwaze-lottery-hunt",
    "pool": "scalarwaze-mining-daemon",
    "merge": "scalarwaze-merge-miner",
    "watchdog": "scalarwaze-mining-watchdog",
}

COMMANDS = {
    "lottery": "python3 ./scripts/scalarwaze_lottery_hunt.py",
    "pool": "python3 ./scripts/scalarwaze_mining_daemon.py",
    "merge": "python3 ./scripts/scalarwaze_merge_miner.py --mode both --monero-only",
}


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def _tmux_conf_args() -> List[str]:
    return ["-f", TMUX_CONF] if Path(TMUX_CONF).exists() else []


def tmux_has_session(name: str) -> bool:
    if name == "(none)":
        return False
    return (
        subprocess.run(
            ["tmux", *_tmux_conf_args(), "has-session", "-t", name],
            capture_output=True,
        ).returncode
        == 0
    )


def tmux_stop(name: str) -> bool:
    if not tmux_has_session(name):
        return False
    subprocess.run(
        ["tmux", *_tmux_conf_args(), "send-keys", "-t", f"{name}:0.0", "C-c"],
        check=False,
    )
    return True


def tmux_start(name: str, cmd: str) -> bool:
    conf = _tmux_conf_args()
    if not tmux_has_session(name):
        subprocess.run(
            ["tmux", *conf, "new-session", "-d", "-s", name, "-c", str(ROOT)],
            check=False,
        )
    subprocess.run(
        ["tmux", *conf, "send-keys", "-t", f"{name}:0.0", f"cd {ROOT} && {cmd}", "C-m"],
        check=False,
    )
    return True


def process_running(pattern: str) -> bool:
    try:
        out = subprocess.check_output(["pgrep", "-f", pattern], text=True)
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


class VolitionStack:
    """Lottery hunt / watchdog stack with volition + Fano music."""

    def __init__(self, default_intent: str = "lottery") -> None:
        self.default_intent = default_intent
        self._music = None
        self._last_renice = 0.0

    def _music_engine(self):
        if self._music is None:
            from scripts.scalarwaze_fano_music import FanoMusicEngine

            self._music = FanoMusicEngine()
        return self._music

    def intent(self) -> str:
        return os.environ.get("VOLITION_INTENT", self.default_intent)

    def refresh_volition(self, hashrate: Optional[float] = None) -> Dict[str, Any]:
        from scripts.scalarwaze_volition_miner import build_status, load_profit_gate

        hr = hashrate if hashrate is not None else hashrate_hps()
        intent = self.intent()

        # Lottery stack: force lottery when MINING_LOTTERY=1 or watchdog default
        if os.environ.get("MINING_LOTTERY") == "1" and intent == "auto":
            intent = "lottery"

        gate = load_profit_gate()
        if intent == "auto" and gate.get("verdict") == "IDLE":
            if os.environ.get("MINING_FORCE") == "1" or os.environ.get("MINING_LOTTERY") == "1":
                intent = "lottery"

        from scripts.scalarwaze_poc import compute_poc

        demo = [{"hashrate": (hr or 1950.0) * (0.95 + 0.05 * (i % 3))} for i in range(7)]
        poc = compute_poc(demo)
        return build_status(intent, poc, hr)

    def fano_optimize(
        self,
        hashrate: float,
        poc: float,
        poc_goldilocks: bool,
        apply_renice: bool = True,
    ) -> Dict[str, Any]:
        from scripts.scalarwaze_fano_music import apply_renice as do_renice

        engine = self._music_engine()
        state = engine.sample(hashrate, poc=poc, poc_goldilocks=poc_goldilocks)
        engine.write_artifact(state)

        if apply_renice and time.time() - self._last_renice > 30:
            opt = state["optimization"]
            if do_renice(opt["renice"]):
                self._last_renice = time.time()
                state["reniceApplied"] = opt["renice"]

        return state

    def apply_mode(self, mode: str, force: bool = False) -> Dict[str, str]:
        from scripts.scalarwaze_volition_miner import load_profit_gate

        gate = load_profit_gate()
        if (
            mode != "idle"
            and mode != "lottery"
            and gate.get("verdict") == "IDLE"
            and not force
            and os.environ.get("MINING_FORCE") != "1"
            and os.environ.get("MINING_LOTTERY") != "1"
        ):
            mode = "idle"

        applied: Dict[str, str] = {}
        for key, session in SESSIONS.items():
            if key == "watchdog":
                continue
            if key != mode and tmux_has_session(session):
                tmux_stop(session)
                applied[session] = "stopped"

        if mode in COMMANDS:
            session = SESSIONS[mode]
            tmux_start(session, COMMANDS[mode])
            applied[session] = "started"
        return applied

    def watchdog_cycle(
        self,
        cycle: int,
        stop_parasites_fn,
        scale_fn=None,
    ) -> Dict[str, Any]:
        """One watchdog iteration with full volition + Fano music."""
        stopped = stop_parasites_fn()
        hr = hashrate_hps()
        volition = self.refresh_volition(hr)
        mode = volition["decision"]["mode"]

        # Lottery stack override: keep hunting unless explicitly idle/stop/pool
        if self.intent() in ("lottery",) or os.environ.get("MINING_LOTTERY") == "1":
            if mode == "idle" and os.environ.get("MINING_FORCE") != "1":
                mode = "lottery"
                volition["decision"]["mode"] = "lottery"

        poc = volition["telemetry"]["poc"]
        poc_gold = volition["telemetry"]["pocGoldilocks"]
        fano = self.fano_optimize(hr, poc, poc_gold, apply_renice=(mode == "lottery"))

        spooky_state = None
        try:
            from scripts.scalarwaze_spooky_nonce import SpookyNonceSearcher

            spooky = SpookyNonceSearcher()
            spooky_state = spooky.state(poc=poc)
            spooky.write_artifact(poc=poc)
            if mode == "lottery" and spooky_state["intanglementThetaRad"] > 1.0:
                status_interval = max(5, fano["optimization"]["statusIntervalSec"] - 2)
        except Exception:
            pass

        restarted = False
        if mode == "lottery" and not process_running("scalarwaze_lottery_hunt.py"):
            session = SESSIONS["lottery"]
            tmux_start(session, COMMANDS["lottery"])
            restarted = True
        elif mode == "pool" and not process_running("scalarwaze_mining_daemon.py"):
            tmux_start(SESSIONS["pool"], COMMANDS["pool"])
            restarted = True
        elif mode == "merge" and not process_running("scalarwaze_merge_miner.py"):
            tmux_start(SESSIONS["merge"], COMMANDS["merge"])
            restarted = True
        elif mode == "idle":
            for key in ("lottery", "pool", "merge"):
                if process_running(COMMANDS[key].split()[-1].replace("./scripts/", "")):
                    subprocess.run(["pkill", "-f", COMMANDS[key].split()[-1]], capture_output=True)

        if scale_fn and hr < 1500 and cycle % 3 == 1:
            scale_fn(restart=True)
            hr = hashrate_hps()

        status_interval = fano["optimization"]["statusIntervalSec"]

        report: Dict[str, Any] = {
            "kind": "scalarwaze-mining-watchdog",
            "updatedAt": _utc(),
            "cycles": cycle,
            "hashrateHps": round(hr, 1),
            "huntRunning": process_running("scalarwaze_lottery_hunt.py"),
            "xmrigRunning": process_running("lottery"),
            "parasitesStopped": stopped,
            "huntRestarted": restarted,
            "volitionMode": mode,
            "volitionIntent": self.intent(),
            "pov": volition["decision"]["tensor"]["pov"],
            "fanoChord": fano["chord"],
            "fanoMusicGate": fano["optimization"]["musicGateOpen"],
            "statusIntervalSec": status_interval,
            "fanoRenice": fano["optimization"]["renice"],
            "spookyThetaRad": spooky_state["intanglementThetaRad"] if spooky_state else None,
            "eprPairHash": spooky_state["eprPairHash"] if spooky_state else None,
        }
        WATCHDOG_ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
        WATCHDOG_ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

        stack_report = {
            "kind": "scalarwaze-volition-stack",
            "version": "1.0.0",
            "updatedAt": _utc(),
            "volition": volition,
            "fanoMusic": fano,
            "spookyNonce": spooky_state,
            "watchdog": report,
        }
        STACK_ARTIFACT.write_text(json.dumps(stack_report, indent=2) + "\n", encoding="utf-8")
        return report


def main() -> int:
    import argparse

    parser = argparse.ArgumentParser(description="ScalarWaze volition stack controller")
    parser.add_argument("--intent", default="lottery")
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    os.environ["VOLITION_INTENT"] = args.intent
    stack = VolitionStack(default_intent=args.intent)
    volition = stack.refresh_volition()
    fano = stack.fano_optimize(
        volition["telemetry"]["hashrateHps"] or 1950.0,
        volition["telemetry"]["poc"],
        volition["telemetry"]["pocGoldilocks"],
    )
    applied = stack.apply_mode(volition["decision"]["mode"]) if args.apply else {}

    out = {"volition": volition, "fanoMusic": fano, "applied": applied}
    STACK_ARTIFACT.write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")

    if args.json:
        print(json.dumps(out, indent=2))
    else:
        print(f"Mode: {volition['decision']['mode']} chord: {fano['chord']:.3f}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
