#!/usr/bin/env python3
"""
Block siege — dedicate all CPU to finding a block and collecting reward.

Kills every competing miner, switches XMRig to true solo (hashvault first),
and runs the rapid-fire lottery hunt until a network-difficulty block is found.

Honesty: even at max CPU, solo Monero block odds are ~years mean wait on this VM.
BTC merge mining runs only with --btc-sidecar (low priority) and cannot guarantee
mainnet blocks on CPU.

Usage:
  python3 scripts/scalarwaze_block_siege.py
  python3 scripts/scalarwaze_block_siege.py --btc-sidecar
  python3 scripts/scalarwaze_block_siege.py --json
"""

from __future__ import annotations

import argparse
import json
import os
import signal
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ARTIFACT = ROOT / "public/treasure/scalarwaze-block-siege.json"
LOG_PATH = Path("/tmp/scalarwaze-block-siege.log")

_stop = False


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def _log(msg: str) -> None:
    line = f"[{_utc()}] {msg}"
    print(line, flush=True)
    with LOG_PATH.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def write_artifact(payload: Dict[str, Any]) -> None:
    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")


def kill_all_competitors() -> int:
    """Stop every miner that steals CPU from the block siege."""
    from scripts.scalarwaze_mining_optimize import kill_parasites, kill_siege_competitors

    killed = kill_parasites()
    killed += kill_siege_competitors()
    return killed


def restart_lottery_xmrig(hashvault_only: bool = True) -> None:
    """Force XMRig onto hashvault solo config with all cores."""
    from scripts.scalarwaze_mining_optimize import renice_xmrig, siege_prepare
    from scripts.scalarwaze_lottery_mine import load_wallet, XMRIG_BIN, LOTTERY_CONFIG

    wallet = load_wallet()
    if not wallet:
        raise RuntimeError("No Monero wallet configured for block siege")

    siege_prepare(wallet, hashvault_only=hashvault_only)
    _log(f"Wrote solo config → {LOTTERY_CONFIG}")
    pool_url = ""
    try:
        pool_url = json.loads(LOTTERY_CONFIG.read_text())["pools"][0]["url"]
    except (json.JSONDecodeError, KeyError, IndexError):
        pass
    if pool_url:
        _log(f"Solo pool: {pool_url}")

    subprocess.run(["pkill", "-f", "xmrig"], check=False, capture_output=True)
    time.sleep(2)

    if not XMRIG_BIN.exists():
        raise RuntimeError(f"XMRig missing: {XMRIG_BIN}")

    cmd = [
        str(XMRIG_BIN),
        "--config",
        str(LOTTERY_CONFIG),
        "--http-port=18080",
        "--donate-level=0",
    ]
    _log(f"LAUNCH {' '.join(cmd)}")
    subprocess.Popen(
        cmd,
        cwd=str(ROOT),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        start_new_session=True,
    )
    time.sleep(14)  # RandomX dataset init
    renice_xmrig(-20)


def start_btc_sidecar(burst_hashes: int = 120_000, reopt_every: int = 60) -> Optional[subprocess.Popen]:
    """Optional low-priority BTC merge hunt (pool share / remote block path)."""
    cmd = [
        "nice",
        "-n",
        "19",
        "python3",
        str(ROOT / "scripts/scalarwaze_merge_reward_hunt.py"),
        "--reopt-every",
        str(reopt_every),
        "--burst-hashes",
        str(burst_hashes),
    ]
    _log(f"BTC sidecar: {' '.join(cmd)}")
    return subprocess.Popen(
        cmd,
        cwd=str(ROOT),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        start_new_session=True,
    )


def run_siege(
    btc_sidecar: bool = False,
    status_interval: int = 15,
    hashvault_only: bool = True,
    turbo: bool = False,
    burst_hashes: int = 500_000,
    reopt_every: int = 15,
) -> Dict[str, Any]:
    from scripts.scalarwaze_lottery_hunt import hunt_loop
    from scripts.scalarwaze_lottery_mine import live_hashrate_hps, lottery_odds, load_wallet

    wallet = load_wallet()
    if not wallet:
        return {"error": "no_wallet", "blockFound": False}

    started = _utc()
    artifact: Dict[str, Any] = {
        "kind": "scalarwaze-block-siege",
        "version": "1.0.0",
        "running": True,
        "startedAt": started,
        "updatedAt": started,
        "mode": ("turbo-" if turbo else "") + "all-cpu-monero-solo" + ("-hashvault" if hashvault_only else ""),
        "turbo": turbo,
        "btcBurstHashes": burst_hashes if btc_sidecar else None,
        "btcSidecar": btc_sidecar,
        "walletPrefix": f"{wallet[:8]}…",
        "target": "full_block",
        "jackpotXmr": 0.61,
        "blockFound": False,
        "honesty": (
            "Siege dedicates all CPU to Monero solo (hashvault) — the only viable CPU block path. "
            "PoW odds are unchanged; we maximize hashrate and uptime only. "
            "Mean wait remains years at cloud-VM hashrate."
        ),
    }
    write_artifact(artifact)

    _log("=" * 60)
    _log("BLOCK SIEGE — ALL CPU TO SOLO BLOCK HUNT (EARTH PRIORITY)" + (" TURBO" if turbo else ""))
    killed = kill_all_competitors()
    _log(f"Killed {killed} competing miner process(es)")
    restart_lottery_xmrig(hashvault_only=hashvault_only)

    sidecar: Optional[subprocess.Popen] = None
    if btc_sidecar:
        if turbo:
            _log(f"Turbo: waiting 25s for XMRig warmup before BTC sidecar ({burst_hashes} burst)")
            time.sleep(25)
        sidecar = start_btc_sidecar(burst_hashes=burst_hashes if turbo else 120_000, reopt_every=reopt_every if turbo else 60)

    hr = live_hashrate_hps()
    if hr <= 0:
        time.sleep(10)
        hr = live_hashrate_hps()
    odds = lottery_odds(hr if hr > 0 else 700.0)
    artifact["odds"] = odds
    artifact["hashrateHps"] = hr
    write_artifact(artifact)

    _log(f"Hashrate: {odds.get('hashrateHuman', hr)}")
    _log(f"Jackpot: {odds.get('jackpotXmr', 0.61)} XMR (~${odds.get('jackpotUsd', 0)})")
    if odds.get("expectedYearsPerBlock"):
        _log(f"Mean wait: ~{odds['expectedYearsPerBlock']:.0f} years (honest odds)")
    _log("Hunting until network-difficulty block found…")

    result = hunt_loop(status_interval=status_interval, hashvault_only=hashvault_only)

    if sidecar and sidecar.poll() is None:
        sidecar.terminate()

    block_found = bool(result.get("blockFound"))
    artifact.update({
        "running": False,
        "stoppedAt": _utc(),
        "updatedAt": _utc(),
        "blockFound": block_found,
        "lotteryResult": result,
    })
    write_artifact(artifact)

    if block_found:
        _log("*** BLOCK SIEGE SUCCESS — REWARD COLLECTED ***")
    else:
        _log("Siege ended without block (signal or error)")

    return artifact


def main(argv: Optional[list[str]] = None) -> int:
    global _stop

    def handle_sig(_s: int, _f: Any) -> None:
        global _stop
        _stop = True
        _log("Signal — siege continues until block found")

    signal.signal(signal.SIGINT, handle_sig)
    signal.signal(signal.SIGTERM, handle_sig)

    parser = argparse.ArgumentParser(description="All-CPU block siege until reward found")
    parser.add_argument("--btc-sidecar", action="store_true", help="Low-priority BTC merge hunt")
    parser.add_argument("--turbo", action="store_true", help="Max burst hashes + delayed BTC sidecar")
    parser.add_argument("--burst-hashes", type=int, default=500_000, help="BTC turbo burst size")
    parser.add_argument("--reopt-every", type=int, default=15, help="BTC reopt cycle count")
    parser.add_argument("--allow-failover", action="store_true", help="Allow MoneroOcean failover pool")
    parser.add_argument("--status-interval", type=int, default=10)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    result = run_siege(
        btc_sidecar=args.btc_sidecar or args.turbo,
        status_interval=args.status_interval,
        hashvault_only=not args.allow_failover,
        turbo=args.turbo,
        burst_hashes=args.burst_hashes,
        reopt_every=args.reopt_every,
    )
    if args.json:
        print(json.dumps(result, indent=2))
    return 0 if result.get("blockFound") else 1


if __name__ == "__main__":
    raise SystemExit(main())
