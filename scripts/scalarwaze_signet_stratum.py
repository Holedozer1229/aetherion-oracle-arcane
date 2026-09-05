#!/usr/bin/env python3
"""
Signet / SHA256d stratum client for AuxPoW lab.

Classic Bitcoin stratum (mining.subscribe / mining.notify / mining.submit).
Used for learning against signet pools — parent SHA256d work only.

Default pool: signet.bitcoin.nl:4008 (from merkabaCompatibleCoins registry).

Usage:
  python3 scripts/scalarwaze_signet_stratum.py --diagnose
"""

from __future__ import annotations

import json
import socket
import struct
import threading
import time
from typing import Any, Callable, Dict, List, Optional

JobCallback = Callable[[Dict[str, Any]], None]

DEFAULT_SIGNET_POOL = ("signet.bitcoin.nl", 4008)


def _swap_endian_words(hex_str: str) -> str:
    """Stratum extranonce / ntime often need endian care — pass through for lab."""
    return hex_str


class SignetStratumClient:
    """Minimal Bitcoin stratum for signet AuxPoW parent work."""

    def __init__(
        self,
        host: str,
        port: int,
        user: str,
        password: str = "x",
        agent: str = "scalarwaze-auxpow-lab/1.0",
        debug: bool = False,
    ) -> None:
        self.host = host
        self.port = port
        self.user = user
        self.password = password
        self.agent = agent
        self.debug = debug
        self.sock: Optional[socket.socket] = None
        self.running = False
        self.authorized = False
        self.job: Optional[Dict[str, Any]] = None
        self.difficulty = 1.0
        self.extranonce1 = ""
        self.extranonce2_size = 4
        self._msg_id = 0
        self._listener: Optional[threading.Thread] = None
        self._job_callback: Optional[JobCallback] = None
        self.messages: List[Dict[str, Any]] = []
        self.last_error: Optional[Any] = None

    def set_job_callback(self, cb: JobCallback) -> None:
        self._job_callback = cb

    def _log(self, msg: str) -> None:
        if self.debug:
            print(msg)

    def _next_id(self) -> int:
        self._msg_id += 1
        return self._msg_id

    def _send(self, payload: Dict[str, Any]) -> None:
        if not self.sock:
            return
        line = json.dumps(payload) + "\n"
        self._log(f"→ {line.strip()}")
        self.sock.sendall(line.encode())

    def connect(self) -> None:
        self.sock = socket.create_connection((self.host, self.port), timeout=15)
        self.running = True
        self._listener = threading.Thread(target=self._listen, daemon=True)
        self._listener.start()
        self._authorize()

    def _authorize(self) -> None:
        req_id = self._next_id()
        self._send({
            "id": req_id,
            "method": "mining.authorize",
            "params": [self.user, self.password],
        })
        self._send({
            "id": self._next_id(),
            "method": "mining.subscribe",
            "params": [self.agent],
        })

    def wait_authorized(self, timeout: float = 15.0) -> bool:
        deadline = time.time() + timeout
        while time.time() < deadline:
            if self.authorized:
                return True
            time.sleep(0.05)
        return False

    def submit_share(
        self,
        job_id: str,
        extranonce2: str,
        ntime: str,
        nonce: str,
    ) -> Optional[int]:
        if not self.authorized:
            return None
        req_id = self._next_id()
        self._send({
            "id": req_id,
            "method": "mining.submit",
            "params": [self.user, job_id, extranonce2, ntime, nonce],
        })
        return req_id

    def wait_submit_response(self, request_id: int, timeout: float = 8.0) -> Dict[str, Any]:
        deadline = time.time() + timeout
        while time.time() < deadline:
            for msg in self.messages:
                if msg.get("id") != request_id:
                    continue
                if msg.get("error"):
                    return {"accepted": False, "raw": msg, "reason": str(msg["error"])}
                result = msg.get("result")
                ok = result is True or (isinstance(result, str) and result.lower() == "true")
                return {"accepted": ok, "raw": msg, "reason": str(result)}
            time.sleep(0.05)
        return {"accepted": False, "raw": None, "reason": "timeout"}

    def _listen(self) -> None:
        assert self.sock is not None
        buf = b""
        self.sock.settimeout(None)
        while self.running:
            try:
                chunk = self.sock.recv(4096)
                if not chunk:
                    break
                buf += chunk
                while b"\n" in buf:
                    line, buf = buf.split(b"\n", 1)
                    if not line.strip():
                        continue
                    msg = json.loads(line.decode())
                    self.messages.append(msg)
                    self._log(f"← {json.dumps(msg)}")
                    self._handle(msg)
            except Exception as exc:
                self.last_error = exc
                break

    def _handle(self, msg: Dict[str, Any]) -> None:
        method = msg.get("method")
        if method == "mining.set_difficulty":
            params = msg.get("params") or []
            if params:
                self.difficulty = float(params[0])
        elif method == "mining.notify":
            params = msg.get("params") or []
            if len(params) >= 5:
                self.job = {
                    "job_id": str(params[0]),
                    "prev_hash": str(params[1]),
                    "coinb1": str(params[2]),
                    "coinb2": str(params[3]),
                    "merkle_branch": list(params[4]) if params[4] else [],
                    "version": str(params[5]) if len(params) > 5 else "20000000",
                    "nbits": str(params[6]) if len(params) > 6 else "1d00ffff",
                    "ntime": str(params[7]) if len(params) > 7 else "",
                    "clean": bool(params[8]) if len(params) > 8 else False,
                }
                if self._job_callback:
                    self._job_callback(self.job)
        elif msg.get("result") is True and msg.get("id") is not None:
            self.authorized = True
        elif isinstance(msg.get("result"), list) and msg.get("id") is not None:
            # mining.subscribe response
            result = msg["result"]
            if len(result) >= 2 and isinstance(result[1], str):
                self.extranonce1 = result[1]
            if len(result) >= 3 and isinstance(result[2], int):
                self.extranonce2_size = result[2]

    def stop(self) -> None:
        self.running = False
        if self.sock:
            try:
                self.sock.close()
            except OSError:
                pass
            self.sock = None


def difficulty_to_target_bits(difficulty: float) -> int:
    """Rough pool-share target for lab — not network bits."""
    if difficulty <= 0:
        difficulty = 1.0
    # Bitcoin stratum share target approximation for lab logging
    max_target = 0x00000000FFFF0000000000000000000000000000000000000000000000000000
    target = int(max_target / difficulty)
    # compact approximation — lab only
    return 0x1d00ffff if difficulty < 1e-6 else 0x1e00ffff


def diagnose_pool(host: str, port: int, user: str = "lab") -> Dict[str, Any]:
    client = SignetStratumClient(host, port, user, debug=False)
    try:
        client.connect()
        ok = client.wait_authorized(12.0)
        deadline = time.time() + 12.0
        while not client.job and time.time() < deadline:
            time.sleep(0.1)
        return {
            "pool": f"{host}:{port}",
            "authorized": ok,
            "hasJob": client.job is not None,
            "difficulty": client.difficulty,
            "extranonce1": client.extranonce1[:16] + "…" if client.extranonce1 else "",
            "lastError": str(client.last_error) if client.last_error else None,
            "jobPreview": {k: str(v)[:32] for k, v in (client.job or {}).items()},
        }
    except Exception as exc:
        return {"pool": f"{host}:{port}", "error": str(exc)}
    finally:
        client.stop()
