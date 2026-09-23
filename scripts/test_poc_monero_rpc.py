#!/usr/bin/env python3
"""Tests for PoC Monero RPC merge-mining proxy."""

import importlib.util
import json
import sys
import unittest
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

spec = importlib.util.spec_from_file_location("poc_monero_rpc", ROOT / "scripts/poc_monero_rpc.py")
rpc = importlib.util.module_from_spec(spec)
sys.modules["poc_monero_rpc"] = rpc
assert spec.loader is not None
spec.loader.exec_module(rpc)


class PoCMoneroRPCTests(unittest.TestCase):
    def test_simulated_roundtrip(self) -> None:
        poc = rpc.Blockchain(persist=False, difficulty=0.30)
        proxy = rpc.MergeMiningProxy(poc)
        demo = rpc.demo_roundtrip(proxy)
        self.assertEqual(demo["get_height"]["status"], "OK")
        self.assertIn("blockhashing_blob", demo["get_block_template_keys"])
        self.assertEqual(demo["submit_block"].get("status"), "OK")
        self.assertGreaterEqual(demo["poc_summary"]["height"], 1)

    def test_http_proxy_get_height(self) -> None:
        poc = rpc.Blockchain(persist=False, difficulty=0.30)
        proxy = rpc.MergeMiningProxy(poc)
        server, port = rpc.serve_proxy(proxy, "127.0.0.1", 0)
        try:
            with urlopen(f"http://127.0.0.1:{port}/get_height", timeout=2) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            self.assertEqual(body["status"], "OK")
            tmpl = json.dumps(
                {
                    "jsonrpc": "2.0",
                    "id": "0",
                    "method": "get_block_template",
                    "params": {"wallet_address": rpc.MINER_ADDRESS, "reserve_size": 60},
                }
            ).encode("utf-8")
            req = Request(
                f"http://127.0.0.1:{port}/json_rpc",
                data=tmpl,
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urlopen(req, timeout=2) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            self.assertIn("blocktemplate_blob", payload["result"])
        finally:
            server.shutdown()
            server.server_close()

    def test_resolve_triplebit_preset(self) -> None:
        url = rpc.resolve_daemon_url(preset="triplebit")
        self.assertEqual(url, "https://xmr.triplebit.org:443")
        self.assertTrue(url.startswith("https://"))
        onion = rpc.resolve_daemon_url(preset="triplebit-onion")
        self.assertIn(".onion", onion)
        self.assertNotIn("tiplebit", url)


if __name__ == "__main__":
    unittest.main()
