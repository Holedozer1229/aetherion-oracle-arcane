#!/usr/bin/env python3
"""Tests for Monero stratum client and RandomX worker helpers."""

import importlib.util
import json
import socket
import struct
import sys
import threading
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def _load(name: str, rel: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


stratum = _load("scalarwaze_stratum", "scripts/scalarwaze_stratum.py")
worker_mod = _load("scalarwaze_randomx_worker", "scripts/scalarwaze_randomx_worker.py")


class WalletLoginTests(unittest.TestCase):
    def test_wallet_only_by_default(self) -> None:
        self.assertEqual(stratum.wallet_login("48abc"), "48abc")

    def test_worker_appended_with_dot(self) -> None:
        self.assertEqual(stratum.wallet_login("48abc", "rig1"), "48abc.rig1")


class TargetTests(unittest.TestCase):
    def test_meets_target_high_difficulty(self) -> None:
        h = "00" * 32
        t = "ff" * 4
        self.assertTrue(stratum.meets_target(h, t))


class WorkerHashTests(unittest.TestCase):
    def test_inject_nonce_changes_blob(self) -> None:
        blob = "00" * 80
        a = worker_mod.inject_nonce(blob, 1)
        b = worker_mod.inject_nonce(blob, 2)
        self.assertNotEqual(a, b)
        self.assertEqual(a[39:43], struct.pack("<I", 1))

    def test_hash_blob_returns_hex(self) -> None:
        blob = "ab" * 80
        h, real = worker_mod.randomx_hash_blob(blob, 42)
        self.assertEqual(len(h), 64)
        self.assertIsInstance(real, bool)


class MockPoolServer:
    """Minimal Monero stratum mock for integration tests."""

    def __init__(self) -> None:
        self.sock: socket.socket | None = None
        self.thread: threading.Thread | None = None
        self.port = 0

    def start(self) -> int:
        srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        srv.bind(("127.0.0.1", 0))
        srv.listen(1)
        self.port = srv.getsockname()[1]
        self.thread = threading.Thread(target=self._serve, args=(srv,), daemon=True)
        self.thread.start()
        return self.port

    def _serve(self, srv: socket.socket) -> None:
        conn, _ = srv.accept()
        with conn:
            data = conn.recv(4096).decode("utf-8")
            req = json.loads(data.strip())
            self.assert_login = req["params"]["login"]
            reply = {
                "id": req["id"],
                "jsonrpc": "2.0",
                "error": None,
                "result": {
                    "id": "test-login-id",
                    "status": "OK",
                    "job": {
                        "blob": "ab" * 80,
                        "job_id": "job-1",
                        "target": "ffffffff",
                    },
                },
            }
            conn.sendall((json.dumps(reply) + "\n").encode("utf-8"))
        srv.close()

    def stop(self) -> None:
        if self.sock:
            self.sock.close()


class StratumIntegrationTests(unittest.TestCase):
    def test_login_wallet_only(self) -> None:
        mock = MockPoolServer()
        port = mock.start()
        time.sleep(0.05)
        client = stratum.MoneroStratumClient(
            host="127.0.0.1",
            port=port,
            wallet="48testwallet",
            worker="",
            debug=False,
        )
        client.connect(timeout=2.0)
        self.assertTrue(client.wait_authorized(timeout=3.0))
        self.assertEqual(mock.assert_login, "48testwallet")
        self.assertIsNotNone(client.job)
        client.stop()


if __name__ == "__main__":
    unittest.main()
