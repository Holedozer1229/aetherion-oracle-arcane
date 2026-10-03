#!/usr/bin/env python3
"""Tests for Scalar Waze XMRig sidecar stub."""

import importlib.util
import json
import socket
import sys
import threading
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "scalarwaze_xmrig_sidecar", ROOT / "scripts/scalarwaze_xmrig_sidecar.py"
)
sc = importlib.util.module_from_spec(spec)
assert spec.loader is not None
sys.modules["scalarwaze_xmrig_sidecar"] = sc
spec.loader.exec_module(sc)


class ScalarWazeSidecarTests(unittest.TestCase):
    def test_demo_returns_command(self) -> None:
        cmd = sc.run_demo()
        self.assertIn("action", cmd)
        self.assertIn("phi_nab", cmd)
        self.assertGreaterEqual(cmd["phi_nab"], 0.0)

    def test_socket_roundtrip(self) -> None:
        sock_path = f"/tmp/scalarwaze-test-{time.time_ns()}.sock"
        server = sc.SidecarServer(sock_path)

        def client() -> None:
            time.sleep(0.05)
            payload = {
                "threads": [{"id": i, "efficiency": 0.4 + 0.1 * i} for i in range(8)],
            }
            cli = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
            cli.connect(sock_path)
            cli.sendall(json.dumps(payload).encode("utf-8"))
            resp = cli.recv(4096).decode("utf-8")
            cli.close()
            self._response = json.loads(resp)

        server_thread = threading.Thread(target=server.serve_once, kwargs={"timeout": 3.0})
        client_thread = threading.Thread(target=client)
        server_thread.start()
        client_thread.start()
        server_thread.join()
        client_thread.join()
        self.assertIn("action", self._response)


if __name__ == "__main__":
    unittest.main()
