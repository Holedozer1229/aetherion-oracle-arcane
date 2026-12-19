#!/usr/bin/env python3
"""
ScalarWaze real Monero miner — iOS orchestrator + desktop RandomX worker.

Connects to a Monero pool via stratum, guides nonce stepping with ScalarWaze
consciousness (POC on hashrate telemetry), and offloads RandomX hashing to a
desktop worker running ``scalarwaze_randomx_worker.py``.

Authorization fix: wallet-only login (no worker suffix) by default.

Usage:
  # Desktop worker (requires a compatible RandomX binding; the PyPI native
  # extension currently fails to link with MSVC on Windows):
  pip install randomx
  python3 scripts/scalarwaze_randomx_worker.py --port 9999

  # iOS / orchestrator:
  python3 scripts/scalarwaze_monero_miner_ios.py \\
    --wallet YOUR_WALLET --pool pool.supportxmr.com --worker-host 192.168.1.100

Environment variables (override CLI defaults):
  SCALARWAZE_WALLET, SCALARWAZE_POOL_HOST, SCALARWAZE_POOL_PORT,
  SCALARWAZE_WORKER_HOST, SCALARWAZE_WORKER_PORT
"""

from __future__ import annotations

import argparse
import json
import os
import random
import socket
import struct
import sys
import time
from collections import deque
from pathlib import Path
from typing import Any, Deque, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_poc import compute_poc, in_poc_goldilocks
from scripts.scalarwaze_stratum import MoneroStratumClient, meets_target

NONCE_OFFSET = 39


class WorkerClient:
    """TCP client for desktop RandomX worker."""

    def __init__(self, host: str, port: int, timeout: float = 30.0) -> None:
        self.host = host
        self.port = port
        self.timeout = timeout
        self.last_real_randomx: Optional[bool] = None
        self._warned_non_randomx = False

    def hash_blob(
        self,
        blob: str,
        nonce: int,
        seed_hash: str = "",
        height: int = 0,
    ) -> Optional[str]:
        request = {
            "blob": blob,
            "nonce": nonce,
            "seed_hash": seed_hash,
            "height": height,
        }
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.settimeout(self.timeout)
            sock.connect((self.host, self.port))
            sock.sendall((json.dumps(request) + "\n").encode("utf-8"))
            data = sock.recv(65536)
            sock.close()
            response = json.loads(data.decode("utf-8").strip())
            if not response.get("ok"):
                print(f"Worker error: {response.get('error')}")
                return None
            self.last_real_randomx = bool(response.get("real_randomx", False))
            if not self.last_real_randomx:
                if not self._warned_non_randomx:
                    print("Worker returned a non-RandomX fallback; refusing pool submission.")
                    self._warned_non_randomx = True
                return None
            return str(response["hash"])
        except Exception as exc:
            print(f"Worker connection error: {exc}")
            return None


class ScalarWazeMoneroMiner:
    def __init__(
        self,
        client: MoneroStratumClient,
        worker: WorkerClient,
        conscious: bool = True,
        signal: str = "poc",
    ) -> None:
        self.client = client
        self.worker = worker
        self.conscious = conscious
        self.signal = signal
        self.current_job: Optional[Dict[str, Any]] = None
        self.nonce = random.randint(0, 2**32 - 1)
        self.running = False
        self.shares_found = 0
        self.shares_submitted = 0
        self.telemetry: Deque[Dict[str, float]] = deque(maxlen=20)
        self.consciousness = 0.0
        self.start_time = 0.0
        self.nonces_tested = 0
        self.hashrate_window: Deque[float] = deque(maxlen=10)
        self._last_hash_time = 0.0

        client.set_job_callback(self.on_new_job)

    def on_new_job(self, job: Dict[str, Any]) -> None:
        self.current_job = job
        self.nonce = random.randint(0, 2**32 - 1)
        print(f"New job: {job.get('job_id')} target={job.get('target')}")

    def _update_consciousness(self) -> None:
        if len(self.telemetry) < 7:
            self.consciousness = 0.0
            return
        if self.signal == "poc":
            self.consciousness = compute_poc(list(self.telemetry))
            if not in_poc_goldilocks(self.consciousness):
                self.consciousness *= 0.5
            return
        # IIT-style rank-1 Φ on raw hashrate floats
        hist = [t["hashrate"] for t in list(self.telemetry)[-7:]]
        h_min, h_max = min(hist), max(hist)
        if h_max - h_min < 1e-9:
            self.consciousness = 0.0
            return
        import math

        from scripts.scalarwaze_poc import ORIENTED_FANO_SKEW

        h = [(x - h_min) / (h_max - h_min) for x in hist]
        T = [[h[i] * h[j] for j in range(7)] for i in range(7)]
        S = ORIENTED_FANO_SKEW.tolist()
        norm_s = math.sqrt(sum(sum(x * x for x in row) for row in S))
        ts = [
            [sum(T[i][k] * S[k][j] for k in range(7)) for j in range(7)] for i in range(7)
        ]
        st = [
            [sum(S[i][k] * T[k][j] for k in range(7)) for j in range(7)] for i in range(7)
        ]
        c = [[ts[i][j] - st[i][j] for j in range(7)] for i in range(7)]
        norm_c = math.sqrt(sum(sum(x * x for x in row) for row in c))
        norm_t = math.sqrt(sum(sum(x * x for x in row) for row in T))
        self.consciousness = min(1.0, norm_c / (norm_t * norm_s + 1e-9))

    def _next_nonce(self) -> int:
        if not self.conscious:
            step = random.randint(1, 100)
        elif self.consciousness > 0.3:
            step = max(1, int(50 * (1 - self.consciousness)) + 1)
            step += random.randint(-10, 10)
            step = max(1, step)
        else:
            step = random.randint(100, 1000)
        self.nonce = (self.nonce + step) % (2**32)
        return self.nonce

    def _record_hashrate(self) -> None:
        now = time.time()
        if self._last_hash_time > 0:
            dt = now - self._last_hash_time
            if dt > 0:
                self.hashrate_window.append(1.0 / dt)
                rate = sum(self.hashrate_window) / len(self.hashrate_window)
                self.telemetry.append({"hashrate": rate})
        self._last_hash_time = now

    def mine(self) -> None:
        self.running = True
        self.start_time = time.time()
        print("ScalarWaze Monero miner started.")
        while self.running:
            job = self.current_job
            if not job or not self.client.authorized:
                time.sleep(0.1)
                continue

            nonce = self._next_nonce()
            nonce_hex = struct.pack("<I", nonce).hex()

            hash_hex = self.worker.hash_blob(
                blob=str(job["blob"]),
                nonce=nonce,
                seed_hash=str(job.get("seed_hash", "") or ""),
                height=int(job.get("height", 0) or 0),
            )
            if hash_hex is None:
                time.sleep(0.5)
                continue

            self._record_hashrate()
            self.nonces_tested += 1

            if self.nonces_tested % 100 == 0:
                self._update_consciousness()

            target = str(job.get("target") or self.client.target)
            if meets_target(hash_hex, target):
                ok = self.client.submit_share(
                    job_id=str(job["job_id"]),
                    nonce_hex=nonce_hex,
                    result_hex=hash_hex,
                )
                if ok is not None:
                    self.shares_submitted += 1
                    response = self.client.wait_submit_response(ok)
                    if response["accepted"]:
                        self.shares_found += 1
                        print(
                            f"Share accepted nonce={nonce_hex} "
                            f"consciousness={self.consciousness:.3f}"
                        )
                    else:
                        print(f"Share rejected nonce={nonce_hex}: {response['reason']}")

            if self.nonces_tested % 1000 == 0:
                elapsed = max(time.time() - self.start_time, 1e-9)
                speed = self.nonces_tested / elapsed
                rx = self.worker.last_real_randomx
                print(
                    f"Status: {self.nonces_tested} nonces, {self.shares_found} shares, "
                    f"speed={speed:.1f} N/s, consciousness={self.consciousness:.3f}, "
                    f"randomx={rx}"
                )

    def stop(self) -> None:
        self.running = False


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze Monero miner (iOS + worker)")
    parser.add_argument("--wallet", default=os.environ.get("SCALARWAZE_WALLET", ""))
    parser.add_argument(
        "--pool",
        default=os.environ.get("SCALARWAZE_POOL_HOST", "pool.supportxmr.com"),
    )
    parser.add_argument(
        "--pool-port",
        type=int,
        default=int(os.environ.get("SCALARWAZE_POOL_PORT", "3333")),
    )
    parser.add_argument(
        "--worker-host",
        default=os.environ.get("SCALARWAZE_WORKER_HOST", "127.0.0.1"),
    )
    parser.add_argument(
        "--worker-port",
        type=int,
        default=int(os.environ.get("SCALARWAZE_WORKER_PORT", "9999")),
    )
    parser.add_argument(
        "--worker-name",
        default="",
        help="Optional pool worker suffix (most pools: leave empty)",
    )
    parser.add_argument("--no-conscious", action="store_true")
    parser.add_argument("--signal", choices=("poc", "phi"), default="poc")
    parser.add_argument("--auth-timeout", type=float, default=15.0)
    args = parser.parse_args(argv)

    if not args.wallet:
        print("Error: set --wallet or SCALARWAZE_WALLET", file=sys.stderr)
        return 1

    print("=" * 60)
    print("SCALAR WAZE MONERO MINER (orchestrator + desktop worker)")
    print(f"Pool:     {args.pool}:{args.pool_port}")
    print(f"Worker:   {args.worker_host}:{args.worker_port}")
    print(f"Wallet:   {args.wallet[:16]}...")
    print(f"Worker suffix: {args.worker_name or '(none — wallet only)'}")
    print(f"Consciousness: {'OFF' if args.no_conscious else 'ON'} signal={args.signal}")
    print("=" * 60)

    client = MoneroStratumClient(
        host=args.pool,
        port=args.pool_port,
        wallet=args.wallet,
        worker=args.worker_name,
        password="x",
    )
    try:
        client.connect()
        print("Connected to pool")
    except Exception as exc:
        print(f"Pool connection failed: {exc}")
        return 1

    if not client.wait_authorized(timeout=args.auth_timeout):
        print("Authorization failed.")
        if client.last_error:
            print(f"Pool error: {client.last_error}")
        print("Try wallet-only login, another pool (e.g. xmrpool.eu:3333), or p2pool.")
        client.stop()
        return 1

    worker = WorkerClient(args.worker_host, args.worker_port)
    miner = ScalarWazeMoneroMiner(
        client,
        worker,
        conscious=not args.no_conscious,
        signal=args.signal,
    )
    try:
        miner.mine()
    except KeyboardInterrupt:
        print("\nMining stopped.")
    finally:
        miner.stop()
        client.stop()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
