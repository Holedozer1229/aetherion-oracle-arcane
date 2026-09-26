#!/usr/bin/env python3
"""
Monero pool Stratum client for ScalarWaze miners.

Uses the CryptoNote / XMRig stratum dialect (login / job / submit), not Bitcoin
coinbase stratum. Authorization sends only the wallet address by default — no
``.worker`` suffix — which is required by pools like supportxmr.com.

Usage:
  from scripts.scalarwaze_stratum import MoneroStratumClient
"""

from __future__ import annotations

import json
import socket
import threading
import time
from typing import Any, Callable, Dict, List, Optional

JobCallback = Callable[[Dict[str, Any]], None]
MessageCallback = Callable[[Dict[str, Any]], None]


def wallet_login(login: str, worker: str = "") -> str:
    """
    Build pool login string.

    Many Monero pools reject ``wallet.worker`` unless the worker is registered.
    Default: wallet only. Pass ``worker`` only when your pool documents it.
    """
    login = login.strip()
    worker = worker.strip()
    if worker:
        return f"{login}.{worker}"
    return login


def meets_target(hash_hex: str, target_hex: str) -> bool:
    """Return True when hash meets pool share target (little-endian compare)."""
    h = bytes.fromhex(hash_hex)
    t = bytes.fromhex(target_hex)
    n = min(len(h), len(t))
    if n == 0:
        return False
    return int.from_bytes(h[:n], "little") <= int.from_bytes(t[:n], "little")


class MoneroStratumClient:
    """Line-delimited JSON stratum client for Monero pools."""

    def __init__(
        self,
        host: str,
        port: int,
        wallet: str,
        worker: str = "",
        password: str = "x",
        agent: str = "scalarwaze-miner/1.0",
        debug: bool = True,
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
        self.login_id: Optional[str] = None
        self.job: Optional[Dict[str, Any]] = None
        self.target = "ffffffff"
        self._msg_id = 0
        self._listener: Optional[threading.Thread] = None
        self._job_callback: Optional[JobCallback] = None
        self._message_callback: Optional[MessageCallback] = None
        self.last_error: Optional[Any] = None
        self.messages: List[Dict[str, Any]] = []

    def set_job_callback(self, callback: JobCallback) -> None:
        self._job_callback = callback

    def set_message_callback(self, callback: MessageCallback) -> None:
        self._message_callback = callback

    def _next_id(self) -> int:
        self._msg_id += 1
        return self._msg_id

    def _log(self, msg: str) -> None:
        if self.debug:
            print(msg)

    def connect(self, timeout: float = 10.0) -> None:
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self.sock.settimeout(timeout)
        self.sock.connect((self.host, self.port))
        self.running = True
        self._listener = threading.Thread(target=self._listen, daemon=True)
        self._listener.start()
        self.login()

    def _send(self, payload: Dict[str, Any]) -> None:
        if not self.sock:
            raise RuntimeError("not connected")
        line = json.dumps(payload) + "\n"
        if self.debug:
            self._log(f"→ {line.strip()}")
        self.sock.sendall(line.encode("utf-8"))

    def login(self) -> None:
        user = wallet_login(self.wallet, self.worker)
        payload = {
            "id": self._next_id(),
            "jsonrpc": "2.0",
            "method": "login",
            "params": {
                "login": user,
                "pass": self.password,
                "rigid": "",
                "agent": self.agent,
            },
        }
        self._log(f"Auth request: login={user!r} pass={self.password!r}")
        self._send(payload)

    def submit_share(self, job_id: str, nonce_hex: str, result_hex: str) -> Optional[int]:
        if not self.authorized or not self.login_id:
            self._log("Submit skipped: not authorized")
            return None
        req_id = self._next_id()
        payload = {
            "id": req_id,
            "jsonrpc": "2.0",
            "method": "submit",
            "params": {
                "id": self.login_id,
                "job_id": job_id,
                "nonce": nonce_hex,
                "result": result_hex,
            },
        }
        self._send(payload)
        return req_id

    def wait_submit_response(self, request_id: int, timeout: float = 8.0) -> Dict[str, Any]:
        """Wait for pool response to a specific submit request id."""
        deadline = time.time() + timeout
        while time.time() < deadline:
            for msg in self.messages:
                if msg.get("id") != request_id:
                    continue
                if msg.get("error"):
                    return {"accepted": False, "raw": msg, "reason": str(msg["error"])}
                result = msg.get("result")
                if isinstance(result, dict):
                    status = str(result.get("status", "")).upper()
                    return {
                        "accepted": status == "OK",
                        "raw": msg,
                        "reason": status or str(result),
                    }
                if isinstance(result, str):
                    ok = result.upper() == "OK"
                    return {"accepted": ok, "raw": msg, "reason": result}
            time.sleep(0.05)
        return {"accepted": False, "raw": None, "reason": "timeout waiting for pool response"}

    def _listen(self) -> None:
        assert self.sock is not None
        buffer = b""
        self.sock.settimeout(None)
        while self.running:
            try:
                chunk = self.sock.recv(4096)
                if not chunk:
                    break
                buffer += chunk
                while b"\n" in buffer:
                    line, buffer = buffer.split(b"\n", 1)
                    if not line.strip():
                        continue
                    try:
                        msg = json.loads(line.decode("utf-8"))
                    except json.JSONDecodeError as exc:
                        self._log(f"JSON decode error: {exc} line={line!r}")
                        continue
                    self._handle_message(msg)
            except OSError as exc:
                if self.running:
                    self._log(f"Listen error: {exc}")
                break
        self.running = False

    def _handle_message(self, msg: Dict[str, Any]) -> None:
        self.messages.append(msg)
        if self.debug:
            self._log(f"← {json.dumps(msg)}")
        if self._message_callback:
            self._message_callback(msg)

        method = msg.get("method")
        params = msg.get("params") or {}
        result = msg.get("result")
        error = msg.get("error")

        if error:
            self.last_error = error
            self._log(f"Pool error: {error}")

        if method == "job":
            self._set_job(params)

        if isinstance(result, dict):
            status = result.get("status")
            if status == "OK" and result.get("id"):
                self.login_id = str(result["id"])
                self.authorized = True
                self._log("Authorized to pool")
                job = result.get("job")
                if isinstance(job, dict):
                    self._set_job(job)

            if status and status != "OK":
                self._log(f"Share / request status: {status}")

        if isinstance(result, str) and result == "OK":
            self._log("Share accepted")

    def _set_job(self, job: Dict[str, Any]) -> None:
        self.job = dict(job)
        if job.get("target"):
            self.target = str(job["target"])
        if self._job_callback:
            self._job_callback(self.job)

    def wait_authorized(self, timeout: float = 15.0) -> bool:
        deadline = time.time() + timeout
        while time.time() < deadline:
            if self.authorized:
                return True
            time.sleep(0.1)
        return self.authorized

    def stop(self) -> None:
        self.running = False
        if self.sock:
            try:
                self.sock.close()
            except OSError:
                pass
            self.sock = None
