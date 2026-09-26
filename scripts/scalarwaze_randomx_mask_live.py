#!/usr/bin/env python3
"""
Live RandomX mask experiment — submit alternate hashes claiming rx/0.

Computes ScalarWaze "masked" digests (Merkaba dual-SHA256, spooky arctan(2),
Keccak, Blake2b, composite) and submits them to a real Monero pool as the
``result`` field — exactly as a miner would claim RandomX output.

Expected outcome: **REJECTED** — pools re-run RandomX VM on blob+nonce and compare.

This is an honest fail-closed experiment, not a bypass. Documents pool responses
in public/treasure/scalarwaze-randomx-mask-live.json.

Usage:
  python3 scripts/scalarwaze_randomx_mask_live.py
  python3 scripts/scalarwaze_randomx_mask_live.py --mask spooky --count 5
  python3 scripts/scalarwaze_randomx_mask_live.py --also-real-randomx
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import random
import struct
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_poc import compute_poc
from scripts.scalarwaze_spooky_nonce import PHASE_ATAN2, SpookyNonceSearcher
from scripts.scalarwaze_stratum import MoneroStratumClient, meets_target

ARTIFACT = ROOT / "public/treasure/scalarwaze-randomx-mask-live.json"
MASK_ARTIFACT = ROOT / "public/treasure/merkaba-randomx-mask.json"
DEFAULT_WALLET = (
    "47CWEnVq9pXMVaeq2Hig8aTFhkwfKsQi3UsnoEA8g2TdTSgLovCG9PJF8bWmuyab8E321p8YjsUkFPYRN5SW6jiD54W6g6y"
)

MASK_HONESTY = (
    "Masked hashes are submitted to live pools claiming rx/0. Pools independently "
    "re-compute RandomX(blob, nonce) and reject when result ≠ canonical VM output. "
    "This experiment records rejection — it cannot mint XMR without real RandomX."
)

HashFn = Callable[[str, int, Dict[str, Any]], str]


def inject_nonce(blob_hex: str, nonce: int) -> bytes:
    blob = bytearray.fromhex(blob_hex)
    struct.pack_into("<I", blob, 39, nonce & 0xFFFFFFFF)
    return bytes(blob)


def merkaba_mask_hash(blob_hex: str, nonce: int, _ctx: Dict[str, Any]) -> str:
    """Merkaba bitcoin-isomorph proxy: SHA256(SHA256(blob+nonce))."""
    data = inject_nonce(blob_hex, nonce)
    h1 = hashlib.sha256(data).digest()
    return hashlib.sha256(h1).hexdigest()


def spooky_mask_hash(blob_hex: str, nonce: int, ctx: Dict[str, Any]) -> str:
    """Spooky arctan(2) composite — NOT RandomX."""
    searcher: SpookyNonceSearcher = ctx["searcher"]
    poc = ctx.get("poc", 0.0)
    primary, extra = searcher.next_pair(blob_hex, height=ctx.get("height", 0), poc=poc)
    theta = PHASE_ATAN2 + (primary % 1000) / 10000.0
    payload = f"{blob_hex}|{primary}|{extra}|θ={theta:.6f}".encode()
    return hashlib.sha256(payload).hexdigest()


def keccak_mask_hash(blob_hex: str, nonce: int, _ctx: Dict[str, Any]) -> str:
    data = inject_nonce(blob_hex, nonce)
    return hashlib.sha3_256(data).hexdigest()


def blake2b_mask_hash(blob_hex: str, nonce: int, _ctx: Dict[str, Any]) -> str:
    data = inject_nonce(blob_hex, nonce)
    return hashlib.blake2b(data, digest_size=32).hexdigest()


def scalarwaze_composite_hash(blob_hex: str, nonce: int, ctx: Dict[str, Any]) -> str:
    """New ScalarWaze stack hash: fold Merkaba + spooky + POC."""
    m = merkaba_mask_hash(blob_hex, nonce, ctx)
    s = spooky_mask_hash(blob_hex, nonce, ctx)
    poc = ctx.get("poc", 0.0)
    folded = hashlib.sha256(f"{m}|{s}|poc={poc:.6f}|mask=rx/0-claimed".encode()).hexdigest()
    return folded


def randomx_real_hash(blob_hex: str, nonce: int, ctx: Dict[str, Any]) -> Optional[str]:
    try:
        from scripts.scalarwaze_randomx_worker import randomx_hash_blob

        h, _real = randomx_hash_blob(
            blob_hex,
            nonce,
            seed_hash=str(ctx.get("seed_hash", "") or ""),
            height=int(ctx.get("height", 0) or 0),
        )
        return h
    except Exception:
        return None


MASK_ALGOS: Dict[str, HashFn] = {
    "merkaba": merkaba_mask_hash,
    "spooky": spooky_mask_hash,
    "keccak": keccak_mask_hash,
    "blake2b": blake2b_mask_hash,
    "scalarwaze-composite": scalarwaze_composite_hash,
}


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def run_live_experiment(
    pool_host: str,
    pool_port: int,
    wallet: str,
    masks: List[str],
    count_per_mask: int = 3,
    also_real_randomx: bool = False,
    debug: bool = True,
) -> Dict[str, Any]:
    client = MoneroStratumClient(
        host=pool_host,
        port=pool_port,
        wallet=wallet,
        worker="",
        password="x",
        agent="scalarwaze-rx-mask-lab/1.0",
        debug=debug,
    )
    client.connect()
    if not client.wait_authorized(timeout=20.0):
        return {"error": "authorization_failed", "last_error": client.last_error}

    deadline = time.time() + 15.0
    while not client.job and time.time() < deadline:
        time.sleep(0.1)
    if not client.job:
        client.stop()
        return {"error": "no_job"}

    job = client.job
    blob = str(job["blob"])
    job_id = str(job["job_id"])
    target = str(job.get("target") or client.target)
    height = int(job.get("height", 0) or 0)
    seed_hash = str(job.get("seed_hash", "") or "")

    demo = [{"hashrate": 1950.0 + i * 10} for i in range(7)]
    poc = compute_poc(demo)
    ctx: Dict[str, Any] = {
        "height": height,
        "seed_hash": seed_hash,
        "poc": poc,
        "searcher": SpookyNonceSearcher(seed=42),
    }

    attempts: List[Dict[str, Any]] = []

    def try_submit(label: str, algo: str, hash_hex: str, nonce: int) -> Dict[str, Any]:
        nonce_hex = struct.pack("<I", nonce).hex()
        below_target = meets_target(hash_hex, target)
        req_id = client.submit_share(job_id, nonce_hex, hash_hex)
        response = (
            client.wait_submit_response(req_id, timeout=10.0) if req_id is not None else {"accepted": False, "reason": "submit_failed"}
        )
        entry = {
            "mask": label,
            "algorithmClaimed": "rx/0",
            "actualAlgorithm": algo,
            "nonce": nonce,
            "nonceHex": nonce_hex,
            "hashHex": hash_hex,
            "belowPoolTarget": below_target,
            "poolAccepted": response.get("accepted", False),
            "poolReason": response.get("reason"),
            "poolRaw": response.get("raw"),
        }
        attempts.append(entry)
        print(
            f"[{label}] accepted={entry['poolAccepted']} below_target={below_target} "
            f"reason={entry['poolReason']}"
        )
        time.sleep(0.3)  # avoid hammering pool
        return entry

    for mask_name in masks:
        fn = MASK_ALGOS.get(mask_name)
        if fn is None:
            continue
        for _ in range(count_per_mask):
            nonce = random.randint(0, 2**32 - 1)
            hash_hex = fn(blob, nonce, ctx)
            try_submit(mask_name, mask_name, hash_hex, nonce)

    if also_real_randomx:
        real_fn = randomx_real_hash
        for _ in range(min(2, count_per_mask)):
            nonce = random.randint(0, 2**32 - 1)
            hash_hex = real_fn(blob, nonce, ctx)
            if hash_hex:
                try_submit("randomx-real", "randomx-rx/0", hash_hex, nonce)

    accepted = [a for a in attempts if a.get("poolAccepted")]
    report = {
        "kind": "scalarwaze-randomx-mask-live",
        "version": "1.0.0",
        "updatedAt": _utc(),
        "honesty": MASK_HONESTY,
        "verdict": "MASK_REJECTED" if not accepted else "UNEXPECTED_ACCEPTANCE",
        "pool": f"{pool_host}:{pool_port}",
        "walletPrefix": f"{wallet[:12]}…",
        "jobId": job_id,
        "height": height,
        "target": target,
        "attempts": attempts,
        "summary": {
            "total": len(attempts),
            "accepted": len(accepted),
            "rejected": len(attempts) - len(accepted),
            "belowTargetButRejected": sum(
                1 for a in attempts if a.get("belowPoolTarget") and not a.get("poolAccepted")
            ),
        },
        "rails": [
            "Pools verify RandomX VM output — masked hash ≠ RandomX(blob,nonce) → reject",
            "Even if hash < target, wrong algorithm fails verification",
            MASK_HONESTY,
        ],
    }

    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    # Refresh merkaba-randomx-mask treasure with live evidence
    if MASK_ARTIFACT.exists():
        try:
            base = json.loads(MASK_ARTIFACT.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            base = {}
    else:
        base = {"kind": "merkaba-randomx-mask"}
    base["liveExperiment"] = {
        "updatedAt": report["updatedAt"],
        "pool": report["pool"],
        "summary": report["summary"],
        "verdict": report["verdict"],
    }
    base["updatedAt"] = report["updatedAt"]
    MASK_ARTIFACT.write_text(json.dumps(base, indent=2) + "\n", encoding="utf-8")

    client.stop()
    return report


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Live RandomX mask pool experiment")
    parser.add_argument("--pool", default=os.environ.get("SCALARWAZE_POOL_HOST", "pool.supportxmr.com"))
    parser.add_argument("--pool-port", type=int, default=int(os.environ.get("SCALARWAZE_POOL_PORT", "3333")))
    parser.add_argument("--wallet", default=os.environ.get("SCALARWAZE_WALLET", DEFAULT_WALLET))
    parser.add_argument(
        "--mask",
        action="append",
        choices=list(MASK_ALGOS.keys()),
        help="Mask algorithm(s) to try (repeat flag for multiple)",
    )
    parser.add_argument("--count", type=int, default=2, help="Submissions per mask")
    parser.add_argument("--also-real-randomx", action="store_true", help="Also submit real RandomX shares")
    parser.add_argument("--quiet", action="store_true")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    masks = args.mask or ["scalarwaze-composite", "merkaba", "spooky", "keccak"]

    print("=" * 60)
    print("RANDOMX MASK LIVE EXPERIMENT")
    print("Submitting masked hashes claiming rx/0 — expect REJECTION")
    print("=" * 60)

    report = run_live_experiment(
        pool_host=args.pool,
        pool_port=args.pool_port,
        wallet=args.wallet,
        masks=masks,
        count_per_mask=args.count,
        also_real_randomx=args.also_real_randomx,
        debug=not args.quiet,
    )

    if args.json:
        print(json.dumps(report, indent=2))
    elif "error" not in report:
        s = report["summary"]
        print(f"\nTotal: {s['total']}  Accepted: {s['accepted']}  Rejected: {s['rejected']}")
        print(f"Below target but rejected: {s['belowTargetButRejected']}")
        print(f"Verdict: {report['verdict']}")
        print(f"Wrote {ARTIFACT}")
    else:
        print(f"Error: {report}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
