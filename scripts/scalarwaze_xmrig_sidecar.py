#!/usr/bin/env python3
"""
Scalar Waze v1.1 — XMRig sidecar stub (Section 3.3 / Phase 1).

Reads JSON telemetry lines from a Unix domain socket, builds 7×7 transition
matrices from per-thread metrics, computes Phi_nab, and emits boost/throttle
commands. Pure Python — suitable as an iOS / orchestration blueprint.
"""

from __future__ import annotations

import argparse
import json
import os
import socket
import sys
import threading
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# Import phi_nab from foundations module (same directory layout as other ScalarWaze scripts).
import importlib.util

_foundations_spec = importlib.util.spec_from_file_location(
    "scalarwaze_foundations", ROOT / "scripts/scalarwaze_foundations.py"
)
_foundations = importlib.util.module_from_spec(_foundations_spec)
assert _foundations_spec.loader is not None
_foundations_spec.loader.exec_module(_foundations)
phi_nab = _foundations.phi_nab


def build_transition_matrix(thread_metrics: List[float]) -> np.ndarray:
    """Map up to 7 thread metrics into a column-stochastic 7×7 matrix."""
    vals = (thread_metrics + [0.0] * 7)[:7]
    T = np.zeros((7, 7), dtype=float)
    for i in range(7):
        for j in range(7):
            T[i, j] = abs(vals[i] - vals[j]) + 1e-6
    col_sums = T.sum(axis=0)
    col_sums[col_sums < 1e-30] = 1.0
    return T / col_sums


def decide_action(phi: float, low: float = 0.12, high: float = 0.18) -> str:
    if phi < low:
        return "throttle"
    if phi > high:
        return "boost"
    return "hold"


def handle_telemetry(payload: Dict[str, Any]) -> Dict[str, Any]:
    threads = payload.get("threads") or []
    metrics = [float(t.get("efficiency", t.get("hashes", 0.0))) for t in threads]
    T = build_transition_matrix(metrics)
    nab = phi_nab(T)
    action = decide_action(nab)
    return {
        "phi_nab": round(nab, 6),
        "action": action,
        "thread_count": len(threads),
        "timestamp": payload.get("timestamp", time.time()),
    }


class SidecarServer:
    def __init__(self, socket_path: str) -> None:
        self.socket_path = socket_path
        self._stop = threading.Event()
        self.last_command: Optional[Dict[str, Any]] = None

    def stop(self) -> None:
        self._stop.set()

    def serve_once(self, timeout: float = 2.0) -> Optional[Dict[str, Any]]:
        if os.path.exists(self.socket_path):
            os.unlink(self.socket_path)
        srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        srv.bind(self.socket_path)
        srv.listen(1)
        srv.settimeout(timeout)
        try:
            conn, _ = srv.accept()
            with conn:
                conn.settimeout(timeout)
                data = conn.recv(65536)
                payload = json.loads(data.decode("utf-8") or "{}")
                cmd = handle_telemetry(payload)
                self.last_command = cmd
                conn.sendall((json.dumps(cmd) + "\n").encode("utf-8"))
                return cmd
        except socket.timeout:
            return None
        finally:
            srv.close()
            if os.path.exists(self.socket_path):
                os.unlink(self.socket_path)


def run_demo() -> Dict[str, Any]:
    """In-process demo without a live XMRig instance."""
    sample = {
        "timestamp": time.time(),
        "threads": [{"id": i, "efficiency": 0.5 + 0.05 * i} for i in range(8)],
    }
    return handle_telemetry(sample)


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze XMRig sidecar stub")
    parser.add_argument("--socket", default="/tmp/scalarwaze-xmrig.sock")
    parser.add_argument("--demo", action="store_true", help="Run in-process demo")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--out", default="public/treasure/scalarwaze-xmrig-sidecar.json")
    args = parser.parse_args(argv)

    if args.demo:
        result = {"mode": "demo", "command": run_demo()}
    else:
        server = SidecarServer(args.socket)
        cmd = server.serve_once(timeout=1.0)
        result = {
            "mode": "socket",
            "socket": args.socket,
            "command": cmd or {"action": "idle", "phi_nab": 0.0},
            "honesty": "Stub only — not connected to live XMRig unless client sends telemetry.",
        }

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(json.dumps(result, indent=2))

    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
