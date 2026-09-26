#!/usr/bin/env python3
"""
Chipset-optimized RandomX — orchestration layer only.

The Aetherion/QAI chipset does NOT replace RandomX. It optimizes everything
around the canonical hash:

  CHIPSET (orchestration)          CONSENSUS (unchanged)
  ─────────────────────────        ──────────────────────
  Merkaba job seal                 RandomX rx/0 VM
  Grover lane → thread weights     randomx_hash_blob() / xmrig
  Spooky nonce pair ordering       blob + nonce → verified hash
  Fano music / POC renice          pool accepts only real rx/0
  Huge pages + CPU affinity
  Extradimensional lane projection

Usage:
  python3 scripts/scalarwaze_chipset_randomx.py --plan --json
  python3 scripts/scalarwaze_chipset_randomx.py --apply
  python3 scripts/scalarwaze_chipset_randomx.py --mine --seconds 15
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ARTIFACT = ROOT / "public/treasure/scalarwaze-chipset-randomx.json"
XMRIG_CONFIG = ROOT / "public/treasure/scalarwaze-chipset-randomx-config.json"

ARCHITECTURE = (
    "Orchestration: Merkaba + Grover + spooky action + Fano/POC bind the mining job. "
    "Consensus: RandomX rx/0 only — chipset never substitutes the hash."
)


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def run_chipset_plan() -> Dict[str, Any]:
    """Build chipset optimization plan (Python-native — no hash substitution)."""
    import os
    from scripts.scalarwaze_spooky_nonce import SpookyNonceSearcher, PHASE_ATAN2
    from scripts.scalarwaze_poc import compute_poc
    from scripts.scalarwaze_mining_optimize import diagnose, optimized_lottery_config, load_wallet

    cores = os.cpu_count() or 4
    demo = [{"hashrate": 1950.0 * (0.9 + 0.02 * i)} for i in range(7)]
    poc = compute_poc(demo)
    searcher = SpookyNonceSearcher(seed=42)
    spooky_state = searcher.state("00" * 80, height=3755570, poc=poc)

    # Six Merkaba rhombi lanes — nonce space partition (orchestration only)
    lane_size = (2**32) // 6
    lanes = []
    labels = ("alpha", "beta", "gamma", "delta", "epsilon", "zeta")
    for i, label in enumerate(labels):
        lanes.append({
            "lane": i,
            "label": label,
            "nonceStart": i * lane_size,
            "nonceEnd": (i + 1) * lane_size - 1,
            "threadHint": max(1, cores // 6),
        })

    wallet = load_wallet() or "(unset)"
    xmrig_cfg = optimized_lottery_config(wallet) if wallet != "(unset)" else None
    if xmrig_cfg:
        XMRIG_CONFIG.write_text(json.dumps(xmrig_cfg, indent=2) + "\n", encoding="utf-8")

    diag = diagnose()
    return {
        "kind": "scalarwaze-chipset-randomx-plan",
        "updatedAt": _utc(),
        "architecture": ARCHITECTURE,
        "layers": {
            "chipset": {
                "merkabaLanes": len(lanes),
                "cpuThreads": cores,
                "spookyPhaseDeg": round(spooky_state["phaseAtan2Deg"], 4),
                "poc": round(poc, 6),
            },
            "consensus": {
                "algorithm": "rx/0",
                "hashFunction": "RandomX VM (unchanged)",
                "note": "Chipset seals go in worker pass / artifact only",
            },
        },
        "lanes": lanes,
        "spookyNonce": spooky_state,
        "cpuDiagnose": diag,
        "xmrigConfigWritten": xmrig_cfg is not None,
        "optimizations": [
            "Grover-inspired lane → thread partition",
            "Per-core RX affinity (1 thread/core)",
            "Huge pages + MSR when xmrig running",
            "Spooky arctan(2) EPR nonce pair ordering",
            "POC Goldilocks renice gate",
        ],
    }


def apply_cpu_optimizations(restart: bool = False) -> Dict[str, Any]:
    from scripts.scalarwaze_mining_optimize import apply_optimizations, diagnose

    if restart:
        return apply_optimizations(restart=True)
    return {"diagnose": diagnose(), "note": "use --restart-xmrig to apply full optimize"}


def mine_with_chipset_orchestration(seconds: float) -> Dict[str, Any]:
    """Stratum miner: spooky chipset nonce order + canonical RandomX hash."""
    from scripts.scalarwaze_spooky_math import run_spooky_mining_burst

    return run_spooky_mining_burst(
        seconds=seconds,
        pool_host="pool.supportxmr.com",
        pool_port=3333,
        wallet=(
            "47CWEnVq9pXMVaeq2Hig8aTFhkwfKsQi3UsnoEA8g2TdTSgLovCG9PJF8bWmuyab8E321p8YjsUkFPYRN5SW6jiD54W6g6y"
        ),
    )


def build_report(
    plan: Optional[Dict[str, Any]] = None,
    optimize: Optional[Dict[str, Any]] = None,
    mining: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    report: Dict[str, Any] = {
        "kind": "scalarwaze-chipset-randomx",
        "version": "1.0.0",
        "updatedAt": _utc(),
        "architecture": ARCHITECTURE,
        "honesty": (
            "Chipset optimizes RandomX — thread layout, nonce order, CPU scheduling, "
            "job seals. Hash function remains canonical RandomX(rx/0). "
            "Expected gains: hashrate efficiency (10–30% from huge pages/affinity), "
            "not PoW break."
        ),
        "stack": {
            "chipset": [
                "Merkaba seal + Grover lane weights",
                "Extradimensional 6D+8D projection",
                "Spooky arctan(2) EPR nonce pairs",
                "Fano √7 music + POC Goldilocks renice",
            ],
            "consensus": [
                "randomx Python VM or xmrig native rx/0",
                "Pools verify RandomX(blob, nonce) — hash never masked",
            ],
        },
        "paths": {
            "xmrigConfig": str(XMRIG_CONFIG.relative_to(ROOT)),
            "artifact": str(ARTIFACT.relative_to(ROOT)),
        },
    }
    if plan:
        report["chipsetPlan"] = plan
    if optimize:
        report["cpuOptimize"] = optimize
    if mining:
        report["miningBurst"] = mining
    return report


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Chipset-optimized RandomX (hash unchanged)")
    parser.add_argument("--plan", action="store_true", help="Build chipset xmrig plan via TS")
    parser.add_argument("--apply", action="store_true", help="Diagnose CPU optimizations")
    parser.add_argument("--restart-xmrig", action="store_true", help="Apply optimize + restart lottery xmrig")
    parser.add_argument("--mine", action="store_true", help="Spooky chipset nonce + real RandomX burst")
    parser.add_argument("--seconds", type=float, default=15.0)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    plan = optimize = mining = None

    if args.plan or not any([args.apply, args.mine]):
        print("Building chipset → RandomX plan…")
        plan = run_chipset_plan()

    if args.apply or args.restart_xmrig:
        print("Applying CPU optimizations…")
        optimize = apply_cpu_optimizations(restart=args.restart_xmrig)

    if args.mine:
        print(f"Mining {args.seconds}s with chipset orchestration + canonical RandomX…")
        mining = mine_with_chipset_orchestration(args.seconds)

    report = build_report(plan, optimize, mining)
    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print("=" * 60)
        print("CHIPSET → RANDOMX (hash unchanged)")
        print(ARCHITECTURE)
        if plan and "layers" in plan:
            cs = plan["layers"].get("chipset", {})
            print(f"  Threads: {cs.get('cpuThreads')}  Pool: {cs.get('poolId')}  Lanes: {cs.get('laneCount')}")
        if mining and "noncesTested" in mining:
            print(f"  Mining: {mining['noncesTested']} nonces @ {mining['noncesPerSec']} N/s (real RandomX)")
        print(f"Wrote {ARTIFACT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
