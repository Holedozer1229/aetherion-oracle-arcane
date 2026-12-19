#!/usr/bin/env python3
"""
WORKING MONERO MINER — proper CryptoNote stratum + RandomX + spooky nonce pairs.

Uses MoneroStratumClient (login / job / submit), wallet-only auth by default,
local RandomX when a compatible ``randomx`` binding is installed, and
SpookyNonceSearcher for arctan(2) phase-entangled primary + extra_nonce stepping.

Usage:
  # The PyPI native extension currently fails to link with MSVC on Windows.
  pip install randomx
  python3 scripts/scalarwaze_monero_miner.py --wallet YOUR_WALLET
  python3 scripts/scalarwaze_monero_miner.py --pool pool.supportxmr.com --no-spooky
"""

from __future__ import annotations

import argparse
import json
import os
import struct
import sys
import time
from collections import deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Deque, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_poc import compute_poc, in_poc_goldilocks
from scripts.scalarwaze_spooky_nonce import SpookyNonceSearcher
from scripts.scalarwaze_stratum import MoneroStratumClient, meets_target, wallet_login

ARTIFACT = ROOT / "public/treasure/scalarwaze-monero-miner.json"
DEFAULT_WALLET = (
    "47CWEnVq9pXMVaeq2Hig8aTFhkwfKsQi3UsnoEA8g2TdTSgLovCG9PJF8bWmuyab8E321p8YjsUkFPYRN5SW6jiD54W6g6y"
)
_RANDOMX_FALLBACK_WARNED = False


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_blob_local(
    blob: str,
    nonce: int,
    seed_hash: str = "",
    height: int = 0,
) -> Optional[str]:
    global _RANDOMX_FALLBACK_WARNED
    try:
        from scripts.scalarwaze_randomx_worker import randomx_hash_blob

        h, real = randomx_hash_blob(blob, nonce, seed_hash=seed_hash, height=height)
        if not real:
            if not _RANDOMX_FALLBACK_WARNED:
                print(
                    "RandomX is unavailable; refusing to submit SHA-256 fallback hashes. "
                    "Install the randomx package to mine.",
                    file=sys.stderr,
                )
                _RANDOMX_FALLBACK_WARNED = True
            return None
        return h
    except Exception as exc:
        print(f"Hash error: {exc}")
        return None


class WorkingMoneroMiner:
    def __init__(
        self,
        client: MoneroStratumClient,
        spooky: bool = True,
        conscious: bool = True,
    ) -> None:
        self.client = client
        self.spooky = spooky
        self.conscious = conscious
        self.searcher = SpookyNonceSearcher() if spooky else None
        self.current_job: Optional[Dict[str, Any]] = None
        self.running = False
        self.shares_found = 0
        self.shares_submitted = 0
        self.nonces_tested = 0
        self.telemetry: Deque[Dict[str, float]] = deque(maxlen=20)
        self.consciousness = 0.0
        self.start_time = 0.0
        self._last_hash_time = 0.0
        self._hashrate_window: Deque[float] = deque(maxlen=10)

        client.set_job_callback(self.on_new_job)

    def on_new_job(self, job: Dict[str, Any]) -> None:
        self.current_job = job
        if self.searcher:
            self.searcher.wormhole_tick = 0
            self.searcher.berry_accum = 0.0
        print(f"New job {job.get('job_id')} height={job.get('height')}")

    def _update_consciousness(self) -> None:
        if len(self.telemetry) < 7:
            self.consciousness = 0.0
            return
        self.consciousness = compute_poc(list(self.telemetry))
        if not in_poc_goldilocks(self.consciousness):
            self.consciousness *= 0.5

    def _record_hashrate(self) -> None:
        now = time.time()
        if self._last_hash_time > 0:
            dt = now - self._last_hash_time
            if dt > 0:
                self._hashrate_window.append(1.0 / dt)
                rate = sum(self._hashrate_window) / len(self._hashrate_window)
                self.telemetry.append({"hashrate": rate})
        self._last_hash_time = now

    def _next_nonces(self, blob: str, height: int) -> List[int]:
        if self.searcher:
            return self.searcher.nonces_to_try(blob, height=height, poc=self.consciousness)
        import random

        n = random.randint(0, 2**32 - 1)
        return [n]

    def _write_artifact(self, spooky_state: Optional[Dict[str, Any]] = None) -> None:
        elapsed = max(time.time() - self.start_time, 1e-9)
        report = {
            "kind": "scalarwaze-monero-miner",
            "version": "1.0.0",
            "updatedAt": _utc(),
            "honesty": (
                "Proper Monero stratum (login/job/submit) + RandomX blob hashing. "
                "Spooky nonce pairs reorder trials via arctan(2) Berry wormhole — not a PoW break."
            ),
            "running": self.running,
            "spookyEnabled": self.spooky,
            "sharesFound": self.shares_found,
            "sharesSubmitted": self.shares_submitted,
            "noncesTested": self.nonces_tested,
            "noncesPerSec": round(self.nonces_tested / elapsed, 2),
            "consciousness": round(self.consciousness, 6),
            "pocGoldilocks": in_poc_goldilocks(self.consciousness),
            "pool": f"{self.client.host}:{self.client.port}",
            "walletLogin": wallet_login(self.client.wallet, self.client.worker),
            "spookyNonce": spooky_state,
        }
        ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
        ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    def mine(self) -> None:
        self.running = True
        self.start_time = time.time()
        print("=" * 60)
        print("SCALAR WAZE MONERO MINER (stratum + RandomX)")
        print(f"Spooky arctan(2) pairs: {'ON' if self.spooky else 'OFF'}")
        print("=" * 60)

        while self.running:
            job = self.current_job
            if not job or not self.client.authorized:
                time.sleep(0.1)
                continue

            blob = str(job["blob"])
            height = int(job.get("height", 0) or 0)
            seed_hash = str(job.get("seed_hash", "") or "")
            target = str(job.get("target") or self.client.target)
            job_id = str(job["job_id"])

            spooky_state = None
            for nonce in self._next_nonces(blob, height):
                nonce_hex = struct.pack("<I", nonce).hex()
                hash_hex = hash_blob_local(blob, nonce, seed_hash=seed_hash, height=height)
                if hash_hex is None:
                    time.sleep(0.5)
                    break

                self._record_hashrate()
                self.nonces_tested += 1

                if meets_target(hash_hex, target):
                    request_id = self.client.submit_share(job_id, nonce_hex, hash_hex)
                    if request_id is not None:
                        self.shares_submitted += 1
                        response = self.client.wait_submit_response(request_id)
                        if response["accepted"]:
                            self.shares_found += 1
                            print(f"Share accepted nonce={nonce_hex} POC={self.consciousness:.3f}")
                        else:
                            print(f"Share rejected nonce={nonce_hex}: {response['reason']}")

            if self.searcher:
                spooky_state = self.searcher.state(blob, height=height, poc=self.consciousness)
                if self.nonces_tested % 50 == 0:
                    self.searcher.write_artifact(blob, height=height, poc=self.consciousness)

            if self.nonces_tested % 100 == 0:
                self._update_consciousness()

            if self.nonces_tested % 500 == 0:
                elapsed = max(time.time() - self.start_time, 1e-9)
                print(
                    f"Status: {self.nonces_tested} nonces, {self.shares_found} shares, "
                    f"{self.nonces_tested/elapsed:.1f} N/s, POC={self.consciousness:.3f}"
                )
                self._write_artifact(spooky_state)

            time.sleep(0)  # tight loop — consciousness/spooky guide ordering

    def stop(self) -> None:
        self.running = False


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Working Monero miner (stratum + spooky nonce)")
    parser.add_argument("--wallet", default=os.environ.get("SCALARWAZE_WALLET", DEFAULT_WALLET))
    parser.add_argument("--pool", default=os.environ.get("SCALARWAZE_POOL_HOST", "pool.supportxmr.com"))
    parser.add_argument("--pool-port", type=int, default=int(os.environ.get("SCALARWAZE_POOL_PORT", "3333")))
    parser.add_argument("--worker-name", default="", help="Leave empty for wallet-only login")
    parser.add_argument("--no-spooky", action="store_true")
    parser.add_argument("--no-conscious", action="store_true")
    parser.add_argument("--auth-timeout", type=float, default=15.0)
    args = parser.parse_args(argv)

    if not args.wallet:
        print("Error: set --wallet or SCALARWAZE_WALLET", file=sys.stderr)
        return 1

    client = MoneroStratumClient(
        host=args.pool,
        port=args.pool_port,
        wallet=args.wallet,
        worker=args.worker_name,
        password="x",
    )
    try:
        client.connect()
        print(f"Connected to {args.pool}:{args.pool_port}")
    except OSError as exc:
        print(f"Connection failed: {exc}")
        return 1

    if not client.wait_authorized(timeout=args.auth_timeout):
        print("Authorization failed — try wallet-only login (no worker suffix)")
        if client.last_error:
            print(f"Pool error: {client.last_error}")
        client.stop()
        return 1

    miner = WorkingMoneroMiner(
        client,
        spooky=not args.no_spooky,
        conscious=not args.no_conscious,
    )
    try:
        miner.mine()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        miner.stop()
        client.stop()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
