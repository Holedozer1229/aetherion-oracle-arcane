#!/usr/bin/env python3
"""
SPOOKY PRECOGNITIVE MERGE MINER — ScalarWaze + clairvoyant nonce jump.

RandomX (Monero/p2pool) + Keccak + Blake2b via desktop merge worker.
Precognitive lookahead reorders spooky EPR nonce pairs — honest orchestration only.

Usage:
  # Desktop worker:
  python3 scripts/scalarwaze_merge_worker.py --port 9999

  # Orchestrator:
  python3 scripts/scalarwaze_spooky_precognitive_merge.py \\
    --desktop-ip 192.168.1.100 --wallet YOUR_WALLET

Environment:
  SCALARWAZE_WALLET, SCALARWAZE_DESKTOP_IP, SCALARWAZE_WORKER_HOST, SCALARWAZE_WORKER_PORT
"""

from __future__ import annotations

import argparse
import json
import os
import socket
import sys
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ARTIFACT = ROOT / "public/treasure/scalarwaze-spooky-precognitive-merge.json"

DEFAULT_WALLET = (
    "47CWEnVq9pXMVaeq2Hig8aTFhkwfKsQi3UsnoEA8g2TdTSgLovCG9PJF8bWmuyab8E321p8YjsUkFPYRN5SW6jiD54W6g6y"
)
DEFAULT_DESKTOP_IP = "192.168.1.100"
DEFAULT_WORKER_PORT = 9999
USE_PRECOGNITION = True
PRECOG_LOOKAHEAD = 1000

from scripts.scalarwaze_merge_miner import (
    DEFAULT_WALLET as MERGE_DEFAULT_WALLET,
    MergeWorkerClient,
    MultiPoolMiner,
    PoolBinding,
    SimulatedMergeWorker,
    connect_pool,
    default_pools,
    run_worker,
)
from scripts.scalarwaze_precognitive_nonce import PrecognitiveSpookyScheduler, PRECOG_HONESTY


class SpookyPrecognitiveMiner(MultiPoolMiner):
    """Merge miner with spooky precognitive nonce jump on job transitions."""

    def __init__(
        self,
        pools: List[PoolBinding],
        worker: Any,
        conscious: bool = True,
        batch_size: int = 10,
        status_interval: int = 5000,
        use_precognition: bool = True,
        precog_lookahead: int = PRECOG_LOOKAHEAD,
    ) -> None:
        super().__init__(pools, worker, conscious, batch_size, status_interval)
        self.use_precognition = use_precognition
        self.precog = (
            PrecognitiveSpookyScheduler(lookahead=precog_lookahead)
            if use_precognition
            else None
        )
        self._job_fingerprints: Dict[str, str] = {}

    def _job_fingerprint(self, pool_name: str, job: Dict[str, Any]) -> str:
        blob = job.get("blob") or job.get("prev_hash") or ""
        return f"{pool_name}|{job.get('job_id', '')}|{blob[:32]}"

    def on_new_job(self, pool: PoolBinding, job: Dict[str, Any]) -> None:
        super().on_new_job(pool, job)
        if not self.precog:
            return
        fp = self._job_fingerprint(pool.name, job)
        if self._job_fingerprints.get(pool.name) == fp:
            return
        self._job_fingerprints[pool.name] = fp
        blob, height = self._chipset_blob()
        poc = max(0.1, self.consciousness) if self.consciousness > 0 else 0.53
        self.precog.on_job(blob, height, poc)

    def _next_nonce_batch(self) -> List[int]:
        if self.precog and self.use_precognition:
            blob, height = self._chipset_blob()
            poc = max(0.1, self.consciousness) if self.consciousness > 0 else 0.53
            batch = self.precog.next_batch(self.batch_size, blob, height, poc)
            if batch:
                return batch
        return super()._next_nonce_batch()

    def _write_artifact(self) -> None:
        super()._write_artifact()
        if not ARTIFACT.exists():
            base: Dict[str, Any] = {}
        else:
            try:
                base = json.loads(ARTIFACT.read_text(encoding="utf-8"))
            except json.JSONDecodeError:
                base = {}
        report = {
            "kind": "scalarwaze-spooky-precognitive-merge",
            "version": "1.0.0",
            "updatedAt": datetime.now(timezone.utc).isoformat(),
            "honesty": PRECOG_HONESTY,
            "usePrecognition": self.use_precognition,
            "noncesTested": self.nonces_tested,
            "consciousness": round(self.consciousness, 6),
            "sharesFound": dict(self.shares_found),
            "precognitive": (
                self.precog.state(max(0.1, self.consciousness))
                if self.precog
                else None
            ),
            "rails": [
                "Spooky arctan(2) EPR pairs → precognitive lookahead queue",
                "mining.notify job change → null path segment (queue reset)",
                "Desktop worker hashes RandomX + Keccak + Blake2b",
                "PoW odds per nonce unchanged",
            ],
        }
        ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
        ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        if self.precog:
            self.precog.write_artifact(max(0.1, self.consciousness))


def spooky_pools(desktop_ip: str, worker_name: str = "ios_miner") -> List[Dict[str, Any]]:
    """Pool table from spooky precognitive merge miner spec."""
    return [
        {
            "name": "Monero (p2pool)",
            "host": desktop_ip,
            "port": 3333,
            "algo": "randomx",
            "protocol": "monero",
            "worker": worker_name,
        },
        {
            "name": "Keccak (test)",
            "host": "45.32.65.138",
            "port": 3333,
            "algo": "keccak",
            "protocol": "bitcoin",
            "worker": worker_name,
        },
        {
            "name": "Blake2b (test)",
            "host": "57.129.130.178",
            "port": 5555,
            "algo": "blake2b",
            "protocol": "bitcoin",
            "worker": worker_name,
        },
    ]


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Spooky precognitive merge miner — ScalarWaze + clairvoyant nonce jump"
    )
    parser.add_argument("--mode", choices=("miner", "worker", "both"), default="miner")
    parser.add_argument("--wallet", default=os.environ.get("SCALARWAZE_WALLET", DEFAULT_WALLET))
    parser.add_argument(
        "--desktop-ip",
        default=os.environ.get("SCALARWAZE_DESKTOP_IP", DEFAULT_DESKTOP_IP),
    )
    parser.add_argument(
        "--worker-host",
        default=os.environ.get("SCALARWAZE_WORKER_HOST", None),
    )
    parser.add_argument(
        "--worker-port",
        type=int,
        default=int(os.environ.get("SCALARWAZE_WORKER_PORT", str(DEFAULT_WORKER_PORT))),
    )
    parser.add_argument("--worker-name", default="ios_miner")
    parser.add_argument("--batch-size", type=int, default=10)
    parser.add_argument("--no-conscious", action="store_true")
    parser.add_argument("--no-precognition", action="store_true")
    parser.add_argument("--precog-lookahead", type=int, default=PRECOG_LOOKAHEAD)
    parser.add_argument("--monero-only", action="store_true")
    parser.add_argument("--seconds", type=float, default=0.0, help="0 = run until interrupt")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    worker_host = args.worker_host or args.desktop_ip

    if args.mode == "worker":
        run_worker(port=args.worker_port)
        return 0

    if args.mode == "both":
        threading.Thread(target=run_worker, args=("0.0.0.0", args.worker_port), daemon=True).start()
        time.sleep(1.0)
        worker_host = "127.0.0.1"

    print("=" * 60)
    print("SPOOKY PRECOGNITIVE MERGE MINER")
    print("ScalarWaze + clairvoyant nonce jump (honest orchestration)")
    print("=" * 60)
    print(f"Worker:        {worker_host}:{args.worker_port}")
    print(f"Wallet:        {args.wallet[:20]}…")
    print(f"Precognition:  {not args.no_precognition}  lookahead={args.precog_lookahead}")
    print(f"Desktop IP:    {args.desktop_ip}")
    print("")

    pool_defs = spooky_pools(args.desktop_ip, args.worker_name)
    if args.monero_only:
        pool_defs = [p for p in pool_defs if p.get("algo") == "randomx"]

    bindings: List[PoolBinding] = []
    for pool in pool_defs:
        binding = connect_pool(args.wallet, pool)
        if binding:
            print(f"Connected: {pool['name']} ({pool['algo']})")
            bindings.append(binding)

    if not bindings:
        print("No pools connected.")
        return 1

    time.sleep(2.0)
    from scripts.scalarwaze_stratum import MoneroStratumClient

    authorized: List[PoolBinding] = []
    for binding in bindings:
        client = binding.client
        if isinstance(client, MoneroStratumClient):
            binding.authorized = client.wait_authorized(timeout=10.0)
        else:
            time.sleep(1.0)
            binding.authorized = bool(client.authorized)
        if binding.authorized:
            authorized.append(binding)
            print(f"Authorized: {binding.name}")

    if not authorized:
        for b in bindings:
            b.client.stop()
        print("No authorized pools.")
        return 1

    worker: Any = MergeWorkerClient(worker_host, args.worker_port, batch_size=args.batch_size)
    try:
        test = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        test.settimeout(2.0)
        test.connect((worker_host, args.worker_port))
        test.close()
        print("Worker reachable")
    except OSError:
        print("Worker unreachable — local simulated hashing (test only)")
        worker = SimulatedMergeWorker()
        worker.batch_size = args.batch_size

    miner = SpookyPrecognitiveMiner(
        authorized,
        worker,
        conscious=not args.no_conscious,
        batch_size=args.batch_size,
        use_precognition=not args.no_precognition,
        precog_lookahead=args.precog_lookahead,
    )

    deadline = time.time() + args.seconds if args.seconds > 0 else None

    def _stop_at_deadline() -> None:
        if deadline and time.time() >= deadline:
            miner.stop()

    try:
        if deadline:
            threading.Thread(
                target=lambda: (time.sleep(max(0, deadline - time.time())), miner.stop()),
                daemon=True,
            ).start()
        miner.mine()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        miner.stop()
        miner._write_artifact()
        if args.json and ARTIFACT.exists():
            print(ARTIFACT.read_text())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
