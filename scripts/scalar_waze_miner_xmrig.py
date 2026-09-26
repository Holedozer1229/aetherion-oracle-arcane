#!/usr/bin/env python3
"""
ScalarWaze Miner – XMRig Integration (Scalar Waze v1.1 §3.3 / Phase 1).

Extends consciousness-guided mining to control a real XMRig instance via its HTTP
API when available. Falls back to simulated telemetry when XMRig is unreachable.

Honesty: simulation mode does not change real RandomX hashrate; API control of
renice/taskset is best-effort on Linux/macOS and logged-only elsewhere.

Usage:
  python3 scripts/scalar_waze_miner_xmrig.py --simulate --benchmark
  python3 scripts/scalar_waze_miner_xmrig.py --xmrig-api --xmrig-port 8080 --duration 60
"""

from __future__ import annotations

import argparse
import json
import os
import random
import sys
import time
from collections import deque
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_poc import compute_poc, in_poc_goldilocks

try:
    import requests
except ImportError:
    requests = None  # type: ignore[assignment]

FANO_LINES = ((0, 1, 3), (1, 2, 4), (2, 3, 5), (3, 4, 6), (4, 5, 0), (5, 6, 1), (6, 0, 2))
FANO_POINTS = 7


class IITv7Engine:
    def __init__(self, near_zero_threshold: float = 1e-6) -> None:
        self.threshold = near_zero_threshold

    def _compute_fano_raw(self, T: np.ndarray) -> tuple[float, Optional[str]]:
        try:
            U, _, _ = np.linalg.svd(T, full_matrices=False)
        except np.linalg.LinAlgError:
            return 0.0, "svd_failed"
        n_modes = min(FANO_POINTS, U.shape[1])
        if n_modes < 2:
            return 0.0, "n_modes_lt_2"
        M = np.zeros((n_modes, n_modes))
        for i in range(n_modes):
            for j in range(n_modes):
                M[i, j] = float(np.dot(U[:, i], T @ U[:, j]))
        abs_max = np.max(np.abs(M))
        if abs_max < self.threshold:
            return 0.0, "mode_interactions_negligible"
        M_norm = M / abs_max
        total, count = 0.0, 0
        for a, b, c in FANO_LINES:
            if a < n_modes and b < n_modes and c < n_modes:
                total += abs(M_norm[a, b]) * abs(M_norm[b, c]) * abs(M_norm[a, c])
                count += 1
        if count == 0:
            return 0.0, "no_valid_fano_lines"
        return float(total / count), None

    def _compute_nonabelian_raw(self, T: np.ndarray) -> tuple[float, Optional[str]]:
        Tt = T.T
        commutator = T @ Tt - Tt @ T
        comm_norm = float(np.linalg.norm(commutator, "fro"))
        t_norm = float(np.linalg.norm(T, "fro"))
        tt_norm = float(np.linalg.norm(Tt, "fro"))
        denom = t_norm * tt_norm
        if denom < self.threshold:
            return 0.0, "zero_matrix"
        return comm_norm / (2.0 * denom), None

    def compute_phi(self, T: np.ndarray) -> tuple[float, float]:
        fano_raw, _ = self._compute_fano_raw(T)
        nab_raw, _ = self._compute_nonabelian_raw(T)
        return min(1.0, fano_raw), min(1.0, nab_raw)


class XMRigController:
    def __init__(
        self,
        host: str = "127.0.0.1",
        port: int = 8080,
        use_api: bool = False,
        live_control: bool = False,
    ) -> None:
        self.base_url = f"http://{host}:{port}"
        self.use_api = use_api
        self.live_control = live_control
        self.session = requests.Session() if requests is not None else None
        self.last_telemetry: Optional[Dict[int, Dict[str, Any]]] = None
        self.control_log: List[Dict[str, Any]] = []

    def get_telemetry(self) -> Dict[int, Dict[str, Any]]:
        if not self.use_api or self.session is None:
            return self._simulate_telemetry()
        try:
            resp = self.session.get(f"{self.base_url}/2/backends", timeout=2)
            if resp.status_code == 200:
                backends = resp.json()
                telemetry: Dict[int, Dict[str, Any]] = {}
                tid = 0
                for backend in backends if isinstance(backends, list) else []:
                    for thread in backend.get("threads") or []:
                        hr = thread.get("hashrate") or [0]
                        rate = float(hr[0] or 0) if isinstance(hr, list) else float(hr or 0)
                        telemetry[tid] = {
                            "hashrate": rate,
                            "cache_misses": 0,
                            "ipc": float(thread.get("av", 1.0)),
                            "cpu_time": 0.0,
                            "thread_id": tid,
                            "affinity": int(thread.get("affinity", 0) or 0),
                        }
                        tid += 1
                if telemetry:
                    self.last_telemetry = telemetry
                    return telemetry
        except Exception as exc:
            print(f"API connection failed: {exc}", file=sys.stderr)
        return self._simulate_telemetry()

    def _simulate_telemetry(self) -> Dict[int, Dict[str, Any]]:
        telemetry: Dict[int, Dict[str, Any]] = {}
        for i in range(4):
            telemetry[i] = {
                "hashrate": random.uniform(50, 150),
                "cache_misses": random.randint(0, 200),
                "ipc": random.uniform(0.5, 2.0),
                "cpu_time": random.uniform(0, 1000),
                "thread_id": i,
                "affinity": 0,
            }
        self.last_telemetry = telemetry
        return telemetry

    def get_thread_os_pid(self, thread_id: int) -> Optional[int]:
        data = self.last_telemetry or self.get_telemetry()
        if thread_id in data:
            pid = data[thread_id].get("thread_id")
            return int(pid) if pid is not None and int(pid) >= 0 else None
        return None

    def set_affinity(self, thread_id: int, core_mask: int) -> None:
        pid = self.get_thread_os_pid(thread_id)
        entry = {"thread_id": thread_id, "pid": pid, "action": "affinity", "mask": core_mask}
        self.control_log.append(entry)
        if not self.live_control or pid is None:
            return
        if sys.platform.startswith("linux"):
            os.system(f"taskset -p {core_mask} {pid}")

    def set_priority(self, thread_id: int, priority: int) -> None:
        pid = self.get_thread_os_pid(thread_id)
        entry = {"thread_id": thread_id, "pid": pid, "action": "priority", "nice": priority}
        self.control_log.append(entry)
        if not self.live_control or pid is None:
            return
        if sys.platform.startswith("linux") or sys.platform == "darwin":
            os.system(f"renice -n {priority} -p {pid}")


class MiningThread:
    def __init__(
        self,
        thread_id: int,
        base_hashrate: float = 100.0,
        controller: Optional[XMRigController] = None,
    ) -> None:
        self.id = thread_id
        self.base_hashrate = base_hashrate
        self.current_hashrate = base_hashrate
        self.hashes_completed = 0.0
        self.power_consumption = 1.0
        self.history: deque = deque(maxlen=20)
        self.phi_nab = 0.0
        self.phi_fano = 0.0
        self.poc = 0.0
        self.consciousness = 0.0
        self.allocation = 1.0
        self.controller = controller
        self._last_telemetry: Dict[str, Any] = {}

    def update_from_telemetry(self, telemetry: Dict[int, Dict[str, Any]]) -> None:
        if self.id not in telemetry:
            return
        t = telemetry[self.id]
        self.current_hashrate = float(t.get("hashrate", self.base_hashrate))
        self._last_telemetry = t
        self.history.append(
            {
                "hashrate": self.current_hashrate,
                "cache_misses": t.get("cache_misses", 0),
                "ipc": t.get("ipc", 0.0),
                "cpu_time": t.get("cpu_time", 0),
            }
        )

    def compute_consciousness(self, engine: IITv7Engine, signal: str = "poc") -> None:
        if len(self.history) < 7:
            self.phi_nab = 0.0
            self.poc = 0.0
            self.consciousness = 0.0
            return

        if signal == "poc":
            self.poc = compute_poc(list(self.history))
            self.consciousness = self.poc if in_poc_goldilocks(self.poc) else self.poc * 0.5
            return

        features = ["hashrate", "cache_misses", "ipc"]
        data = np.array([[h[f] for f in features] for h in list(self.history)[-7:]])
        T = np.zeros((len(features), len(features)))
        for i in range(len(features) - 1):
            for j in range(len(features)):
                if np.std(data[:-1, i]) < 1e-12 or np.std(data[1:, j]) < 1e-12:
                    corr = 0.0
                else:
                    corr = float(np.corrcoef(data[:-1, i], data[1:, j])[0, 1])
                T[i, j] = max(0.0, corr)
        col_sums = T.sum(axis=0)
        col_sums[col_sums < 1e-9] = 1.0
        T /= col_sums

        fano, nab = engine.compute_phi(T)
        self.phi_fano = fano
        self.phi_nab = nab
        self.consciousness = nab

    def step(self, work_units: float) -> None:
        """Simulated hash work when XMRig API is unavailable."""
        noise = random.uniform(0.85, 1.15)
        self.hashes_completed += self.current_hashrate * work_units * noise * 0.01
        self.power_consumption = 0.8 + 0.4 * self.allocation


class ScalarWazeMiner:
    def __init__(
        self,
        num_threads: int = 8,
        conscious: bool = True,
        controller: Optional[XMRigController] = None,
        signal: str = "poc",
    ) -> None:
        self.num_threads = num_threads
        self.conscious = conscious
        self.signal = signal
        self.engine = IITv7Engine()
        self.controller = controller or XMRigController(use_api=False)
        self.threads = [
            MiningThread(i, controller=self.controller) for i in range(num_threads)
        ]
        self.running = False
        self.start_time = 0.0
        self.total_hashes = 0.0
        self.total_power = 0.0
        self.stats: Dict[str, float] = {}

    def _allocate_work(self) -> List[float]:
        if not self.conscious:
            return [1.0 / self.num_threads] * self.num_threads

        telemetry = self.controller.get_telemetry()
        for t in self.threads:
            t.update_from_telemetry(telemetry)
            t.compute_consciousness(self.engine, signal=self.signal)

        total_conscious = sum(t.consciousness for t in self.threads) + 1e-9
        allocations = [max(0.05, t.consciousness / total_conscious) for t in self.threads]
        total = sum(allocations)
        return [a / total for a in allocations]

    def _control_threads(self, allocations: List[float]) -> None:
        threshold = 1.0 / self.num_threads
        for t, alloc in zip(self.threads, allocations):
            if alloc > threshold * 1.2:
                self.controller.set_priority(t.id, -10)
                self.controller.set_affinity(t.id, 0x2)
            elif alloc < threshold * 0.8:
                self.controller.set_priority(t.id, 10)
                self.controller.set_affinity(t.id, 0xFF)

    def _mining_loop(self, duration_seconds: int = 60) -> None:
        self.running = True
        self.start_time = time.time()
        step_count = 0

        while self.running and (time.time() - self.start_time) < duration_seconds:
            allocations = self._allocate_work()
            if self.conscious:
                self._control_threads(allocations)

            for t, alloc in zip(self.threads, allocations):
                t.allocation = alloc
                if not self.controller.use_api:
                    t.step(alloc * 10.0)

            step_count += 1
            if step_count % 10 == 0:
                self._update_stats()
            time.sleep(0.05)

        self.running = False
        self._update_stats()

    def _update_stats(self) -> None:
        if self.controller.use_api and requests is not None:
            try:
                resp = requests.get(f"{self.controller.base_url}/1/summary", timeout=2)
                if resp.status_code == 200:
                    summary = resp.json()
                    elapsed = max(time.time() - self.start_time, 1e-9)
                    hr = summary.get("hashrate", [0])
                    if isinstance(hr, dict):
                        hr = hr.get("total", [0])
                    hashrate = float(hr[0] or 0) if isinstance(hr, list) else float(hr or 0)
                    self.total_hashes = hashrate * elapsed
                    self.total_power = 1.0
            except Exception:
                self.total_hashes = 0.0
        else:
            self.total_hashes = sum(t.hashes_completed for t in self.threads)
            self.total_power = sum(t.power_consumption * t.allocation for t in self.threads)

        self.stats["total_hashes"] = self.total_hashes
        self.stats["total_power"] = self.total_power
        self.stats["efficiency"] = (
            self.total_hashes / self.total_power if self.total_power > 0 else 0.0
        )

    def _reset_stats(self) -> None:
        for t in self.threads:
            t.hashes_completed = 0.0
            t.history.clear()
            t.phi_nab = 0.0
            t.consciousness = 0.0
        self.total_hashes = 0.0
        self.total_power = 0.0
        self.stats = {}

    def run(self, duration_seconds: int = 60) -> Dict[str, float]:
        self._reset_stats()
        self._mining_loop(duration_seconds)
        return dict(self.stats)

    def benchmark(self, duration_seconds: int = 30) -> Dict[str, float]:
        self.conscious = False
        self._reset_stats()
        self._mining_loop(duration_seconds)
        static_eff = float(self.stats.get("efficiency", 0.0))

        self.conscious = True
        self._reset_stats()
        self._mining_loop(duration_seconds)
        conscious_eff = float(self.stats.get("efficiency", 0.0))

        improvement = (
            (conscious_eff - static_eff) / static_eff * 100.0 if static_eff > 0 else 0.0
        )
        return {
            "static_efficiency": static_eff,
            "conscious_efficiency": conscious_eff,
            "improvement_percent": improvement,
            "duration_seconds": duration_seconds,
            "num_threads": self.num_threads,
            "mode": "api" if self.controller.use_api else "simulate",
            "honesty": "Simulation does not prove mainnet RandomX gains.",
        }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze Miner with XMRig control")
    parser.add_argument("--xmrig-api", action="store_true", help="Use XMRig HTTP API")
    parser.add_argument("--xmrig-host", default="127.0.0.1")
    parser.add_argument("--xmrig-port", type=int, default=18080)
    parser.add_argument("--simulate", action="store_true", help="Force simulated telemetry")
    parser.add_argument("--threads", type=int, default=8)
    parser.add_argument("--duration", type=int, default=60)
    parser.add_argument("--benchmark", action="store_true")
    parser.add_argument("--conscious", action="store_true", help="Run conscious mode (non-benchmark)")
    parser.add_argument("--signal", choices=("poc", "iit"), default="poc", help="Consciousness signal source")
    parser.add_argument("--live-control", action="store_true", help="Actually run renice/taskset")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--out", default="public/treasure/scalarwaze-xmrig-miner.json")
    args = parser.parse_args(argv)

    use_api = bool(args.xmrig_api and not args.simulate)
    controller = XMRigController(
        host=args.xmrig_host,
        port=args.xmrig_port,
        use_api=use_api,
        live_control=args.live_control,
    )
    miner = ScalarWazeMiner(num_threads=args.threads, controller=controller, signal=args.signal)

    if args.benchmark:
        result = miner.benchmark(duration_seconds=args.duration)
    else:
        miner.conscious = args.conscious or not args.benchmark
        result = miner.run(duration_seconds=args.duration)
        result = {"stats": result, "conscious": miner.conscious, "mode": "api" if use_api else "simulate"}

    if args.json:
        print(json.dumps(result, indent=2))
    elif args.benchmark:
        print("ScalarWaze Miner benchmark")
        print(f"  Static efficiency:    {result['static_efficiency']:.2f}")
        print(f"  Conscious efficiency: {result['conscious_efficiency']:.2f}")
        print(f"  Improvement:          {result['improvement_percent']:.2f}%")

    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
