#!/usr/bin/env python3
"""
ScalarWaze mining optimizer — diagnose bottlenecks and apply the tricks.

Tricks applied (honest, measurable):
  1. Huge pages      — RandomX dataset in 2MB pages (~10–30% hashrate gain)
  2. CPU affinity    — pin each RX thread to its own core (reduce migration)
  3. Kill parasites  — stop bench/test xmrig stealing cycles
  4. POC Goldilocks  — boost xmrig nice when telemetry commutator is in band

Usage:
  python3 scripts/scalarwaze_mining_optimize.py --apply
  python3 scripts/scalarwaze_mining_optimize.py --apply --restart
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
from collections import deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Deque, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_lottery_mine import LOTTERY_CONFIG, XMRIG_BIN, build_lottery_config, load_wallet
from scripts.scalarwaze_poc import compute_poc, in_poc_goldilocks

ARTIFACT = ROOT / "public/treasure/scalarwaze-mining-optimize.json"
API_SUMMARY = "http://127.0.0.1:18080/1/summary"
API_BACKENDS = "http://127.0.0.1:18080/2/backends"
HUGE_PAGES_NEEDED = 1172


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def _api(url: str) -> Optional[Dict[str, Any]]:
    try:
        with urllib.request.urlopen(url, timeout=3) as resp:
            return json.loads(resp.read().decode())
    except Exception:
        return None


def hashrate_60s() -> float:
    d = _api(API_SUMMARY)
    if not d:
        return 0.0
    hr = d.get("hashrate", {})
    if isinstance(hr, dict):
        totals = hr.get("total") or [0, 0, 0]
        return float(totals[1] or totals[0] or 0)
    return 0.0


def diagnose() -> Dict[str, Any]:
    cores = os.cpu_count() or 4
    meminfo = Path("/proc/meminfo").read_text(encoding="utf-8")
    hp_total = int(re.search(r"^HugePages_Total:\s+(\d+)", meminfo, re.M).group(1)) if re.search(r"^HugePages_Total:", meminfo) else 0
    hp_free = int(re.search(r"^HugePages_Free:\s+(\d+)", meminfo, re.M).group(1)) if re.search(r"^HugePages_Free:", meminfo) else 0

    backends = _api(API_BACKENDS) or []
    hp_used = 0
    hp_needed = 0
    msr = False
    affinities: List[int] = []
    for b in backends:
        if b.get("type") == "cpu":
            hp = b.get("hugepages") or [0, 0]
            hp_used, hp_needed = int(hp[0]), int(hp[1])
            msr = bool(b.get("msr"))
            for t in b.get("threads") or []:
                affinities.append(int(t.get("affinity", -1)))

    parasites: List[str] = []
    try:
        out = subprocess.check_output(["pgrep", "-af", "xmrig"], text=True)
        for line in out.splitlines():
            if "lottery" not in line and ("bench" in line or "unity" in line or "merkaba" in line):
                parasites.append(line.strip())
    except subprocess.CalledProcessError:
        pass

    hr = hashrate_60s()
    issues: List[str] = []
    if hp_used < hp_needed * 0.5:
        issues.append(f"huge_pages_underallocated ({hp_used}/{hp_needed})")
    if not msr:
        issues.append("msr_mod_unavailable (kernel module)")
    if any(a < 0 for a in affinities):
        issues.append("threads_not_pinned (affinity=-1)")
    if parasites:
        issues.append(f"parasite_miners ({len(parasites)})")

    return {
        "cores": cores,
        "hashrate60sHps": hr,
        "hugePagesTotal": hp_total,
        "hugePagesFree": hp_free,
        "xmrigHugePagesUsed": hp_used,
        "xmrigHugePagesNeeded": hp_needed,
        "msrEnabled": msr,
        "affinities": affinities,
        "parasites": parasites,
        "issues": issues,
    }


def allocate_huge_pages(count: int = HUGE_PAGES_NEEDED) -> bool:
    try:
        subprocess.run(
            ["sudo", "sysctl", "-w", f"vm.nr_hugepages={count}"],
            check=True,
            capture_output=True,
            text=True,
        )
        return True
    except subprocess.CalledProcessError as exc:
        print(f"huge pages failed: {exc.stderr}", file=sys.stderr)
        return False


def kill_parasites() -> int:
    killed = 0
    try:
        out = subprocess.check_output(["pgrep", "-af", "xmrig"], text=True)
    except subprocess.CalledProcessError:
        return 0
    for line in out.splitlines():
        if "lottery" in line:
            continue
        if any(x in line for x in ("bench", "unity", "merkaba")):
            pid = int(line.split(None, 1)[0])
            try:
                os.kill(pid, 15)
                killed += 1
            except OSError:
                pass
    return killed


def kill_siege_competitors() -> int:
    """Stop miners that compete with all-CPU block siege (merge hunt, watchdog, etc.)."""
    patterns = (
        "scalarwaze_merge_reward_hunt",
        "scalarwaze_merge_mine_daemon",
        "scalarwaze_mining_watchdog",
        "scalarwaze_mining_daemon",
        "scalarwaze_merge_direct_block",
        "scalarwaze_merge_push_limit",
    )
    killed = 0
    for pat in patterns:
        proc = subprocess.run(["pkill", "-f", pat], capture_output=True)
        if proc.returncode == 0:
            killed += 1
    return killed


def _dns_resolves(host: str) -> bool:
    import socket

    try:
        socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
        return True
    except socket.gaierror:
        return False


def solo_pool_urls(wallet: str, prefer: str = "auto") -> list[Dict[str, Any]]:
    """Pick best reachable solo pool for this environment."""
    hashvault = {
        "algo": "rx/0",
        "coin": "XMR",
        "url": "solo.hashvault.pro:443",
        "user": wallet,
        "pass": "x",
        "tls": True,
        "keepalive": True,
        "nicehash": False,
    }
    moneroocean = {
        "algo": "rx/0",
        "coin": "XMR",
        "url": "gulf.moneroocean.stream:10128",
        "user": wallet,
        "pass": "c=SOLO",
        "tls": False,
        "keepalive": True,
    }
    if prefer == "hashvault":
        return [hashvault]
    if prefer == "moneroocean":
        return [moneroocean]
    # auto: hashvault when DNS works, else MoneroOcean solo (network diff ~1M)
    if _dns_resolves("solo.hashvault.pro"):
        return [hashvault]
    return [moneroocean]


def optimized_lottery_config(wallet: str, hashvault_only: bool = False, solo_pool: str = "auto") -> Dict[str, Any]:
    cfg = build_lottery_config(wallet, mode="solo-pool")
    cores = os.cpu_count() or 4
    if hashvault_only:
        if _dns_resolves("solo.hashvault.pro"):
            cfg["pools"] = solo_pool_urls(wallet, prefer="hashvault")
        else:
            cfg["pools"] = solo_pool_urls(wallet, prefer="moneroocean")
    elif solo_pool != "auto":
        cfg["pools"] = solo_pool_urls(wallet, prefer=solo_pool)
    else:
        cfg["pools"] = solo_pool_urls(wallet, prefer="auto")

    rx_threads = []
    for i in range(cores):
        rx_threads.append({"intensity": 1, "threads": 1, "affinity": i})

    cfg["cpu"] = {
        "enabled": True,
        "huge-pages": True,
        "huge-pages-jit": False,
        "hw-aes": None,
        "priority": -1,
        "yield": False,
        "asm": True,
        "msr": True,
        "rx": rx_threads,
    }
    cfg["randomx"] = {
        "init": -1,
        "mode": "auto",
        "1gb-pages": False,
        "rdmsr": True,
        "wrmsr": True,
    }
    cfg["print-time"] = 5
    cfg["user-agent"] = "ScalarWaze-Optimized/1.0"
    return cfg


def renice_xmrig(nice_level: int = -20) -> bool:
    """Boost XMRig OS scheduling priority for max solo hashrate."""
    try:
        out = subprocess.check_output(["pgrep", "-n", "xmrig"], text=True).strip()
        pid = int(out)
        subprocess.run(["sudo", "renice", "-n", str(nice_level), "-p", str(pid)], check=False, capture_output=True)
        return True
    except (subprocess.CalledProcessError, ValueError):
        return False


def siege_prepare(wallet: str, hashvault_only: bool = True) -> Path:
    """Max-prep for earth-priority solo block hunt: huge pages + best reachable solo pool."""
    allocate_huge_pages()
    if hashvault_only and _dns_resolves("solo.hashvault.pro"):
        prefer = "hashvault"
    elif hashvault_only:
        prefer = "moneroocean"  # hashvault DNS blocked in this environment
    else:
        prefer = "auto"
    cfg = optimized_lottery_config(wallet, solo_pool=prefer)
    LOTTERY_CONFIG.write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8")
    return LOTTERY_CONFIG


def restart_lottery_xmrig() -> Optional[int]:
    subprocess.run(["pkill", "-f", "scalarwaze-lottery-xmrig-config"], check=False)
    time.sleep(2)
    if not XMRIG_BIN.exists():
        return None
    proc = subprocess.Popen(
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
    return proc.pid


class PocScheduler:
    """ScalarWaze trick: gate OS priority on POC Goldilocks band."""

    def __init__(self) -> None:
        self.telemetry: Deque[Dict[str, float]] = deque(maxlen=20)
        self.last_boost = 0.0

    def sample(self) -> Dict[str, Any]:
        backends = _api(API_BACKENDS) or []
        total_hr = 0.0
        for b in backends:
            if b.get("type") != "cpu":
                continue
            hr = b.get("hashrate") or [0]
            total_hr += float(hr[0] or 0)
            for t in b.get("threads") or []:
                thr_hr = (t.get("hashrate") or [0])[0] or 0
                self.telemetry.append({"hashrate": float(thr_hr)})

        poc = compute_poc(list(self.telemetry)) if len(self.telemetry) >= 7 else 0.0
        in_band = in_poc_goldilocks(poc)
        boosted = False
        if in_band and time.time() - self.last_boost > 30:
            try:
                out = subprocess.check_output(["pgrep", "-n", "xmrig"], text=True).strip()
                pid = int(out)
                subprocess.run(["sudo", "renice", "-n", "-10", "-p", str(pid)], check=False, capture_output=True)
                self.last_boost = time.time()
                boosted = True
            except (subprocess.CalledProcessError, ValueError):
                pass

        return {"poc": round(poc, 4), "inGoldilocks": in_band, "boosted": boosted, "hashrateHps": total_hr}


def apply_optimizations(restart: bool = True) -> Dict[str, Any]:
    before = diagnose()
    wallet = load_wallet()

    killed = kill_parasites()
    hp_ok = allocate_huge_pages()

    if wallet:
        cfg = optimized_lottery_config(wallet)
        LOTTERY_CONFIG.write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8")

    pid = None
    if restart:
        pid = restart_lottery_xmrig()
        time.sleep(14)  # RandomX dataset init

    after = diagnose()
    scheduler = PocScheduler()
    poc_state = scheduler.sample()

    fano_state = None
    try:
        from scripts.scalarwaze_fano_music import FanoMusicEngine

        fano = FanoMusicEngine()
        hr = after.get("hashrate60sHps", 0) or before.get("hashrate60sHps", 0)
        fano_state = fano.sample(
            hr,
            poc=poc_state.get("poc", 0.0),
            poc_goldilocks=poc_state.get("inGoldilocks", False),
        )
        fano.write_artifact(fano_state)
    except Exception:
        pass

    improvement = 0.0
    if before["hashrate60sHps"] > 0 and after["hashrate60sHps"] > 0:
        improvement = (after["hashrate60sHps"] - before["hashrate60sHps"]) / before["hashrate60sHps"] * 100

    report = {
        "kind": "scalarwaze-mining-optimize",
        "updatedAt": _utc(),
        "tricks": [
            "huge_pages (vm.nr_hugepages=1172)",
            "cpu_affinity (1 thread per core)",
            "yield=false, priority=null",
            "kill_parasite_miners",
            "poc_goldilocks_renice (ScalarWaze commutator gate)",
            "fano_music_sqrt7_chord (oriented Fano line tones)",
        ],
        "before": before,
        "after": after,
        "improvementPercent": round(improvement, 2),
        "hugePagesAllocated": hp_ok,
        "parasitesKilled": killed,
        "xmrigPid": pid,
        "pocScheduler": poc_state,
        "fanoMusic": fano_state,
        "honesty": (
            "Optimizations maximize hashrate (more lottery tickets/sec). "
            "They do not change solo block probability per hash. "
            "POC gating boosts CPU priority when telemetry commutator is in Goldilocks — "
            "structural scheduling trick, not a PoW break."
        ),
    }
    ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze mining optimizer")
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--restart", action="store_true", default=True)
    parser.add_argument("--no-restart", action="store_true")
    parser.add_argument("--diagnose", action="store_true")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    if args.apply:
        report = apply_optimizations(restart=not args.no_restart)
    else:
        report = {"diagnose": diagnose(), "updatedAt": _utc()}

    if args.json or args.apply:
        print(json.dumps(report, indent=2))
    elif args.diagnose:
        d = report.get("diagnose", report)
        print("Issues:", d.get("issues", []))
        print(f"Hashrate (60s): {d.get('hashrate60sHps', 0):.0f} H/s")
        print(f"Huge pages: {d.get('xmrigHugePagesUsed', 0)}/{d.get('xmrigHugePagesNeeded', 0)}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
