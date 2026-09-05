#!/usr/bin/env python3
"""
ScalarWaze MERGE MINER — RandomX (Monero) + Keccak (SHA-3) + Blake2b.

Orchestrates multiple pool connections and offloads hashing to a desktop
``scalarwaze_merge_worker.py`` instance. Monero / p2pool pools use the
CryptoNote stratum dialect (login / job / submit). Keccak and Blake2b pools
use classic Bitcoin-style stratum when configured with ``protocol: bitcoin``.

Consciousness uses ScalarWaze POC on hashrate telemetry (rank-1 T × Fano S).

Usage:
  # Desktop worker:
  pip install randomx
  python3 scripts/scalarwaze_merge_worker.py --port 9999

  # Orchestrator (miner mode):
  python3 scripts/scalarwaze_merge_miner.py --mode miner \\
    --worker-host 192.168.1.100 --wallet YOUR_WALLET

  # Desktop both (worker + miner):
  python3 scripts/scalarwaze_merge_miner.py --mode both

Environment:
  SCALARWAZE_WALLET, SCALARWAZE_WORKER_HOST, SCALARWAZE_WORKER_PORT,
  SCALARWAZE_DESKTOP_IP (default pool host for p2pool on LAN)
"""

from __future__ import annotations

import argparse
import json
import os
import random
import socket
import struct
import sys
import threading
import time
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Deque, Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_merge_worker import hash_batch
from scripts.scalarwaze_poc import compute_poc, in_poc_goldilocks
from scripts.scalarwaze_stratum import MoneroStratumClient, meets_target
from scripts.scalarwaze_chipset_advanced import ChipsetAdvancedSearcher, ADVANCED_MODES

MERGE_ARTIFACT = ROOT / "public/treasure/scalarwaze-merge.json"

MAX_NONCE = 2**32 - 1
DEFAULT_WALLET = (
    "47CWEnVq9pXMVaeq2Hig8aTFhkwfKsQi3UsnoEA8g2TdTSgLovCG9PJF8bWmuyab8E321p8YjsUkFPYRN5SW6jiD54W6g6y"
)

JobCallback = Callable[[Dict[str, Any]], None]


# ---------------------------------------------------------------------------
# Bitcoin-style stratum (Keccak / Blake2b altcoin pools)
# ---------------------------------------------------------------------------
class BitcoinStratumClient:
    """Classic mining.notify stratum for SHA-family altcoin pools."""

    def __init__(
        self,
        host: str,
        port: int,
        wallet: str,
        worker: str = "",
        password: str = "x",
        agent: str = "scalarwaze-merge/1.0",
        debug: bool = False,
    ) -> None:
        self.host = host
        self.port = port
        self.wallet = wallet
        self.worker = worker
        self.password = password
        self.agent = agent
        self.debug = debug

        self.sock: Optional[socket.socket] = None
        self.running = False
        self.authorized = False
        self.difficulty = 1.0
        self.job: Optional[Dict[str, Any]] = None
        self.submit_counter = 0
        self._job_callback: Optional[JobCallback] = None
        self._lock = threading.Lock()
        self.extranonce = ""
        self.extranonce_size = 4

    def set_job_callback(self, callback: JobCallback) -> None:
        self._job_callback = callback

    def connect(self, timeout: float = 10.0) -> None:
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self.sock.settimeout(timeout)
        self.sock.connect((self.host, self.port))
        self.running = True
        threading.Thread(target=self._listen, daemon=True).start()
        self._subscribe()

    def _subscribe(self) -> None:
        msg = {"id": 1, "method": "mining.subscribe", "params": [self.agent]}
        self._send(msg)

    def authorize(self) -> None:
        user = self.wallet
        if self.worker:
            user += "." + self.worker
        msg = {"id": 2, "method": "mining.authorize", "params": [user, self.password]}
        self._send(msg)

    def _send(self, msg: Dict[str, Any]) -> None:
        with self._lock:
            if not self.sock:
                return
            try:
                self.sock.sendall((json.dumps(msg) + "\n").encode("utf-8"))
            except OSError:
                pass

    def _listen(self) -> None:
        buffer = b""
        assert self.sock is not None
        self.sock.settimeout(None)
        while self.running:
            try:
                data = self.sock.recv(4096)
                if not data:
                    break
                buffer += data
                while b"\n" in buffer:
                    line, buffer = buffer.split(b"\n", 1)
                    if not line.strip():
                        continue
                    self._handle_message(json.loads(line.decode("utf-8")))
            except (OSError, json.JSONDecodeError):
                break
        self.running = False

    def _handle_message(self, msg: Dict[str, Any]) -> None:
        method = msg.get("method")
        params = msg.get("params", [])
        msg_id = msg.get("id")

        if method == "mining.notify" and len(params) >= 9:
            job = {
                "job_id": params[0],
                "prev_hash": params[1],
                "coinbase1": params[2],
                "coinbase2": params[3],
                "merkle_branch": params[4],
                "version": params[5],
                "nbits": params[6],
                "ntime": params[7],
                "clean_job": params[8],
            }
            self.job = job
            if self._job_callback:
                self._job_callback(job)

        elif method == "mining.set_difficulty" and params:
            self.difficulty = float(params[0])

        elif method == "mining.set_extranonce" and len(params) >= 2:
            self.extranonce = str(params[0])
            self.extranonce_size = int(params[1])

        elif msg_id == 1 and msg.get("result"):
            result = msg["result"]
            if isinstance(result, list) and len(result) >= 3:
                self.extranonce = str(result[1])
                self.extranonce_size = int(result[2])
            self.authorize()

        elif msg_id == 2:
            self.authorized = bool(msg.get("result", False))

    def submit_share(self, nonce_hex: str, ntime: str) -> bool:
        if not self.authorized or not self.job:
            return False
        user = self.wallet
        if self.worker:
            user += "." + self.worker
        msg = {
            "id": self.submit_counter,
            "method": "mining.submit",
            "params": [user, self.job["job_id"], "00000000", ntime, nonce_hex],
        }
        self.submit_counter += 1
        self._send(msg)
        return True

    def share_target_int(self) -> int:
        diff = max(self.difficulty, 1e-9)
        return int(2**256 // diff)

    def stop(self) -> None:
        self.running = False
        if self.sock:
            try:
                self.sock.close()
            except OSError:
                pass
            self.sock = None


# ---------------------------------------------------------------------------
# Pool binding
# ---------------------------------------------------------------------------
@dataclass
class PoolBinding:
    name: str
    algo: str
    protocol: str
    client: Any
    connected: bool = False
    authorized: bool = False


def default_pools(desktop_ip: str) -> List[Dict[str, Any]]:
    return [
        {
            "name": "Monero (p2pool / LAN)",
            "host": desktop_ip,
            "port": 3333,
            "algo": "randomx",
            "protocol": "monero",
            "worker": "",
        },
        {
            "name": "Keccak (SHA-3) placeholder",
            "host": "45.32.65.138",
            "port": 3333,
            "algo": "keccak",
            "protocol": "bitcoin",
            "worker": "",
        },
        {
            "name": "Blake2b placeholder",
            "host": "57.129.130.178",
            "port": 5555,
            "algo": "blake2b",
            "protocol": "bitcoin",
            "worker": "",
        },
    ]


def connect_pool(wallet: str, pool: Dict[str, Any], debug: bool) -> Optional[PoolBinding]:
    protocol = str(pool.get("protocol", "monero"))
    algo = str(pool["algo"])
    name = str(pool["name"])
    worker = str(pool.get("worker", "") or "")

    if protocol == "monero":
        client = MoneroStratumClient(
            host=str(pool["host"]),
            port=int(pool["port"]),
            wallet=wallet,
            worker=worker,
            password="x",
            debug=debug,
        )
    else:
        client = BitcoinStratumClient(
            host=str(pool["host"]),
            port=int(pool["port"]),
            wallet=wallet,
            worker=worker,
            debug=debug,
        )

    try:
        client.connect()
        return PoolBinding(name=name, algo=algo, protocol=protocol, client=client, connected=True)
    except OSError as exc:
        print(f"Failed to connect to {name}: {exc}")
        return None


# ---------------------------------------------------------------------------
# Worker RPC
# ---------------------------------------------------------------------------
class MergeWorkerClient:
    def __init__(self, host: str, port: int, batch_size: int = 10, timeout: float = 30.0) -> None:
        self.host = host
        self.port = port
        self.batch_size = batch_size
        self.timeout = timeout

    def get_all_hashes(
        self,
        nonces: List[int],
        algos: List[str],
        randomx_ctx: Dict[str, Any],
        generic_ctx: Dict[str, Any],
    ) -> Optional[Dict[str, List[str]]]:
        request = {
            "nonces": nonces,
            "algos": algos,
            "randomx": randomx_ctx,
            "generic": generic_ctx,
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
            return response["hashes"]
        except Exception as exc:
            print(f"Worker connection error: {exc}")
            return None


class SimulatedMergeWorker:
    """Local fallback when desktop worker is unreachable (testing only)."""

    batch_size = 10

    def get_all_hashes(
        self,
        nonces: List[int],
        algos: List[str],
        randomx_ctx: Dict[str, Any],
        generic_ctx: Dict[str, Any],
    ) -> Optional[Dict[str, List[str]]]:
        response = hash_batch(
            {
                "nonces": nonces,
                "algos": algos,
                "randomx": randomx_ctx,
                "generic": generic_ctx,
            }
        )
        if not response.get("ok"):
            return None
        return response["hashes"]


# ---------------------------------------------------------------------------
# Merge miner
# ---------------------------------------------------------------------------
class MultiPoolMiner:
    def __init__(
        self,
        pools: List[PoolBinding],
        worker: Any,
        conscious: bool = True,
        batch_size: int = 10,
        status_interval: int = 5000,
    ) -> None:
        self.pools = pools
        self.worker = worker
        self.conscious = conscious
        self.batch_size = batch_size
        self.status_interval = status_interval

        self.jobs: Dict[str, Dict[str, Any]] = {}
        self.nonce = random.randint(0, MAX_NONCE)
        self.running = False
        self.shares_found: Dict[str, int] = {p.name: 0 for p in pools}
        self.telemetry: Deque[Dict[str, float]] = deque(maxlen=20)
        self.consciousness = 0.0
        self.phi_history: Deque[float] = deque(maxlen=50)
        self.prediction_nonce = -1
        self.start_time = 0.0
        self.nonces_tested = 0
        self.shares_since_last = 0
        self._last_hash_time = 0.0
        self._hashrate_window: Deque[float] = deque(maxlen=10)
        self._chipset_searcher: Optional[ChipsetAdvancedSearcher] = None
        self._advanced_modes = list(ADVANCED_MODES)

        for pool in pools:
            pool.client.set_job_callback(lambda job, p=pool: self.on_new_job(p, job))

    def on_new_job(self, pool: PoolBinding, job: Dict[str, Any]) -> None:
        self.jobs[pool.name] = job

    def _update_consciousness(self) -> None:
        if len(self.telemetry) < 7:
            self.consciousness = 0.0
            return
        self.consciousness = compute_poc(list(self.telemetry))
        if not in_poc_goldilocks(self.consciousness):
            self.consciousness *= 0.5
        self.phi_history.append(self.consciousness)
        if len(self.phi_history) >= 10:
            xs = list(range(len(self.phi_history)))
            ys = list(self.phi_history)
            n = len(xs)
            mean_x = sum(xs) / n
            mean_y = sum(ys) / n
            cov = sum((xs[i] - mean_x) * (ys[i] - mean_y) for i in range(n))
            var = sum((x - mean_x) ** 2 for x in xs)
            slope = cov / var if var > 0 else 0.0
            if slope > 0:
                delta = (0.8 - ys[-1]) / slope
                self.prediction_nonce = max(0, int(delta * 10))
            else:
                self.prediction_nonce = -1

    def _chipset_blob(self) -> Tuple[str, int]:
        for pool in self.pools:
            job = self.jobs.get(pool.name)
            if not job:
                continue
            if job.get("blob"):
                return str(job["blob"]), int(job.get("height", 0) or 0)
            if job.get("prev_hash"):
                return str(job["prev_hash"]), 0
        return "merge-miner", 0

    def _next_nonce_batch(self) -> List[int]:
        if self.conscious and self._chipset_searcher is None:
            self._chipset_searcher = ChipsetAdvancedSearcher(seed=53, modes=self._advanced_modes)

        if self._chipset_searcher:
            blob, height = self._chipset_blob()
            poc = max(0.1, self.consciousness) if self.consciousness > 0 else 0.53
            nonces: List[int] = []
            while len(nonces) < self.batch_size:
                nonces.extend(
                    self._chipset_searcher.nonces_to_try(blob, height=height, poc=poc)
                )
            return nonces[: self.batch_size]

        nonces: List[int] = []
        for _ in range(self.batch_size):
            if not self.conscious:
                step = random.randint(1, 100)
            elif self.consciousness > 0.3:
                step = max(1, int(50 * (1 - self.consciousness)) + 1)
                step += random.randint(-10, 10)
                step = max(1, step)
            else:
                step = random.randint(100, 1000)
            if self.shares_since_last > 0:
                step = max(1, int(step * 0.8))
            self.nonce = (self.nonce + step) % MAX_NONCE
            nonces.append(self.nonce)
        return nonces

    def _record_hashrate(self, batch_len: int) -> None:
        now = time.time()
        if self._last_hash_time > 0 and batch_len > 0:
            dt = now - self._last_hash_time
            if dt > 0:
                rate = batch_len / dt
                self._hashrate_window.append(rate)
                avg = sum(self._hashrate_window) / len(self._hashrate_window)
                self.telemetry.append({"hashrate": avg})
        self._last_hash_time = now

    def _randomx_ctx(self) -> Dict[str, Any]:
        for pool in self.pools:
            if pool.algo != "randomx":
                continue
            job = self.jobs.get(pool.name)
            if job and job.get("blob"):
                return {
                    "blob": str(job["blob"]),
                    "seed_hash": str(job.get("seed_hash", "") or ""),
                    "height": int(job.get("height", 0) or 0),
                }
        return {"blob": "00" * 80}

    def _generic_ctx(self) -> Dict[str, Any]:
        for pool in self.pools:
            if pool.protocol != "bitcoin":
                continue
            job = self.jobs.get(pool.name)
            if job and job.get("prev_hash"):
                return {
                    "prev_hash": str(job["prev_hash"]),
                    "ntime": str(job.get("ntime", "0")),
                }
        return {"prev_hash": "0" * 64, "ntime": "0"}

    def _write_artifact(self) -> None:
        elapsed = max(time.time() - self.start_time, 1e-9)
        total_shares = sum(self.shares_found.values())
        MERGE_ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
        report = {
            "kind": "scalarwaze-merge",
            "version": "1.0.0",
            "updatedAt": datetime.now(timezone.utc).isoformat(),
            "honesty": (
                "Multi-algo merge miner status. RandomX uses Monero stratum; "
                "Keccak/Blake2b use Bitcoin stratum placeholders."
            ),
            "noncesTested": self.nonces_tested,
            "sharesFound": dict(self.shares_found),
            "consciousness": round(self.consciousness, 6),
            "pocGoldilocks": in_poc_goldilocks(self.consciousness),
            "shareRatePerMin": round(total_shares / elapsed * 60, 4) if elapsed > 0 else 0,
            "algos": list({p.algo for p in self.pools}),
            "pools": [
                {
                    "name": p.name,
                    "algo": p.algo,
                    "protocol": p.protocol,
                    "shares": self.shares_found.get(p.name, 0),
                }
                for p in self.pools
            ],
            "chipsetAdvanced": (
                self._chipset_searcher.status(
                    self._chipset_blob()[0],
                    self._chipset_blob()[1],
                    max(0.1, self.consciousness),
                )
                if self._chipset_searcher
                else None
            ),
        }
        MERGE_ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    def _dashboard(self) -> None:
        elapsed = max(time.time() - self.start_time, 1e-9)
        total_shares = sum(self.shares_found.values())
        rate = total_shares / elapsed * 60.0
        phi_bar = int(self.consciousness * 20)
        bar = "█" * phi_bar + "░" * (20 - phi_bar)
        os.system("clear" if os.name == "posix" else "")
        print("╔" + "═" * 58 + "╗")
        print("║  SCALAR WAZE MERGE MINER DASHBOARD                       ║")
        print("╠" + "═" * 58 + "╣")
        print(f"║  POC (consciousness):   {self.consciousness:.3f}  {bar}  ║")
        print(f"║  Nonces tested:         {self.nonces_tested:>7,}                           ║")
        print(f"║  Total shares found:    {total_shares:>7}                            ║")
        print(f"║  Share rate:            {rate:>7.2f} shares/min                       ║")
        if self.prediction_nonce >= 0:
            print(f"║  Next share predicted:  ~{self.prediction_nonce:>7} nonces from now           ║")
        else:
            print("║  Next share predicted:  trending downward                     ║")
        print("╠" + "═" * 58 + "╣")
        for pool in self.pools:
            shares = self.shares_found.get(pool.name, 0)
            print(f"║  {pool.algo:8} {pool.name[:18]:18} : {shares:>6} shares        ║")
        print("╚" + "═" * 58 + "╝")

    def _check_monero_shares(
        self,
        pool: PoolBinding,
        nonces: List[int],
        hashes: List[str],
    ) -> None:
        job = self.jobs.get(pool.name)
        if not job:
            return
        target = str(job.get("target") or getattr(pool.client, "target", "ffffffff"))
        job_id = str(job["job_id"])
        for nonce, hash_hex in zip(nonces, hashes):
            if meets_target(hash_hex, target):
                nonce_hex = struct.pack("<I", nonce).hex()
                if pool.client.submit_share(job_id, nonce_hex, hash_hex) is not None:
                    self.shares_found[pool.name] += 1
                    self.shares_since_last += 1

    def _check_bitcoin_shares(
        self,
        pool: PoolBinding,
        nonces: List[int],
        hashes: List[str],
    ) -> None:
        job = self.jobs.get(pool.name)
        client: BitcoinStratumClient = pool.client
        if not job:
            return
        target = client.share_target_int()
        ntime = str(job.get("ntime", "0"))
        for nonce, hash_hex in zip(nonces, hashes):
            if int(hash_hex, 16) < target:
                nonce_hex = f"{nonce:08x}"
                if client.submit_share(nonce_hex, ntime):
                    self.shares_found[pool.name] += 1
                    self.shares_since_last += 1

    def mine(self) -> None:
        self.running = True
        self.start_time = time.time()
        print("Starting ScalarWaze merge miner...")
        deadline = time.time() + 30.0
        while not any(self.jobs.values()) and self.running and time.time() < deadline:
            time.sleep(0.1)

        algos = list(dict.fromkeys(p.algo for p in self.pools))

        while self.running:
            if not any(self.jobs.values()):
                time.sleep(0.1)
                continue

            nonces = self._next_nonce_batch()
            hashes_dict = self.worker.get_all_hashes(
                nonces,
                algos,
                randomx_ctx=self._randomx_ctx(),
                generic_ctx=self._generic_ctx(),
            )
            if hashes_dict is None:
                time.sleep(0.5)
                continue

            for pool in self.pools:
                algo_hashes = hashes_dict.get(pool.algo)
                if not algo_hashes:
                    continue
                if pool.protocol == "monero":
                    self._check_monero_shares(pool, nonces, algo_hashes)
                else:
                    self._check_bitcoin_shares(pool, nonces, algo_hashes)

            self._record_hashrate(len(nonces))
            self.nonces_tested += len(nonces)
            if self.nonces_tested % 500 == 0:
                self._update_consciousness()
            self.shares_since_last = 0

            if self.nonces_tested % self.status_interval == 0:
                self._dashboard()
                self._write_artifact()

    def stop(self) -> None:
        self.running = False
        for pool in self.pools:
            pool.client.stop()


def run_worker(host: str = "0.0.0.0", port: int = 9999) -> None:
    from scripts.scalarwaze_merge_worker import serve

    serve(host, port)


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze merge miner (multi-algo)")
    parser.add_argument("--mode", choices=("miner", "worker", "both"), default="miner")
    parser.add_argument("--wallet", default=os.environ.get("SCALARWAZE_WALLET", DEFAULT_WALLET))
    parser.add_argument(
        "--desktop-ip",
        default=os.environ.get("SCALARWAZE_DESKTOP_IP", "192.168.1.100"),
        help="LAN IP for p2pool / desktop worker",
    )
    parser.add_argument(
        "--worker-host",
        default=os.environ.get("SCALARWAZE_WORKER_HOST", None),
    )
    parser.add_argument(
        "--worker-port",
        type=int,
        default=int(os.environ.get("SCALARWAZE_WORKER_PORT", "9999")),
    )
    parser.add_argument("--batch-size", type=int, default=10)
    parser.add_argument("--no-conscious", action="store_true")
    parser.add_argument("--pools-json", default="", help="JSON file overriding default POOLS")
    parser.add_argument("--debug-pool", action="store_true")
    parser.add_argument("--monero-only", action="store_true", help="Connect only to Monero pool")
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
    print("SCALAR WAZE – MERGE MINER")
    print("Algorithms: RandomX (Monero), Keccak, Blake2b")
    print(f"Worker:   {worker_host}:{args.worker_port}")
    print(f"Wallet:   {args.wallet[:16]}...")
    print("=" * 60)

    if args.pools_json:
        with open(args.pools_json, encoding="utf-8") as fh:
            pool_defs = json.load(fh)
    else:
        pool_defs = default_pools(args.desktop_ip)
    if args.monero_only:
        pool_defs = [p for p in pool_defs if p.get("algo") == "randomx"]

    bindings: List[PoolBinding] = []
    for pool in pool_defs:
        binding = connect_pool(args.wallet, pool, debug=args.debug_pool)
        if binding:
            print(f"Connected to {pool['name']} ({pool['algo']})")
            bindings.append(binding)

    if not bindings:
        print("No pools connected. Exiting.")
        return 1

    time.sleep(2.0)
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
        else:
            print(f"Not authorized: {binding.name}")

    if not authorized:
        print("No authorized pools. Exiting.")
        for b in bindings:
            b.client.stop()
        return 1

    worker: Any = MergeWorkerClient(worker_host, args.worker_port, batch_size=args.batch_size)
    try:
        test_sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        test_sock.settimeout(2.0)
        test_sock.connect((worker_host, args.worker_port))
        test_sock.close()
        print("Worker reachable")
    except OSError:
        print("Worker not reachable — using local simulated hashing (testing only).")
        worker = SimulatedMergeWorker()
        worker.batch_size = args.batch_size

    miner = MultiPoolMiner(
        authorized,
        worker,
        conscious=not args.no_conscious,
        batch_size=args.batch_size,
    )
    try:
        miner.mine()
    except KeyboardInterrupt:
        print("\nMining stopped.")
    finally:
        miner.stop()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
