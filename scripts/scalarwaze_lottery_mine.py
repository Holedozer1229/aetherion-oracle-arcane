#!/usr/bin/env python3
"""
ScalarWaze lottery mining — solo full-block Monero mining.

Pool mining pays tiny shares; lottery (solo) mode targets entire blocks (~0.61 XMR).
You either win the full block reward or earn nothing — expected value is similar to
pool mining at the same hashrate, but variance is enormous.

Modes:
  solo-pool  — solo.hashvault.pro / MoneroOcean solo (no local node)
  daemon     — XMRig --daemon to local monerod RPC (requires synced node)

Usage:
  python3 scripts/scalarwaze_lottery_mine.py --odds
  python3 scripts/scalarwaze_lottery_mine.py --start
  python3 scripts/scalarwaze_lottery_mine.py --json
"""

from __future__ import annotations

import argparse
import json
import math
import os
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

ROOT = Path(__file__).resolve().parents[1]
XMRIG_BIN = ROOT / "vendor/xmrig-6.26.0/xmrig"
LOTTERY_CONFIG = ROOT / "public/treasure/scalarwaze-lottery-xmrig-config.json"
POOL_CONFIG = ROOT / "public/treasure/merkaba-xmrig-config.json"
ARTIFACT = ROOT / "public/treasure/scalarwaze-lottery.json"
ENV_FILE = ROOT / ".env.mining"

NETWORK_HPS = float(os.environ.get("XMR_NETWORK_HPS", "5.85e9"))
BLOCK_REWARD_XMR = float(os.environ.get("XMR_BLOCK_REWARD", "0.61"))
BLOCKS_PER_DAY = 720
BLOCK_TIME_SEC = 120
XMR_USD = float(os.environ.get("XMR_USD_PRICE", "366"))


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def load_wallet() -> str:
    if ENV_FILE.exists():
        for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            if line.startswith("MONERO_WALLET="):
                w = line.split("=", 1)[1].strip()
                if w and not w.startswith("4Your"):
                    return w
    if POOL_CONFIG.exists():
        cfg = json.loads(POOL_CONFIG.read_text(encoding="utf-8"))
        for pool in cfg.get("pools", []):
            user = pool.get("user", "")
            if user and user.startswith("4"):
                return user
    return ""


def live_hashrate_hps() -> float:
    try:
        import urllib.request

        with urllib.request.urlopen("http://127.0.0.1:18080/1/summary", timeout=3) as resp:
            d = json.loads(resp.read().decode())
        hr = d.get("hashrate", {})
        if isinstance(hr, dict):
            totals = hr.get("total") or [0]
            return float(totals[0] or 0)
        return float((hr or [0])[0] or 0)
    except Exception:
        return 700.0


def lottery_odds(hashrate_hps: float, network_hps: float = NETWORK_HPS) -> Dict[str, Any]:
    """Compute solo block lottery statistics."""
    if hashrate_hps <= 0 or network_hps <= 0:
        return {"error": "invalid hashrate"}

    share = hashrate_hps / network_hps
    expected_blocks_per_day = share * BLOCKS_PER_DAY
    p_block_per_day = 1.0 - math.exp(-expected_blocks_per_day) if expected_blocks_per_day < 100 else 1.0

    if expected_blocks_per_day > 0:
        expected_days_per_block = 1.0 / expected_blocks_per_day
        expected_years = expected_days_per_block / 365.25
    else:
        expected_days_per_block = float("inf")
        expected_years = float("inf")

    jackpot_xmr = BLOCK_REWARD_XMR
    jackpot_usd = jackpot_xmr * XMR_USD
    ev_per_day_xmr = expected_blocks_per_day * jackpot_xmr
    ev_per_day_usd = ev_per_day_xmr * XMR_USD

    return {
        "hashrateHps": round(hashrate_hps, 1),
        "hashrateHuman": f"{hashrate_hps/1000:.2f} kH/s" if hashrate_hps >= 1000 else f"{hashrate_hps:.0f} H/s",
        "networkHashrateHps": network_hps,
        "networkShare": share,
        "networkSharePct": round(share * 100, 8),
        "expectedBlocksPerDay": expected_blocks_per_day,
        "probabilityBlockPerDay": p_block_per_day,
        "probabilityBlockPerDayPct": round(p_block_per_day * 100, 6),
        "expectedDaysPerBlock": expected_days_per_block if math.isfinite(expected_days_per_block) else None,
        "expectedYearsPerBlock": expected_years if math.isfinite(expected_years) else None,
        "jackpotXmr": jackpot_xmr,
        "jackpotUsd": round(jackpot_usd, 2),
        "expectedValuePerDayXmr": ev_per_day_xmr,
        "expectedValuePerDayUsd": round(ev_per_day_usd, 4),
        "honesty": (
            "Lottery mining has the same expected value as pool mining at equal hashrate, "
            "but you may wait decades for a block — or get lucky tomorrow. "
            f"At {hashrate_hps:.0f} H/s vs {network_hps/1e9:.2f} GH/s network, "
            f"mean time to block ≈ {expected_years:.0f} years."
            if math.isfinite(expected_years)
            else "Hashrate too low for meaningful odds."
        ),
    }


def build_lottery_config(wallet: str, mode: str = "solo-pool") -> Dict[str, Any]:
    base = {
        "api": {"id": None, "worker-id": None},
        "http": {
            "enabled": True,
            "host": "127.0.0.1",
            "port": 18080,
            "access-token": None,
            "restricted": True,
        },
        "autosave": False,
        "background": False,
        "colors": False,
        "cpu": json.loads(POOL_CONFIG.read_text(encoding="utf-8")).get("cpu", {"enabled": True}),
        "opencl": {"enabled": False},
        "cuda": {"enabled": False},
        "print-time": 10,
        "donate-level": 0,
        "user-agent": "ScalarWaze-Lottery/1.0",
    }

    if mode == "daemon":
        rpc = os.environ.get("MONERO_RPC", "127.0.0.1:18081")
        host, _, port = rpc.partition(":")
        port = port or "18081"
        base["pools"] = [
            {
                "algo": "rx/0",
                "coin": "monero",
                "url": f"{host}:{port}",
                "user": wallet,
                "pass": "x",
                "daemon": True,
                "self-select": f"{host}:{port}",
                "submit-to-origin": True,
                "keepalive": True,
            }
        ]
    else:
        base["pools"] = [
            {
                "algo": "rx/0",
                "coin": "XMR",
                "url": "solo.hashvault.pro:443",
                "user": wallet,
                "pass": "x",
                "tls": True,
                "keepalive": True,
                "nicehash": False,
            },
            {
                "algo": "rx/0",
                "coin": "XMR",
                "url": "gulf.moneroocean.stream:10128",
                "user": wallet,
                "pass": "c=SOLO",
                "tls": False,
                "keepalive": True,
            },
        ]
    return base


def write_config(cfg: Dict[str, Any]) -> Path:
    LOTTERY_CONFIG.parent.mkdir(parents=True, exist_ok=True)
    LOTTERY_CONFIG.write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8")
    return LOTTERY_CONFIG


def stop_pool_xmrig() -> None:
    subprocess.run(
        ["pkill", "-f", "merkaba-xmrig-config"],
        check=False,
        capture_output=True,
    )
    time.sleep(2)


def start_lottery_xmrig(config: Path) -> Optional[int]:
    if not XMRIG_BIN.exists():
        print(f"XMRig not found: {XMRIG_BIN}", file=sys.stderr)
        return None
    stop_pool_xmrig()
    cmd = [
        str(XMRIG_BIN),
        "--config",
        str(config),
        "--http-port=18080",
        "--donate-level=0",
    ]
    print("Starting lottery XMRig:", " ".join(cmd))
    proc = subprocess.Popen(
        cmd,
        cwd=str(ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    return proc.pid


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze lottery (solo) block mining")
    parser.add_argument("--odds", action="store_true", help="Print lottery odds only")
    parser.add_argument("--start", action="store_true", help="Switch to lottery mining")
    parser.add_argument("--mode", choices=("solo-pool", "daemon"), default="solo-pool")
    parser.add_argument("--hashrate", type=float, default=0.0, help="Override hashrate H/s")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--wallet", default="")
    args = parser.parse_args(argv)

    wallet = args.wallet or load_wallet()
    hr = args.hashrate or live_hashrate_hps()
    odds = lottery_odds(hr)

    report: Dict[str, Any] = {
        "kind": "scalarwaze-lottery",
        "updatedAt": _utc(),
        "mode": args.mode,
        "walletPrefix": f"{wallet[:8]}…" if wallet else None,
        "configPath": str(LOTTERY_CONFIG),
        "odds": odds,
        "pools": [
            "solo.hashvault.pro:443 (full block, ~0.5% fee)",
            "gulf.moneroocean.stream:10128 (solo failover)",
        ],
    }

    if wallet:
        cfg = build_lottery_config(wallet, mode=args.mode)
        write_config(cfg)
        report["configWritten"] = True
    else:
        report["configWritten"] = False
        print("Warning: no wallet found", file=sys.stderr)

    if args.start and wallet:
        pid = start_lottery_xmrig(LOTTERY_CONFIG)
        report["xmrigPid"] = pid
        report["running"] = pid is not None
        print(f"Lottery mining started (pid={pid})")
        print(f"Jackpot: {odds['jackpotXmr']} XMR (~${odds['jackpotUsd']})")
        print(f"Odds per day: {odds['probabilityBlockPerDayPct']:.6f}%")
        if odds.get("expectedYearsPerBlock"):
            print(f"Mean time to block: ~{odds['expectedYearsPerBlock']:.0f} years")

    ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    if args.json:
        print(json.dumps(report, indent=2))
    elif args.odds or not args.start:
        print("=== ScalarWaze Lottery Mining (full blocks) ===")
        print(f"Hashrate:     {odds['hashrateHuman']}")
        print(f"Jackpot:      {odds['jackpotXmr']} XMR  (~${odds['jackpotUsd']})")
        print(f"P(block/day): {odds['probabilityBlockPerDayPct']:.6f}%")
        if odds.get("expectedYearsPerBlock"):
            print(f"Mean wait:    ~{odds['expectedYearsPerBlock']:.0f} years per block")
        print(f"EV/day:       {odds['expectedValuePerDayXmr']:.8f} XMR (${odds['expectedValuePerDayUsd']:.4f})")
        print()
        print(odds["honesty"])

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
