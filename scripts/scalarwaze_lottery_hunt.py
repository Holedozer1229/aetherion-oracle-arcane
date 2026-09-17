#!/usr/bin/env python3
"""
ScalarWaze lottery hunt — rapid-fire solo block mining until reward found.

Maxes CPU, kills competing miners, restarts XMRig instantly on failure,
and does not exit until a solo block is accepted (full ~0.61 XMR reward).

Usage:
  python3 scripts/scalarwaze_lottery_hunt.py
  python3 scripts/scalarwaze_lottery_hunt.py --json
"""

from __future__ import annotations

import argparse
import json
import os
import signal
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_lottery_mine import (
    LOTTERY_CONFIG,
    XMRIG_BIN,
    load_wallet,
    lottery_odds,
    live_hashrate_hps,
)
from scripts.scalarwaze_mining_optimize import (
    PocScheduler,
    allocate_huge_pages,
    kill_parasites,
    optimized_lottery_config,
)
from scripts.scalarwaze_fano_music import FanoMusicEngine, apply_renice
from scripts.scalarwaze_spooky_nonce import SpookyNonceSearcher
from scripts.scalarwaze_volition_stack import VolitionStack

HUNT_ARTIFACT = ROOT / "public/treasure/scalarwaze-lottery-hunt.json"
LOG_PATH = Path("/tmp/scalarwaze-lottery-hunt.log")
API_URL = "http://127.0.0.1:18080/1/summary"
NETWORK_DIFF_THRESHOLD = 1_000_000  # Monero solo ~1M+; reject pool-style low diff

_stop = False
_block_found = False


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def _log(msg: str) -> None:
    line = f"[{_utc()}] {msg}"
    print(line, flush=True)
    with LOG_PATH.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def api_summary() -> Optional[Dict[str, Any]]:
    try:
        with urllib.request.urlopen(API_URL, timeout=3) as resp:
            return json.loads(resp.read().decode())
    except (urllib.error.URLError, json.JSONDecodeError, TimeoutError):
        return None


def kill_competing_miners() -> None:
    kill_parasites()


def write_rapid_config(wallet: str, hashvault_only: bool = False) -> Path:
    from scripts.scalarwaze_mining_optimize import siege_prepare, optimized_lottery_config, allocate_huge_pages

    allocate_huge_pages()
    if hashvault_only:
        return siege_prepare(wallet, hashvault_only=True)
    cfg = optimized_lottery_config(wallet, solo_pool="auto")
    LOTTERY_CONFIG.write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8")
    return LOTTERY_CONFIG


def xmrig_lottery_running() -> bool:
    try:
        out = subprocess.check_output(["pgrep", "-af", "xmrig"], text=True)
        return "lottery" in out
    except subprocess.CalledProcessError:
        return False


def start_xmrig(config: Path) -> Optional[subprocess.Popen]:
    if not XMRIG_BIN.exists():
        _log(f"ERROR: XMRig missing at {XMRIG_BIN}")
        return None
    if xmrig_lottery_running():
        return None
    cmd = [
        str(XMRIG_BIN),
        "--config",
        str(config),
        "--http-port=18080",
        "--donate-level=0",
    ]
    _log(f"LAUNCH {' '.join(cmd)}")
    return subprocess.Popen(
        cmd,
        cwd=str(ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )


def block_found(summary: Dict[str, Any], baseline_shares: int) -> bool:
    """True only when a network-difficulty solo share is accepted (full block)."""
    conn = summary.get("connection") or {}
    results = summary.get("results") or {}
    shares = int(results.get("shares_good") or conn.get("accepted") or 0)
    diff = int(conn.get("diff") or results.get("diff_current") or 0)
    if shares <= baseline_shares:
        return False
    if diff < NETWORK_DIFF_THRESHOLD:
        return False
    # best[0] is top hash value, not a block flag — do not use alone
    return True


def write_artifact(payload: Dict[str, Any]) -> None:
    HUNT_ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    HUNT_ARTIFACT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")


def hunt_loop(status_interval: int = 10, hashvault_only: bool = False) -> Dict[str, Any]:
    global _stop, _block_found

    wallet = load_wallet()
    if not wallet:
        _log("ERROR: No Monero wallet configured")
        return {"error": "no_wallet"}

    config = write_rapid_config(wallet, hashvault_only=hashvault_only)
    kill_competing_miners()
    subprocess.run(["pkill", "-f", "scalarwaze_mining_daemon.py"], capture_output=True)

    odds = lottery_odds(live_hashrate_hps() or 700.0)
    _log("=== RAPID FIRE LOTTERY HUNT — WILL NOT STOP UNTIL BLOCK FOUND ===")
    _log(f"Jackpot: {odds.get('jackpotXmr', 0.61)} XMR (~${odds.get('jackpotUsd', 0)})")
    _log(f"Mean wait: ~{odds.get('expectedYearsPerBlock', '?')} years at current hashrate")

    proc: Optional[subprocess.Popen] = None
    started = _utc()
    restarts = 0
    baseline_shares = 0
    last_status = time.time()
    last_hashrate = 0.0
    zero_hr_since: Optional[float] = None
    total_hashes = 0
    poc_scheduler = PocScheduler()
    fano_engine = FanoMusicEngine()
    spooky_searcher = SpookyNonceSearcher()
    volition_stack = VolitionStack(default_intent="lottery")
    last_poc = 0.0
    last_fano_chord = 0.0
    last_spooky_theta = 0.0
    status_interval = status_interval  # may be tuned by Fano music

    artifact: Dict[str, Any] = {
        "kind": "scalarwaze-lottery-hunt",
        "running": True,
        "startedAt": started,
        "walletPrefix": f"{wallet[:8]}…",
        "mode": "rapid-fire-solo",
        "target": "full_block",
        "jackpotXmr": odds.get("jackpotXmr", 0.61),
        "restarts": 0,
        "blockFound": False,
        "poc": 0.0,
        "fanoChord": 0.0,
        "fanoMusicGate": False,
        "volitionMode": "lottery",
        "spookyThetaRad": 0.0,
        "eprPairHash": "",
    }
    write_artifact(artifact)

    while not _stop and not _block_found:
        if proc is None and not xmrig_lottery_running():
            proc = start_xmrig(config)
            if proc:
                restarts += 1
            else:
                time.sleep(1)
                continue

        if proc and proc.stdout:
            import select

            ready, _, _ = select.select([proc.stdout], [], [], 0)
            if ready:
                line = proc.stdout.readline().rstrip()
                if line:
                    _log(f"[xmrig] {line}")
                    if "accepted" in line.lower() and "diff" in line.lower():
                        import re

                        m = re.search(r"diff\s+(\d+)", line, re.I)
                        if m and int(m.group(1)) >= NETWORK_DIFF_THRESHOLD:
                            _block_found = True
                            _log("*** BLOCK FOUND — network-difficulty solo accept ***")

        if proc and proc.poll() is not None:
            _log(f"XMRig exited code={proc.returncode}, rapid restart…")
            proc = None
            time.sleep(1)
            continue

        summary = api_summary()
        if summary:
            if baseline_shares == 0:
                r = summary.get("results") or {}
                c = summary.get("connection") or {}
                baseline_shares = int(r.get("shares_good") or c.get("accepted") or 0)

            if block_found(summary, baseline_shares):
                _block_found = True
                _log("*** BLOCK FOUND — SOLO REWARD ***")
                artifact["blockFound"] = True
                artifact["blockFoundAt"] = _utc()
                artifact["summary"] = summary
                write_artifact(artifact)
                break

            total_hashes = int((summary.get("results") or {}).get("hashes_total") or 0)
            hr = live_hashrate_hps()
            if hr > 0:
                last_hashrate = hr
                zero_hr_since = None
            elif zero_hr_since is None:
                zero_hr_since = time.time()
            elif time.time() - zero_hr_since > 30:
                _log("Hashrate zero >30s — force restart XMRig")
                subprocess.run(["pkill", "-f", "scalarwaze-lottery-xmrig-config"], check=False)
                proc = None
                zero_hr_since = None
                time.sleep(2)

        now = time.time()
        if now - last_status >= status_interval:
            hr = last_hashrate or live_hashrate_hps()
            poc_state = poc_scheduler.sample()
            last_poc = poc_state.get("poc", 0.0)
            fano_state = fano_engine.sample(
                hr,
                poc=last_poc,
                poc_goldilocks=bool(poc_state.get("inGoldilocks")),
            )
            fano_engine.write_artifact(fano_state)
            last_fano_chord = fano_state["chord"]
            opt = fano_state["optimization"]
            status_interval = opt["statusIntervalSec"]
            if opt["musicGateOpen"]:
                apply_renice(opt["renice"])

            volition = volition_stack.refresh_volition(hr)
            spooky = spooky_searcher.state(blob_hex="", height=0, poc=last_poc)
            last_spooky_theta = spooky["intanglementThetaRad"]
            spooky_searcher.write_artifact(blob_hex="", height=0, poc=last_poc)
            pool = (summary or {}).get("connection", {}).get("pool", "?")
            _log(
                f"RAPID FIRE status: {hr:.0f} H/s pool={pool} "
                f"hashes={total_hashes} POC={last_poc:.3f} "
                f"Fano♪={last_fano_chord:.3f} gate={opt['musicGateOpen']} "
                f"θ_spooky={last_spooky_theta:.3f} domain={spooky['domainLabel']} "
                f"mode={volition['decision']['mode']} restarts={restarts} hunting…"
            )
            artifact.update(
                {
                    "updatedAt": _utc(),
                    "hashrateHps": hr,
                    "hashesTotal": total_hashes,
                    "restarts": restarts,
                    "pool": pool,
                    "poc": last_poc,
                    "pocBoosted": poc_state.get("boosted", False),
                    "fanoChord": last_fano_chord,
                    "fanoMusicGate": opt["musicGateOpen"],
                    "fanoRenice": opt["renice"],
                    "statusIntervalSec": status_interval,
                    "volitionMode": volition["decision"]["mode"],
                    "pov": volition["decision"]["tensor"]["pov"],
                    "spookyThetaRad": last_spooky_theta,
                    "eprPairHash": spooky["eprPairHash"],
                    "berryAccumRad": spooky["berryAccumRad"],
                    "wormholeTick": spooky["wormholeTick"],
                }
            )
            write_artifact(artifact)
            last_status = now

        time.sleep(0.5)

    artifact["running"] = False
    artifact["stoppedAt"] = _utc()
    write_artifact(artifact)
    return artifact


def main(argv: Optional[list[str]] = None) -> int:
    global _stop

    def handle_sig(_s: int, _f: Any) -> None:
        global _stop
        _log("Signal received — hunt continues unless block found (use kill -9 to force)")

    signal.signal(signal.SIGINT, handle_sig)
    signal.signal(signal.SIGTERM, handle_sig)

    parser = argparse.ArgumentParser(description="Rapid-fire lottery hunt until block found")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--status-interval", type=int, default=10)
    args = parser.parse_args(argv)

    result = hunt_loop(status_interval=args.status_interval)
    if args.json:
        print(json.dumps(result, indent=2))
    return 0 if result.get("blockFound") else 1


if __name__ == "__main__":
    raise SystemExit(main())
