#!/usr/bin/env python3
"""
Direct block compute on stratum job — SHA256d against network nbits target.

Runs immediately after pool job receive (one burst). Also checks pool share target.

Usage:
  python3 scripts/scalarwaze_merge_direct_block.py
  python3 scripts/scalarwaze_merge_direct_block.py --max-hashes 80000 --json
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ARTIFACT = ROOT / "public/treasure/scalarwaze-merge-direct-block.json"


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def _load_dotenv(path: Path) -> None:
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k, v = k.strip(), v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


def run_direct_block(max_hashes: int = 80_000) -> Dict[str, Any]:
    from scripts.scalarwaze_auxpow_merged_pool import (
        DEFAULT_BTC,
        DEFAULT_NMC,
        MergedMiningStratumClient,
        MERGED_POOLS,
        DEFAULT_POOL,
        block_target_from_job,
        build_job_context,
        build_merged_username,
        job_block_metadata,
        share_target_from_difficulty,
    )
    from scripts.scalarwaze_merge_chipset import (
        MergeChipsetOrchestrator,
        hunt_sha256d_direct_block,
    )

    _load_dotenv(ROOT / ".env.nmc")
    btc = os.environ.get("BTC_PAYOUT_ADDRESS", DEFAULT_BTC)
    nmc = os.environ.get("NMC_PAYOUT_ADDRESS", DEFAULT_NMC)
    pool = MERGED_POOLS[DEFAULT_POOL]
    username = build_merged_username(btc, nmc)

    client = MergedMiningStratumClient(pool["host"], pool["port"], username)
    result: Dict[str, Any] = {
        "kind": "scalarwaze-merge-direct-block",
        "version": "1.0.0",
        "updatedAt": _utc(),
        "honesty": (
            "Direct block compute on live stratum job — checks network nbits target "
            "and pool share difficulty on every hash. CPU mainnet block odds unchanged."
        ),
    }

    try:
        client.connect()
        if not client.wait_ready(20.0) or not client.wait_job(25.0):
            result["error"] = "pool_not_ready"
            return result

        job = client.job
        meta = job_block_metadata(job)
        share_target = share_target_from_difficulty(client.difficulty)
        block_target = block_target_from_job(job)
        extranonce2 = "0" * (client.extranonce2_size * 2)

        def rebuild_ctx(en2: str):
            return build_job_context(
                job, client.extranonce1, en2, client.difficulty, share_target, block_target
            )

        ctx = rebuild_ctx(extranonce2)
        orch = MergeChipsetOrchestrator(job_seal=ctx.job_seal)

        hunt = hunt_sha256d_direct_block(
            ctx,
            orch,
            max_hashes=max_hashes,
            workers=1,
            extranonce2_lanes_count=8,
            rebuild_ctx_fn=rebuild_ctx,
            turbo=True,
        )

        submissions = []
        for hit in hunt.get("hits", []):
            req_id = client.submit_share(
                job["job_id"],
                hit.get("extranonce2", extranonce2),
                ctx.ntime,
                hit["nonceHex"],
            )
            resp = client.wait_submit_response(req_id, timeout=8.0)
            submissions.append({**hit, "poolResponse": resp})

        result.update({
            "username": username,
            "job": meta,
            "poolDifficulty": client.difficulty,
            "hunt": hunt,
            "submissions": submissions,
            "poolAccepted": any(s.get("poolResponse", {}).get("accepted") for s in submissions),
            "blockFound": hunt.get("blockHits", 0) > 0,
        })
    except Exception as exc:
        result["error"] = str(exc)
    finally:
        client.stop()

    return result


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Direct block compute on stratum job")
    parser.add_argument("--max-hashes", type=int, default=80_000)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    print("=" * 60)
    print("DIRECT BLOCK — compute on network nbits after job receive")
    print("=" * 60)

    report = run_direct_block(max_hashes=args.max_hashes)
    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        hunt = report.get("hunt", {})
        print(f"Job:         {report.get('job', {}).get('jobId')}")
        print(f"nbits:       {report.get('job', {}).get('nbits')}")
        print(f"Hashes:      {hunt.get('hashesTried')} @ {hunt.get('hashesPerSec')} H/s")
        print(f"Best zeros:  {hunt.get('bestLeadingZeroBits')}")
        print(f"Block hits:  {hunt.get('blockHits', 0)}")
        print(f"Share hits:  {hunt.get('localShareHits', 0)}")
        print(f"Pool accept: {report.get('poolAccepted')}")
        print(f"Wrote {ARTIFACT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
