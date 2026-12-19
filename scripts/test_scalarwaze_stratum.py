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
from unittest import mock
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
monero_miner = _load("scalarwaze_monero_miner", "scripts/scalarwaze_monero_miner.py")
ios_miner = _load("scalarwaze_monero_miner_ios", "scripts/scalarwaze_monero_miner_ios.py")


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

    def test_hash_blob_uses_pypi_randomx_vm_api_and_seed(self) -> None:
        seed_hash = "12" * 32
        expected_digest = bytes.fromhex("ab" * 32)
        calls: list[tuple[bytes, dict[str, bool]]] = []

        class FakeRandomX:
            def __init__(self, key: bytes, **options: bool) -> None:
                calls.append((key, options))

            def __call__(self, blob: bytes) -> bytes:
                self.blob = blob
                return expected_digest

        with mock.patch.object(worker_mod, "_HAS_RANDOMX", True), mock.patch.object(
            worker_mod, "randomx", mock.Mock(RandomX=FakeRandomX)
        ), mock.patch.dict(worker_mod._CACHE, {}, clear=True):
            hash_hex, real = worker_mod.randomx_hash_blob("00" * 80, 42, seed_hash=seed_hash)

        self.assertEqual(hash_hex, expected_digest.hex())
        self.assertTrue(real)
        self.assertEqual(calls, [(bytes.fromhex(seed_hash), {
            "full_mem": False,
            "secure": True,
            "large_pages": False,
        })])

    def test_hash_blob_can_use_full_memory_mode(self) -> None:
        seed_hash = "34" * 32
        calls: list[dict[str, bool]] = []

        class FakeRandomX:
            def __init__(self, _key: bytes, **options: bool) -> None:
                calls.append(options)

            def __call__(self, _blob: bytes) -> bytes:
                return bytes.fromhex("cd" * 32)

        with mock.patch.object(worker_mod, "_HAS_RANDOMX", True), mock.patch.object(
            worker_mod, "randomx", mock.Mock(RandomX=FakeRandomX)
        ), mock.patch.dict(worker_mod._CACHE, {}, clear=True), mock.patch.dict(
            worker_mod.os.environ, {"SCALARWAZE_RANDOMX_FULL_MEM": "1"}
        ):
            _hash_hex, real = worker_mod.randomx_hash_blob("00" * 80, 42, seed_hash=seed_hash)

        self.assertTrue(real)
        self.assertEqual(calls, [{"full_mem": True, "secure": True, "large_pages": False}])

    def test_hash_blob_replaces_cached_vm_when_seed_changes(self) -> None:
        seeds = ("56" * 32, "78" * 32)
        created: list[bytes] = []

        class FakeRandomX:
            def __init__(self, key: bytes, **_options: bool) -> None:
                created.append(key)

            def __call__(self, _blob: bytes) -> bytes:
                return bytes.fromhex("ef" * 32)

        with mock.patch.object(worker_mod, "_HAS_RANDOMX", True), mock.patch.object(
            worker_mod, "randomx", mock.Mock(RandomX=FakeRandomX)
        ), mock.patch.dict(worker_mod._CACHE, {}, clear=True):
            for seed in seeds:
                worker_mod.randomx_hash_blob("00" * 80, 42, seed_hash=seed)
            self.assertEqual(list(worker_mod._CACHE), [seeds[-1]])

        self.assertEqual(created, [bytes.fromhex(seed) for seed in seeds])

    def test_hash_blob_rejects_missing_randomx_seed(self) -> None:
        with mock.patch.object(worker_mod, "_HAS_RANDOMX", True), mock.patch.object(
            worker_mod, "randomx", mock.Mock(RandomX=mock.Mock())
        ), mock.patch.dict(worker_mod._CACHE, {}, clear=True):
            with self.assertRaisesRegex(ValueError, "32-byte RandomX seed"):
                worker_mod.randomx_hash_blob("00" * 80, 42)

    def test_local_miner_rejects_non_randomx_fallback(self) -> None:
        with mock.patch.object(worker_mod, "randomx_hash_blob", return_value=("ab" * 32, False)):
            self.assertIsNone(monero_miner.hash_blob_local("00" * 80, 42))

    def test_ios_worker_client_rejects_non_randomx_fallback(self) -> None:
        class FakeSocket:
            def settimeout(self, _timeout: float) -> None:
                pass

            def connect(self, _address: tuple[str, int]) -> None:
                pass

            def sendall(self, _data: bytes) -> None:
                pass

            def recv(self, _size: int) -> bytes:
                return json.dumps(
                    {"ok": True, "hash": "ab" * 32, "real_randomx": False}
                ).encode("utf-8")

            def close(self) -> None:
                pass

        client = ios_miner.WorkerClient("127.0.0.1", 9999)
        with mock.patch.object(ios_miner.socket, "socket", return_value=FakeSocket()):
            self.assertIsNone(client.hash_blob("00" * 80, 42))
        self.assertFalse(client.last_real_randomx)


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
