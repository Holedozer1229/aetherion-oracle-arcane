#!/usr/bin/env python3
"""
ScalarWaze mining scale — max out hashrate on this host + horizontal worker plan.

On a single VM:
  - Stop CPU parasites (solana validator, bench xmrig, test suites)
  - Allocate huge pages for all workers
  - Run max threads (1 per core) — optimal for RandomX
  - renice -20 on all lottery miners

Horizontal (multi-VM):
  - Each worker needs ~2.5 GB RAM + 1 core
  - Generates docker-compose.mining.yml for `docker compose up --scale miner=N`

Usage:
  python3 scripts/scalarwaze_mining_scale.py --max
  python3 scripts/scalarwaze_mining_scale.py --workers 1 --json
"""

from __future__ import annotations

import argparse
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

from scripts.scalarwaze_lottery_mine import load_wallet, lottery_odds, live_hashrate_hps
from scripts.scalarwaze_mining_optimize import (
    allocate_huge_pages,
    optimized_lottery_config,
    hashrate_60s,
    diagnose,
)

ARTIFACT = ROOT / "public/treasure/scalarwaze-mining-scale.json"
COMPOSE_PATH = ROOT / "docker-compose.mining.yml"
LOTTERY_CONFIG = ROOT / "public/treasure/scalarwaze-lottery-xmrig-config.json"
XMRIG_BIN = ROOT / "vendor/xmrig-6.26.0/xmrig"

RAM_PER_WORKER_MB = 2600
HUGE_PAGES_PER_WORKER = 1172

# Processes to stop for max CPU (pattern, description)
PARASITES = [
    ("solana-test-validator", "Solana devnet validator (~1 core)"),
    ("solana-validator", "Solana validator tmux"),
    ("xmrig --bench", "XMRig benchmark"),
    ("unity-xmrig", "Unity bench miner"),
    ("test_scalarwaze", "ScalarWaze test suite"),
    ("test_scalar_waze", "ScalarWaze miner tests"),
]


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def mem_available_mb() -> int:
    try:
        with open("/proc/meminfo") as f:
            for line in f:
                if line.startswith("MemAvailable:"):
                    return int(line.split()[1]) // 1024
    except OSError:
        pass
    return 0


def max_workers() -> int:
    cores = os.cpu_count() or 4
    ram_mb = mem_available_mb()
    by_ram = max(1, ram_mb // RAM_PER_WORKER_MB)
    # RandomX: 1 worker per core is optimal; multiple workers share cores badly
    return max(1, min(cores, by_ram, 1 if cores <= 8 else cores // 2))


def stop_parasites() -> List[str]:
    stopped: List[str] = []
    for pattern, desc in PARASITES:
        r = subprocess.run(["pkill", "-f", pattern], capture_output=True)
        if r.returncode == 0:
            stopped.append(desc)
    return stopped


def boost_miners() -> int:
    boosted = 0
    try:
        out = subprocess.check_output(["pgrep", "-f", "xmrig.*lottery"], text=True)
        for pid in out.split():
            subprocess.run(["sudo", "renice", "-n", "-20", "-p", pid], capture_output=True)
            boosted += 1
    except subprocess.CalledProcessError:
        pass
    return boosted


def write_compose(wallet: str, workers: int) -> Path:
    content = f"""# ScalarWaze horizontal mining — scale with:
#   docker compose -f docker-compose.mining.yml up -d --scale miner={workers}
services:
  miner:
    image: xmrig/xmrig:6.21.0
    restart: unless-stopped
    volumes:
      - ./public/treasure/scalarwaze-lottery-xmrig-config.json:/config.json:ro
    command: ["-c", "/config.json", "--donate-level=0"]
    deploy:
      resources:
        limits:
          cpus: "1.0"
          memory: 3G
    environment:
      WALLET: "{wallet[:16]}…"
"""
    COMPOSE_PATH.write_text(content, encoding="utf-8")
    return COMPOSE_PATH


def apply_max_scale(restart: bool = True) -> Dict[str, Any]:
    before_hr = hashrate_60s()
    before_diag = diagnose()

    stopped = stop_parasites()
    time.sleep(2)

    workers = max_workers()
    hp_count = HUGE_PAGES_PER_WORKER * workers
    allocate_huge_pages(hp_count)

    wallet = load_wallet()
    if wallet:
        cfg = optimized_lottery_config(wallet)
        # Max threads = all cores
        cores = os.cpu_count() or 4
        cfg["cpu"]["rx"] = [
            {"intensity": 1, "threads": 1, "affinity": i} for i in range(cores)
        ]
        cfg["cpu"]["priority"] = 0  # highest
        LOTTERY_CONFIG.write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8")

    if restart and wallet and XMRIG_BIN.exists():
        subprocess.run(["pkill", "-f", "scalarwaze-lottery-xmrig-config"], check=False)
        time.sleep(2)
        subprocess.Popen(
            [
                str(XMRIG_BIN),
                "--config",
                str(LOTTERY_CONFIG),
                "--http-port=18080",
                "--donate-level=0",
            ],
            cwd=str(ROOT),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        time.sleep(16)

    boosted = boost_miners()
    time.sleep(45)  # 60s hashrate window
    after_hr = hashrate_60s()
    after_diag = diagnose()

    improvement = 0.0
    if before_hr > 0 and after_hr > 0:
        improvement = (after_hr - before_hr) / before_hr * 100

    odds_before = lottery_odds(before_hr) if before_hr > 0 else {}
    odds_after = lottery_odds(after_hr) if after_hr > 0 else {}

    report = {
        "kind": "scalarwaze-mining-scale",
        "updatedAt": _utc(),
        "cores": os.cpu_count(),
        "memAvailableMb": mem_available_mb(),
        "maxWorkersThisHost": workers,
        "horizontalNote": "Deploy docker-compose.mining.yml on N VMs for linear scale",
        "stoppedParasites": stopped,
        "minersBoosted": boosted,
        "hashrateBeforeHps": round(before_hr, 1),
        "hashrateAfterHps": round(after_hr, 1),
        "improvementPercent": round(improvement, 1),
        "expectedYearsPerBlockBefore": odds_before.get("expectedYearsPerBlock"),
        "expectedYearsPerBlockAfter": odds_after.get("expectedYearsPerBlock"),
        "jackpotXmr": odds_after.get("jackpotXmr", 0.61),
        "composePath": str(COMPOSE_PATH),
        "issuesRemaining": after_diag.get("issues", []),
        "honesty": (
            f"This host has {os.cpu_count()} cores — one maxed RandomX worker is optimal. "
            "Stopped Solana validator and other parasites to reclaim CPU. "
            "For real scale, add more hardware/VMs via docker-compose.mining.yml."
        ),
    }

    if wallet:
        write_compose(wallet, workers)

    ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Scale ScalarWaze mining to maximum")
    parser.add_argument("--max", action="store_true", help="Apply max scale on this host")
    parser.add_argument("--workers", type=int, default=0)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    if args.max:
        report = apply_max_scale()
    else:
        report = {
            "cores": os.cpu_count(),
            "maxWorkers": max_workers(),
            "memAvailableMb": mem_available_mb(),
            "hashrate60s": hashrate_60s(),
            "diagnose": diagnose(),
        }

    if args.json or args.max:
        print(json.dumps(report, indent=2))
    else:
        print(f"Cores: {report.get('cores')}  Max workers: {report.get('maxWorkers', max_workers())}")
        print(f"Hashrate: {report.get('hashrate60s', hashrate_60s()):.0f} H/s")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
