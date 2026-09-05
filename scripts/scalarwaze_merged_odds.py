#!/usr/bin/env python3
"""
Honest merged-mining odds optimizer — real levers only.

CANNOT change per-hash PoW probability (pools re-verify SHA256d).
CAN improve expected value via:
  - Max hashrate (worker tuning)
  - Merged BTC+NMC = two reward streams per same hash
  - Solo pool block lottery (99% to wallet if block found)
  - Profit gate (don't mine when EV < electricity)

Usage:
  python3 scripts/scalarwaze_merged_odds.py --benchmark
  python3 scripts/scalarwaze_merged_odds.py --optimize --seconds 20
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_auxpow_merged_pool import (
    DEFAULT_BTC,
    DEFAULT_NMC,
    DEFAULT_POOL,
    MERGED_POOLS,
    build_merged_username,
    diagnose_merged_pool,
    hunt_pool_shares,
    run_merged_session,
)
from scripts.scalarwaze_merge_chipset import MergeChipsetOrchestrator, hunt_sha256d_advanced
from scripts.scalarwaze_auxpow_merged_pool import (
    MergedMiningStratumClient,
    build_job_context,
    share_target_from_difficulty,
)

ARTIFACT = ROOT / "public/treasure/scalarwaze-merged-odds.json"

# Rough network constants (honest order-of-magnitude — not price guarantees)
BTC_NETWORK_HASHRATE_EH = 600.0  # ~600 EH/s mainnet
BTC_BLOCK_REWARD = 3.125  # post-2024 subsidy
NMC_BLOCK_REWARD = 50.0  # NMC halving schedule varies — approximate
BLOCKS_PER_DAY_BTC = 144.0
SECONDS_PER_DAY = 86400.0

ODDS_HONESTY = (
    "Per-hash PoW odds are fixed by SHA256d difficulty — orchestration cannot bias them. "
    "This optimizer maximizes REAL levers: hashrate (H/s), merged dual-reward EV (BTC+NMC), "
    "and profit vs electricity. Mainnet CPU BTC odds remain ≈ lottery-ticket tiny."
)


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def _load_env_nmc() -> str:
    env_path = ROOT / ".env.nmc"
    if env_path.exists():
        for line in env_path.read_text().splitlines():
            if line.startswith("NMC_PAYOUT_ADDRESS="):
                return line.split("=", 1)[1].strip()
    return os.environ.get("NMC_PAYOUT_ADDRESS", DEFAULT_NMC)


def benchmark_workers(
    client: MergedMiningStratumClient,
    worker_counts: List[int],
    hashes_per_trial: int = 8000,
) -> List[Dict[str, Any]]:
    """Find worker count with best SHA256d H/s on this machine."""
    if not client.job:
        return []

    job = client.job
    target = share_target_from_difficulty(client.difficulty)
    extranonce2 = "0" * (client.extranonce2_size * 2)

    def _ctx():
        return build_job_context(job, client.extranonce1, extranonce2, client.difficulty, target)

    results: List[Dict[str, Any]] = []
    for w in worker_counts:
        ctx = _ctx()
        orch = MergeChipsetOrchestrator(job_seal=ctx.job_seal)
        hunt = hunt_sha256d_advanced(ctx, orch, max_hashes=hashes_per_trial, workers=w)
        results.append({
            "workers": w,
            "hashesPerSec": hunt.get("hashesPerSec", 0),
            "hashesTried": hunt.get("hashesTried", 0),
        })
    results.sort(key=lambda r: r["hashesPerSec"], reverse=True)
    return results


def estimate_merged_ev(hashes_per_sec: float) -> Dict[str, Any]:
    """
    Honest order-of-magnitude EV for solo merged mining.
    P(block) ≈ hashrate / network_hashrate per second.
    """
    hps = max(hashes_per_sec, 1.0)
    network_hps = BTC_NETWORK_HASHRATE_EH * 1e18
    p_block_per_day = (hps / network_hps) * BLOCKS_PER_DAY_BTC * SECONDS_PER_DAY

    # NMC merge-mined alongside — same parent work, separate chain lottery
    # NMC network much smaller but still ASIC-class; use conservative factor
    nmc_network_factor = 1e-4  # rough vs BTC
    p_nmc_per_day = p_block_per_day * nmc_network_factor

    btc_usd = float(os.environ.get("BTC_USD_PRICE", "95000"))
    nmc_usd = float(os.environ.get("NMC_USD_PRICE", "1.5"))

    ev_btc_usd_day = p_block_per_day * BTC_BLOCK_REWARD * 0.99 * btc_usd  # 1% pool fee
    ev_nmc_usd_day = p_nmc_per_day * NMC_BLOCK_REWARD * nmc_usd
    ev_total = ev_btc_usd_day + ev_nmc_usd_day

    electricity = float(os.environ.get("MINING_DAILY_ELECTRICITY_USD", "0"))

    return {
        "hashrateHps": round(hps, 2),
        "pBtcBlockPerDay": p_block_per_day,
        "pNmcBlockPerDay": p_nmc_per_day,
        "evBtcUsdPerDay": ev_btc_usd_day,
        "evNmcUsdPerDay": ev_nmc_usd_day,
        "evTotalUsdPerDay": ev_total,
        "electricityUsdPerDay": electricity,
        "evNetUsdPerDay": ev_total - electricity,
        "mergedBonus": "Same hashes compete for BTC solo block + NMC aux block",
        "btcUsdAssumed": btc_usd,
        "nmcUsdAssumed": nmc_usd,
        "honestNote": (
            "EV is expected value over infinite time — any single day is almost certainly $0. "
            "Merged mining adds NMC lottery without extra hashes."
        ),
    }


def impossible_vs_possible() -> Dict[str, Any]:
    return {
        "cannotChange": [
            "Per-hash SHA256d win probability (pool re-verifies every share)",
            "Hexagram vortex / chipset nonce order (orchestration only)",
            "Merkaba mask on wrong algorithm (RandomX pools reject)",
            "Mainnet BTC difficulty vs ASIC farms (~600 EH/s)",
        ],
        "canImprove": [
            "Hashrate H/s — more hashes = more lottery tickets (linear)",
            "Merged mining — BTC + NMC dual reward per same parent work",
            "Worker tuning — parallel SHA256d lanes on this CPU",
            "SoloPool — 99% block reward to your wallet if you win",
            "Profit gate — stop when electricity > EV",
            "Signet/testnet — non-zero CPU block finds for learning (not mainnet $)",
        ],
        "bestHonestPathForCpu": (
            "Merged SoloPool (btc.solopool.eu:3337) with NMC address in username — "
            "maximizes reward streams per hash. Still lottery odds on mainnet."
        ),
    }


def run_optimize(
    pool_id: str = DEFAULT_POOL,
    btc: str = DEFAULT_BTC,
    nmc: Optional[str] = None,
    seconds: float = 25.0,
    benchmark: bool = True,
) -> Dict[str, Any]:
    nmc = nmc or _load_env_nmc()
    pool = MERGED_POOLS[pool_id]
    host, port = pool["host"], pool["port"]
    username = build_merged_username(btc, nmc)

    diagnose = diagnose_merged_pool(pool_id, btc, nmc)
    worker_benchmark: List[Dict[str, Any]] = []
    optimal_workers: Optional[int] = None
    best_hps = 0.0

    if benchmark and diagnose.get("authorized") and diagnose.get("hasJob"):
        client = MergedMiningStratumClient(host, port, username)
        try:
            client.connect()
            client.wait_ready(12.0)
            client.wait_job(15.0)
            import os as _os
            cpu = _os.cpu_count() or 2
            candidates = sorted(set([1, max(1, cpu - 2), max(1, cpu - 1), cpu]))
            worker_benchmark = benchmark_workers(client, candidates)
            if worker_benchmark:
                optimal_workers = worker_benchmark[0]["workers"]
                best_hps = worker_benchmark[0]["hashesPerSec"]
        finally:
            client.stop()

    session = run_merged_session(
        pool_id=pool_id,
        btc_address=btc,
        nmc_address=nmc,
        max_hashes=50_000,
        seconds=seconds,
        workers=optimal_workers,
        advanced=True,
    )
    measured_hps = session.get("hunt", {}).get("hashesPerSec") or best_hps or 0.0
    ev = estimate_merged_ev(measured_hps)

    levers = impossible_vs_possible()
    recommendation = levers["bestHonestPathForCpu"]
    if ev["evNetUsdPerDay"] <= 0 and ev["electricityUsdPerDay"] > 0:
        recommendation = (
            "EV < electricity on this CPU — merged mining is hobby/lottery unless you add ASIC hashrate "
            "or lower power cost. Merged still best dual-reward path per hash."
        )

    return {
        "kind": "scalarwaze-merged-odds",
        "version": "1.0.0",
        "updatedAt": _utc(),
        "honesty": ODDS_HONESTY,
        "levers": levers,
        "poolId": pool_id,
        "username": username,
        "diagnose": diagnose,
        "workerBenchmark": worker_benchmark,
        "optimalWorkers": optimal_workers,
        "measuredHashrateHps": measured_hps,
        "expectedValue": ev,
        "liveSession": {
            "hashesTried": session.get("hunt", {}).get("hashesTried"),
            "poolAccepted": session.get("hunt", {}).get("poolAccepted"),
        },
        "recommendation": recommendation,
        "rails": [
            "Orchestration does NOT change PoW odds — only hashrate and reward paths do",
            "Merged mining = 2 chains, 1 hash — legitimate EV multiplier on rewards",
            "Set BTC_USD_PRICE, NMC_USD_PRICE, MINING_DAILY_ELECTRICITY_USD for EV calc",
        ],
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Honest merged-mining odds optimizer")
    parser.add_argument("--pool", default=DEFAULT_POOL)
    parser.add_argument("--btc", default=os.environ.get("BTC_PAYOUT_ADDRESS", DEFAULT_BTC))
    parser.add_argument("--nmc", default=None)
    parser.add_argument("--seconds", type=float, default=25.0)
    parser.add_argument("--no-benchmark", action="store_true")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    print("=" * 60)
    print("MERGED ODDS — honest levers only (orchestration ≠ PoW bias)")
    print("=" * 60)

    report = run_optimize(
        pool_id=args.pool,
        btc=args.btc,
        nmc=args.nmc,
        seconds=args.seconds,
        benchmark=not args.no_benchmark,
    )

    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        ev = report["expectedValue"]
        print(f"Hashrate: {ev['hashrateHps']} H/s  Optimal workers: {report.get('optimalWorkers')}")
        print(f"EV total: ${ev['evTotalUsdPerDay']:.2e}/day  (BTC ${ev['evBtcUsdPerDay']:.2e} + NMC ${ev['evNmcUsdPerDay']:.2e})")
        print(f"P(BTC block/day): {ev['pBtcBlockPerDay']:.2e}")
        print(f"Recommendation: {report['recommendation']}")
        print(f"Wrote {ARTIFACT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
