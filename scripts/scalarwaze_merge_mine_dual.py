#!/usr/bin/env python3
"""
Dual-reward merge miner — SoloPool BTC + Namecoin on one stratum connection.

Loads wallets from environment / .env.nmc:
  BTC_PAYOUT_ADDRESS  — Bitcoin payout (required for your BTC rewards)
  NMC_PAYOUT_ADDRESS  — Namecoin payout (from npm run scalarwaze:namecoin-wallet)

Pool: btc.solopool.eu:3337
Username: btcAddress.hex8vortex.nmcAddress

Usage:
  # Set your BTC address first:
  export BTC_PAYOUT_ADDRESS=bc1q...
  npm run scalarwaze:merge-mine:dual

  # Or with duration:
  python3 scripts/scalarwaze_merge_mine_dual.py --seconds 120
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ARTIFACT = ROOT / "public/treasure/scalarwaze-merge-mine-dual.json"


def _load_dotenv(path: Path) -> None:
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if "=" in line:
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k and k not in os.environ:
                os.environ[k] = v


def load_mining_env() -> None:
    """Load BTC/NMC payout addresses from gitignored env files."""
    _load_dotenv(ROOT / ".env.nmc")
    _load_dotenv(ROOT / ".env.mining")


def main(argv=None) -> int:
    load_mining_env()

    parser = argparse.ArgumentParser(description="Dual-reward BTC+NMC merge miner")
    parser.add_argument("--seconds", type=float, default=90.0)
    parser.add_argument("--hashes", type=int, default=80_000)
    parser.add_argument("--btc", default=os.environ.get("BTC_PAYOUT_ADDRESS", ""))
    parser.add_argument("--nmc", default=os.environ.get("NMC_PAYOUT_ADDRESS", ""))
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    from scripts.scalarwaze_auxpow_merged_pool import (
        DEFAULT_BTC,
        DEFAULT_NMC,
        build_merged_username,
        run_merged_session,
    )
    from scripts.scalarwaze_hexagram_orchestra import WORKER_SUFFIX

    btc = args.btc or DEFAULT_BTC
    nmc = args.nmc or DEFAULT_NMC
    username = build_merged_username(btc, nmc)

    print("=" * 60)
    print("DUAL-REWARD MERGE MINER — BTC block + NMC aux (same hashes)")
    print("=" * 60)
    print(f"Pool:     btc.solopool.eu:3337")
    print(f"Username: {username[:24]}…{username[-20:]}")
    print(f"BTC →     {btc[:20]}…")
    print(f"NMC →     {nmc}")
    print(f"Worker:   {WORKER_SUFFIX}")
    print("")

    if not btc:
        print("NOTE: Set BTC_PAYOUT_ADDRESS in .env.mining or .env.nmc for BTC rewards.")
        print("")

    report = run_merged_session(
        btc_address=btc,
        nmc_address=nmc,
        max_hashes=args.hashes,
        seconds=args.seconds,
        advanced=True,
    )

    report["dualRewards"] = {
        "btcPayoutAddress": btc,
        "nmcPayoutAddress": nmc,
        "username": username,
        "btcReward": "99% of BTC block if your share finds solo block",
        "nmcReward": "NMC aux block — 0% pool fee on Namecoin side",
        "sameHashes": True,
    }

    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    hunt = report.get("hunt", {})
    diag = report.get("diagnose", {})

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(f"Authorized: {diag.get('authorized')}  Job: {diag.get('hasJob')}")
        print(f"Hashes: {hunt.get('hashesTried', 0)}  @ {hunt.get('hashesPerSec', 0)} H/s")
        print(f"Pool accepted: {hunt.get('poolAccepted', False)}")
        print(f"Wrote {ARTIFACT}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
