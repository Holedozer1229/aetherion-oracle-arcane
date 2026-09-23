#!/usr/bin/env python3
"""
PoC merge-mining proxy — Monero daemon RPC surface for XMRig.

Implements the daemon methods XMRig uses:

  GET  /get_height
  POST /json_rpc  method=get_block_template
  POST /json_rpc  method=submit_block

When --monerod is set, requests are forwarded to a real monerod. Otherwise the
proxy serves simulated templates. PoC blocks are recorded on the local
Proof-of-Consciousness chain and are never a RandomX substitute.

Honesty: submitting a simulated blob to a real Monero node will be rejected.
Mainnet XMR still requires RandomX (xmrig rx/0) against a real daemon or pool.

Usage:
  python3 scripts/poc_monero_rpc.py --simulate --json
  python3 scripts/poc_monero_rpc.py --proxy --listen 18089
  python3 scripts/poc_monero_rpc.py --proxy --listen 18089 --monerod http://127.0.0.1:18081
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from base64 import b64encode
from urllib.error import URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT / "scripts"))

import poc_node as _poc  # noqa: E402

MINER_ADDRESS = _poc.MINER_ADDRESS
Blockchain = _poc.Blockchain
compute_poc = _poc.compute_poc
generate_telemetry = _poc.generate_telemetry

DEFAULT_DAEMON = "http://127.0.0.1:18081"

# Triplebit public mainnet remote node (https://xmr.triplebit.org).
# Prefer TLS :443 or the .onion; clearnet :18081 is unencrypted.
# Typo: "xmr.tiplebit.org" is not the hostname — use xmr.triplebit.org.
TRIPLEBIT_ENDPOINTS = (
    {
        "id": "tls",
        "url": "https://xmr.triplebit.org:443",
        "label": "TLS/SSL (recommended)",
        "recommended": True,
    },
    {
        "id": "clearnet",
        "url": "http://xmr.triplebit.org:18081",
        "label": "Clearnet RPC (no TLS)",
        "recommended": False,
    },
    {
        "id": "ipv4",
        "url": "http://23.188.56.111:18081",
        "label": "IPv4 literal",
        "recommended": False,
    },
    {
        "id": "ipv6",
        "url": "http://[2602:f81c:8::111]:18081",
        "label": "IPv6 literal",
        "recommended": False,
    },
    {
        "id": "onion",
        "url": "http://un4yrhwq4d53caoiaadeiur5e5wgkgp74zw3p3twqh3nxh6ztz347dad.onion:18081",
        "label": "Tor onion (needs SOCKS)",
        "tor": True,
        "recommended": True,
    },
)

DAEMON_PRESETS = {
    "local": "http://127.0.0.1:18081",
    "local-testnet": "http://127.0.0.1:28081",
    "triplebit": "https://xmr.triplebit.org:443",
    "triplebit-plain": "http://xmr.triplebit.org:18081",
    "triplebit-ip": "http://23.188.56.111:18081",
    "triplebit-onion": TRIPLEBIT_ENDPOINTS[-1]["url"],
}


def resolve_daemon_url(
    preset: Optional[str] = None,
    explicit: Optional[str] = None,
    host: Optional[str] = None,
    port: Optional[int] = None,
    tls: bool = False,
) -> str:
    if explicit:
        return explicit.rstrip("/")
    if preset:
        key = preset.strip().lower()
        if key not in DAEMON_PRESETS:
            raise ValueError(f"unknown daemon preset {preset!r}; choose {sorted(DAEMON_PRESETS)}")
        return DAEMON_PRESETS[key]
    if host:
        scheme = "https" if tls or int(port or 0) == 443 else "http"
        p = int(port or (443 if scheme == "https" else 18081))
        if host.startswith("[") or ":" in host and not host.startswith("http"):
            return f"{scheme}://{host}:{p}"
        return f"{scheme}://{host}:{p}"
    return DEFAULT_DAEMON


class MoneroDaemonClient:
    """Minimal Monero daemon RPC client (get_height, get_block_template, submit_block)."""

    def __init__(
        self,
        base_url: str = DEFAULT_DAEMON,
        timeout: float = 8.0,
        rpc_user: Optional[str] = None,
        rpc_password: Optional[str] = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.rpc_user = rpc_user
        self.rpc_password = rpc_password
        self.last_error: Optional[str] = None

    def _headers(self, extra: Optional[Dict[str, str]] = None) -> Dict[str, str]:
        headers = dict(extra or {})
        if self.rpc_user is not None and self.rpc_password is not None:
            token = b64encode(f"{self.rpc_user}:{self.rpc_password}".encode()).decode()
            headers["Authorization"] = f"Basic {token}"
        return headers

    def _get(self, path: str) -> Dict[str, Any]:
        req = Request(self.base_url + path, method="GET", headers=self._headers())
        with urlopen(req, timeout=self.timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def _json_rpc(self, method: str, params: Any = None) -> Dict[str, Any]:
        body = {"jsonrpc": "2.0", "id": "0", "method": method}
        if params is not None:
            body["params"] = params
        data = json.dumps(body).encode("utf-8")
        req = Request(
            self.base_url + "/json_rpc",
            data=data,
            headers=self._headers({"Content-Type": "application/json"}),
            method="POST",
        )
        with urlopen(req, timeout=self.timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def get_height(self) -> Dict[str, Any]:
        try:
            result = self._get("/get_height")
            self.last_error = None
            return result
        except Exception as exc:
            self.last_error = str(exc)
            return {}

    def get_block_template(self, wallet_address: str, reserve_size: int = 60) -> Dict[str, Any]:
        try:
            result = self._json_rpc(
                "get_block_template",
                {"wallet_address": wallet_address, "reserve_size": reserve_size},
            )
            self.last_error = None
            return result
        except Exception as exc:
            self.last_error = str(exc)
            return {}

    def submit_block(self, blob_hex: str) -> Dict[str, Any]:
        try:
            result = self._json_rpc("submit_block", [blob_hex])
            self.last_error = None
            return result
        except Exception as exc:
            self.last_error = str(exc)
            return {"error": {"code": -7, "message": f"submit failed: {exc}"}}

    def get_info(self) -> Dict[str, Any]:
        try:
            result = self._json_rpc("get_info")
            self.last_error = None
            return result
        except Exception as exc:
            self.last_error = str(exc)
            return {}


def probe_daemon(base_url: str, timeout: float = 8.0) -> Dict[str, Any]:
    client = MoneroDaemonClient(base_url, timeout=timeout)
    height = client.get_height()
    info = client.get_info()
    result = info.get("result") if isinstance(info, dict) else None
    return {
        "url": base_url,
        "ok": bool(height.get("status") == "OK" or height.get("height")),
        "height": height.get("height"),
        "untrusted": height.get("untrusted"),
        "nettype": (result or {}).get("nettype") if isinstance(result, dict) else None,
        "error": client.last_error,
    }


def probe_triplebit(include_onion: bool = False) -> Dict[str, Any]:
    rows = []
    for ep in TRIPLEBIT_ENDPOINTS:
        if ep.get("tor") and not include_onion:
            rows.append({"id": ep["id"], "url": ep["url"], "skipped": "tor", "ok": False})
            continue
        rows.append({"id": ep["id"], **probe_daemon(ep["url"])})
    preferred = next((r for r in rows if r.get("ok") and r.get("id") == "tls"), None)
    if preferred is None:
        preferred = next((r for r in rows if r.get("ok")), None)
    return {
        "provider": "Triplebit",
        "preferred_url": (preferred or {}).get("url") or DAEMON_PRESETS["triplebit"],
        "typo_note": "Use xmr.triplebit.org — not xmr.tiplebit.org.",
        "privacy": "A public remote node sees RPC (including get_block_template wallet). Prefer TLS :443 or Tor.",
        "honesty": "Remote node ≠ your node. PoC aux chain is still not RandomX. Mining still needs rx/0.",
        "endpoints": rows,
    }


def simulate_get_height(poc_height: int) -> Dict[str, Any]:
    return {"height": poc_height, "status": "OK", "untrusted": False, "simulated": True}


def simulate_block_template(wallet: str, poc: Blockchain) -> Dict[str, Any]:
    last = poc.get_last_block()
    seed = hashlib.sha256(f"{last.hash}{wallet}{last.index}".encode()).hexdigest()
    blob = seed + "00" * 48
    hashing_blob = seed[:128]
    return {
        "id": "0",
        "jsonrpc": "2.0",
        "result": {
            "blockhashing_blob": hashing_blob,
            "blocktemplate_blob": blob,
            "difficulty": 1,
            "expected_reward": 0,
            "height": last.index + 1,
            "prev_hash": last.hash,
            "reserved_offset": 0,
            "status": "OK",
            "untrusted": False,
            "simulated": True,
            "honesty": "Simulated template — not a valid Monero blockhashing blob.",
        },
    }


def simulate_submit_accept() -> Dict[str, Any]:
    return {"id": "0", "jsonrpc": "2.0", "status": "OK", "untrusted": False, "simulated": True}


class MergeMiningProxy:
    """
    XMRig-facing HTTP proxy.

    Height / template / submit follow Monero daemon shapes. Optional forward to
    a live monerod; PoC chain always records a local block when a PoC nonce is
    found independently (not from RandomX).
    """

    def __init__(
        self,
        poc: Blockchain,
        monerod: Optional[MoneroDaemonClient] = None,
        wallet: str = MINER_ADDRESS,
    ) -> None:
        self.poc = poc
        self.monerod = monerod
        self.wallet = wallet
        self.submits: List[Dict[str, Any]] = []

    def handle_get_height(self) -> Dict[str, Any]:
        if self.monerod is not None:
            live = self.monerod.get_height()
            if live.get("status") == "OK" or "height" in live:
                live["poc_height"] = self.poc.get_last_block().index
                return live
        return simulate_get_height(self.poc.get_last_block().index)

    def handle_get_block_template(self, params: Dict[str, Any]) -> Dict[str, Any]:
        wallet = str(params.get("wallet_address") or self.wallet)
        reserve = int(params.get("reserve_size") or 60)
        if self.monerod is not None:
            live = self.monerod.get_block_template(wallet, reserve)
            if live.get("result"):
                live["result"]["poc_height"] = self.poc.get_last_block().index
                live["result"]["merge_mining"] = "poc_tag_not_randomx"
                return live
        return simulate_block_template(wallet, self.poc)

    def handle_submit_block(self, params: Any) -> Dict[str, Any]:
        blob = params[0] if isinstance(params, list) and params else str(params)
        record = {
            "blob_prefix": blob[:64],
            "time": time.time(),
            "forwarded": False,
            "poc_mined": False,
        }
        if self.monerod is not None:
            live = self.monerod.submit_block(blob)
            record["forwarded"] = True
            record["monerod"] = live
            self.submits.append(record)
            if live.get("status") == "OK" or live.get("result"):
                return live
            if live.get("error"):
                return {"id": "0", "jsonrpc": "2.0", "error": live["error"]}

        # Simulated path: mine one PoC block as the merge-mined side chain.
        try:
            block = self.poc.mine_block(miner_address=self.wallet)
            record["poc_mined"] = True
            record["poc_height"] = block.index
            record["poc_hash"] = block.hash
            record["poc_score"] = block.poc_score()
        except Exception as exc:
            record["poc_error"] = str(exc)
        self.submits.append(record)
        if record.get("poc_mined"):
            out = simulate_submit_accept()
            out["poc"] = {k: record[k] for k in ("poc_height", "poc_hash", "poc_score") if k in record}
            return out
        return {"id": "0", "jsonrpc": "2.0", "error": {"code": -7, "message": "Block not accepted"}}

    def dispatch_json_rpc(self, body: Dict[str, Any]) -> Dict[str, Any]:
        method = body.get("method")
        params = body.get("params") or {}
        if method == "get_block_template":
            return self.handle_get_block_template(params if isinstance(params, dict) else {})
        if method == "submit_block":
            return self.handle_submit_block(params)
        return {"id": body.get("id", "0"), "jsonrpc": "2.0", "error": {"code": -32601, "message": "Unknown method"}}


def make_handler(proxy: MergeMiningProxy):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, fmt: str, *args: Any) -> None:
            return

        def _send_json(self, payload: Dict[str, Any], code: int = 200) -> None:
            data = json.dumps(payload).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self) -> None:  # noqa: N802
            if self.path.rstrip("/") == "/get_height":
                self._send_json(proxy.handle_get_height())
                return
            self._send_json({"error": "not found"}, 404)

        def do_POST(self) -> None:  # noqa: N802
            length = int(self.headers.get("Content-Length") or 0)
            raw = self.rfile.read(length) if length else b"{}"
            try:
                body = json.loads(raw.decode("utf-8") or "{}")
            except json.JSONDecodeError:
                self._send_json({"error": "invalid json"}, 400)
                return
            if self.path.rstrip("/").endswith("json_rpc") or self.path.rstrip("/") == "/json_rpc":
                self._send_json(proxy.dispatch_json_rpc(body))
                return
            self._send_json({"error": "not found"}, 404)

    return Handler


def serve_proxy(proxy: MergeMiningProxy, host: str, port: int) -> Tuple[ThreadingHTTPServer, int]:
    server = ThreadingHTTPServer((host, port), make_handler(proxy))
    bound = int(server.server_address[1])
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, bound


def demo_roundtrip(proxy: MergeMiningProxy) -> Dict[str, Any]:
    height = proxy.handle_get_height()
    template = proxy.handle_get_block_template({"wallet_address": MINER_ADDRESS, "reserve_size": 60})
    submit = proxy.handle_submit_block(["00" * 32])
    return {
        "get_height": height,
        "get_block_template_keys": sorted(list((template.get("result") or {}).keys())),
        "submit_block": submit,
        "poc_summary": proxy.poc.summary(),
        "honesty": "Simulated Monero RPC + local PoC chain. Not RandomX, not mainnet XMR.",
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="PoC / Monero merge-mining RPC proxy")
    parser.add_argument("--simulate", action="store_true", help="One-shot simulated RPC demo")
    parser.add_argument("--proxy", action="store_true", help="Serve XMRig-facing HTTP API")
    parser.add_argument("--listen", type=int, default=18089)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--monerod", help="Live monerod base URL, e.g. http://127.0.0.1:18081")
    parser.add_argument("--daemon", choices=sorted(DAEMON_PRESETS), help="Named daemon preset")
    parser.add_argument("--probe-triplebit", action="store_true", help="Ping Triplebit public RPC endpoints")
    parser.add_argument("--storage", help="PoC chain JSON path")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--out", default="public/treasure/poc-monero-rpc.json")
    args = parser.parse_args(argv)

    if args.probe_triplebit:
        result = probe_triplebit()
        print(json.dumps(result, indent=2))
        out = Path("public/treasure/triplebit-monero-rpc.json")
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
        return 0 if any(r.get("ok") for r in result["endpoints"]) else 1

    daemon_url = args.monerod or (DAEMON_PRESETS[args.daemon] if args.daemon else None)

    poc = Blockchain(storage=args.storage, persist=bool(args.storage or args.proxy))
    client = MoneroDaemonClient(daemon_url) if daemon_url else None
    proxy = MergeMiningProxy(poc, monerod=client)

    if args.proxy:
        server, bound = serve_proxy(proxy, args.host, args.listen)
        print(json.dumps({"listening": f"http://{args.host}:{bound}", "monerod": daemon_url}, indent=2))
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            server.shutdown()
        return 0

    result = demo_roundtrip(proxy)
    if args.json or True:
        print(json.dumps(result, indent=2))
    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
