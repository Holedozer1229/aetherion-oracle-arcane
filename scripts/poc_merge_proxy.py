#!/usr/bin/env python3
"""
PoC merge-mining Stratum proxy (XMRig → Monero daemon RPC).

Connects to monerod JSON-RPC (get_height / get_block_template / submit_block)
and serves XMRig over Stratum on --listen-port (default 4444).

Share checks:
  * PoC score from nonce + prev_hash against --poc-difficulty (default 0.25)
  * Miner-supplied RandomX result against Monero template difficulty
    (unverified locally unless a RandomX library is present — monerod
    is the authority for block acceptance)

Honesty: a PoC-valid share is NOT a Monero block. Only a RandomX hash that
meets network difficulty and is accepted by submit_block pays XMR.

Usage:
  python3 scripts/poc_merge_proxy.py --simulate --json
  python3 scripts/poc_merge_proxy.py --wallet 9z... --monero-host 127.0.0.1 --monero-port 28081 --listen-port 4444
  xmrig -o 127.0.0.1:4444 -u WALLET -p x -a rx/0 -k
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import socket
import sys
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT / "scripts") not in sys.path:
    sys.path.insert(0, str(ROOT / "scripts"))

import poc_node as _poc  # noqa: E402
from poc_monero_rpc import (  # noqa: E402
    DAEMON_PRESETS,
    MoneroDaemonClient,
    resolve_daemon_url,
)

MINER_ADDRESS = _poc.MINER_ADDRESS
Blockchain = _poc.Blockchain
compute_poc = _poc.compute_poc
generate_telemetry = _poc.generate_telemetry

POC_SHARE_DIFFICULTY = 0.25
HEADER_NONCE_OFFSET = 39  # CryptoNote hashing-blob nonce offset (bytes)
HONESTY = (
    "PoC shares are local-chain only. Monero rewards require RandomX "
    "meeting network difficulty and monerod submit_block acceptance."
)


def difficulty_to_target_hex32(difficulty: int) -> str:
    difficulty = max(1, int(difficulty))
    target = 0xFFFFFFFF // difficulty
    return target.to_bytes(4, "little").hex()


def hash_meets_difficulty(result_hex: str, difficulty: int) -> bool:
    raw = result_hex.strip()
    if len(raw) % 2:
        return False
    try:
        digest = bytes.fromhex(raw)
    except ValueError:
        return False
    if not digest or difficulty <= 0:
        return False
    value = int.from_bytes(digest, "little")
    return value <= (2**256 - 1) // int(difficulty)


def patch_blob_nonce(blob_hex: str, nonce_hex: str, offset: int = HEADER_NONCE_OFFSET) -> str:
    raw = bytearray.fromhex(blob_hex)
    nonce = bytes.fromhex(nonce_hex)
    if len(nonce) < 4:
        nonce = nonce.ljust(4, b"\x00")
    nonce = nonce[:4]
    if offset + 4 <= len(raw):
        raw[offset : offset + 4] = nonce
    return raw.hex()


def nonce_int(nonce_hex: str) -> int:
    try:
        return int(nonce_hex, 16)
    except ValueError:
        return 0


class Job:
    def __init__(self, job_id: str, template: Dict[str, Any], share_diff: int) -> None:
        self.job_id = job_id
        self.template = template
        self.share_diff = share_diff
        result = template.get("result") or template
        self.blob = str(result.get("blockhashing_blob") or "")
        self.template_blob = str(result.get("blocktemplate_blob") or "")
        self.height = int(result.get("height") or 0)
        self.prev_hash = str(result.get("prev_hash") or "")
        self.seed_hash = str(result.get("seed_hash") or "")
        self.network_difficulty = int(result.get("difficulty") or 1)
        self.reserved_offset = int(result.get("reserved_offset") or 0)
        self.simulated = bool(result.get("simulated"))

    def stratum_params(self) -> Dict[str, Any]:
        params: Dict[str, Any] = {
            "job_id": self.job_id,
            "blob": self.blob,
            "target": difficulty_to_target_hex32(self.share_diff),
            "algo": "rx/0",
            "height": self.height,
        }
        if self.seed_hash:
            params["seed_hash"] = self.seed_hash
        return params


class MergeMiningProxy:
    def __init__(
        self,
        wallet: str,
        daemon_url: Optional[str] = None,
        monero_host: str = "127.0.0.1",
        monero_port: int = 28081,
        poc_difficulty: float = POC_SHARE_DIFFICULTY,
        share_difficulty: int = 1000,
        simulate: bool = False,
        rpc_user: Optional[str] = None,
        rpc_password: Optional[str] = None,
        storage: Optional[str] = None,
    ) -> None:
        self.wallet = wallet
        self.poc_difficulty = poc_difficulty
        self.share_difficulty = share_difficulty
        self.simulate = simulate
        self.poc = Blockchain(storage=storage, persist=bool(storage), difficulty=min(0.32, poc_difficulty))
        self.daemon_url = daemon_url or f"http://{monero_host}:{monero_port}"
        self.client: Optional[MoneroDaemonClient] = None if simulate else MoneroDaemonClient(
            self.daemon_url, rpc_user=rpc_user, rpc_password=rpc_password
        )
        self.current_job: Optional[Job] = None
        self.jobs: Dict[str, Job] = {}
        self.stats: Dict[str, Any] = {
            "shares": 0,
            "poc_accepts": 0,
            "monero_attempts": 0,
            "monero_accepts": 0,
            "rejected": 0,
        }
        self._lock = threading.Lock()
        self.refresh_job()

    def fetch_template(self) -> Dict[str, Any]:
        if self.client is not None:
            live = self.client.get_block_template(self.wallet, reserve_size=60)
            if live.get("result"):
                return live
        last = self.poc.get_last_block()
        seed = hashlib.sha256(f"{last.hash}{self.wallet}{last.index}".encode()).hexdigest()
        hashing = (seed * 3)[:152]  # 76 bytes, nonce at offset 39 fits
        return {
            "result": {
                "blockhashing_blob": hashing,
                "blocktemplate_blob": hashing + "00" * 40,
                "difficulty": 1,
                "height": last.index + 1,
                "prev_hash": last.hash,
                "reserved_offset": 0,
                "seed_hash": seed,
                "simulated": True,
                "status": "OK",
            }
        }

    def refresh_job(self) -> Job:
        job = Job(uuid.uuid4().hex[:16], self.fetch_template(), self.share_difficulty)
        with self._lock:
            self.current_job = job
            self.jobs[job.job_id] = job
            if len(self.jobs) > 32:
                oldest = next(iter(self.jobs))
                self.jobs.pop(oldest, None)
        return job

    def evaluate_share(self, job: Job, nonce_hex: str, result_hex: str) -> Dict[str, Any]:
        nonce = nonce_int(nonce_hex)
        prev = job.prev_hash or self.poc.get_last_block().hash
        score = compute_poc(generate_telemetry(nonce, prev))
        poc_ok = score >= self.poc_difficulty
        rx_ok = bool(result_hex) and hash_meets_difficulty(result_hex, job.network_difficulty)
        out: Dict[str, Any] = {
            "poc_score": score,
            "poc_ok": poc_ok,
            "rx_meets_network": rx_ok,
            "nonce": nonce_hex,
            "job_id": job.job_id,
            "honesty": HONESTY,
        }
        with self._lock:
            self.stats["shares"] += 1
            if poc_ok:
                self.stats["poc_accepts"] += 1
        if poc_ok:
            try:
                block = self.poc.mine_block(miner_address=self.wallet)
                out["poc_height"] = block.index
                out["poc_hash"] = block.hash
            except Exception as exc:
                out["poc_mine_error"] = str(exc)
        if rx_ok and self.client is not None and not job.simulated:
            with self._lock:
                self.stats["monero_attempts"] += 1
            blob = patch_blob_nonce(job.template_blob or job.blob, nonce_hex)
            submitted = self.client.submit_block(blob)
            out["monero_submit"] = submitted
            accepted = submitted.get("status") == "OK" or bool(submitted.get("result"))
            if accepted:
                with self._lock:
                    self.stats["monero_accepts"] += 1
            out["monero_accepted"] = accepted
        elif rx_ok and (self.simulate or job.simulated):
            out["monero_accepted"] = False
            out["monero_note"] = "Simulated template — not submitted to monerod."
        return out

    def handle_login(self, msg_id: Any, params: Dict[str, Any]) -> Dict[str, Any]:
        job = self.current_job or self.refresh_job()
        login = str(params.get("login") or self.wallet)
        return {
            "id": msg_id,
            "jsonrpc": "2.0",
            "error": None,
            "result": {
                "id": login[:32] or "poc",
                "job": job.stratum_params(),
                "status": "OK",
            },
        }

    def handle_submit(self, msg_id: Any, params: Dict[str, Any]) -> Dict[str, Any]:
        job_id = str(params.get("job_id") or "")
        nonce = str(params.get("nonce") or "")
        result = str(params.get("result") or "")
        job = self.jobs.get(job_id) or self.current_job
        if job is None:
            with self._lock:
                self.stats["rejected"] += 1
            return {
                "id": msg_id,
                "jsonrpc": "2.0",
                "error": {"code": -1, "message": "Unknown job"},
            }
        eval_result = self.evaluate_share(job, nonce, result)
        # Accept the Stratum share if PoC hits (aux) OR RandomX meets share target.
        share_rx = bool(result) and hash_meets_difficulty(result, job.share_diff)
        accepted = eval_result["poc_ok"] or share_rx
        if not accepted:
            with self._lock:
                self.stats["rejected"] += 1
            return {
                "id": msg_id,
                "jsonrpc": "2.0",
                "error": {"code": -1, "message": "Low difficulty share"},
                "poc": eval_result,
            }
        return {
            "id": msg_id,
            "jsonrpc": "2.0",
            "error": None,
            "result": {"status": "OK"},
            "poc": eval_result,
        }

    def dispatch(self, msg: Dict[str, Any]) -> Dict[str, Any]:
        method = msg.get("method")
        msg_id = msg.get("id")
        params = msg.get("params") or {}
        if method == "login":
            return self.handle_login(msg_id, params if isinstance(params, dict) else {})
        if method == "submit":
            return self.handle_submit(msg_id, params if isinstance(params, dict) else {})
        if method == "keepalived":
            return {"id": msg_id, "jsonrpc": "2.0", "error": None, "result": {"status": "KEEPALIVED"}}
        if method == "getjob":
            job = self.refresh_job()
            return {"id": msg_id, "jsonrpc": "2.0", "error": None, "result": job.stratum_params()}
        return {"id": msg_id, "jsonrpc": "2.0", "error": {"code": -32601, "message": "Unknown method"}}


class StratumServer:
    def __init__(self, proxy: MergeMiningProxy, host: str = "127.0.0.1", port: int = 4444) -> None:
        self.proxy = proxy
        self.host = host
        self.port = port
        self.running = False
        self.sock: Optional[socket.socket] = None
        self.bound_port: Optional[int] = None

    def start(self) -> int:
        self.running = True
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self.sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self.sock.bind((self.host, self.port))
        self.bound_port = int(self.sock.getsockname()[1])
        self.port = self.bound_port
        self.sock.listen(16)
        self.sock.settimeout(0.5)
        threading.Thread(target=self._accept, daemon=True).start()
        threading.Thread(target=self._refresh_loop, daemon=True).start()
        return self.port

    def stop(self) -> None:
        self.running = False
        if self.sock is not None:
            try:
                self.sock.close()
            except OSError:
                pass

    def _refresh_loop(self) -> None:
        while self.running:
            time.sleep(8)
            if self.running:
                self.proxy.refresh_job()

    def _accept(self) -> None:
        while self.running and self.sock is not None:
            try:
                conn, _addr = self.sock.accept()
            except socket.timeout:
                continue
            except OSError:
                break
            threading.Thread(target=self._client, args=(conn,), daemon=True).start()

    def _client(self, conn: socket.socket) -> None:
        conn.settimeout(30)
        buf = b""
        try:
            while self.running:
                chunk = conn.recv(4096)
                if not chunk:
                    break
                buf += chunk
                while b"\n" in buf:
                    line, buf = buf.split(b"\n", 1)
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        msg = json.loads(line.decode("utf-8"))
                    except json.JSONDecodeError:
                        continue
                    reply = self.proxy.dispatch(msg)
                    conn.sendall((json.dumps(reply) + "\n").encode("utf-8"))
                    if msg.get("method") == "login" and self.proxy.current_job:
                        # Push job notification (some miners expect it after login).
                        note = {
                            "jsonrpc": "2.0",
                            "method": "job",
                            "params": self.proxy.current_job.stratum_params(),
                        }
                        conn.sendall((json.dumps(note) + "\n").encode("utf-8"))
        except OSError:
            pass
        finally:
            conn.close()


def _recv_json_lines(sock: socket.socket, timeout: float = 3.0) -> List[Dict[str, Any]]:
    sock.settimeout(timeout)
    try:
        chunk = sock.recv(8192)
    except socket.timeout:
        return []
    if not chunk:
        return []
    out: List[Dict[str, Any]] = []
    for line in chunk.decode("utf-8").split("\n"):
        line = line.strip()
        if not line:
            continue
        try:
            out.append(json.loads(line))
        except json.JSONDecodeError:
            continue
    return out


def _recv_until_id(sock: socket.socket, want_id: Any, timeout: float = 3.0) -> Tuple[Dict[str, Any], List[Dict[str, Any]]]:
    deadline = time.time() + timeout
    collected: List[Dict[str, Any]] = []
    while time.time() < deadline:
        remaining = max(0.05, deadline - time.time())
        msgs = _recv_json_lines(sock, timeout=remaining)
        collected.extend(msgs)
        for m in msgs:
            if m.get("id") == want_id:
                return m, collected
    return ({}, collected)


def stratum_roundtrip(host: str, port: int, wallet: str, nonce: str = "0000000b") -> Dict[str, Any]:
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.settimeout(3)
    sock.connect((host, port))
    login = {
        "id": 1,
        "jsonrpc": "2.0",
        "method": "login",
        "params": {"login": wallet, "pass": "x", "agent": "poc-test"},
    }
    sock.sendall((json.dumps(login) + "\n").encode("utf-8"))
    login_resp, messages = _recv_until_id(sock, 1)
    job = (login_resp.get("result") or {}).get("job") or {}
    for m in messages:
        if m.get("method") == "job":
            job = m.get("params") or job
    submit = {
        "id": 2,
        "jsonrpc": "2.0",
        "method": "submit",
        "params": {
            "id": wallet[:8],
            "job_id": job.get("job_id"),
            "nonce": nonce,
            "result": "00" * 32,
        },
    }
    sock.sendall((json.dumps(submit) + "\n").encode("utf-8"))
    submit_resp, _ = _recv_until_id(sock, 2)
    sock.close()
    return {"login": login_resp, "submit": submit_resp, "job": job}


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="PoC + Monero Stratum merge-mining proxy")
    parser.add_argument("--wallet", default=os.environ.get("MONERO_WALLET", MINER_ADDRESS))
    parser.add_argument("--daemon", choices=sorted(DAEMON_PRESETS), help="Named daemon (triplebit = TLS :443)")
    parser.add_argument("--daemon-url", help="Explicit daemon base URL (https://xmr.triplebit.org:443)")
    parser.add_argument("--triplebit", action="store_true", help="Use Triplebit public TLS node")
    parser.add_argument("--monero-host", default="127.0.0.1")
    parser.add_argument("--monero-port", type=int, default=28081)
    parser.add_argument("--tls", action="store_true", help="Use https:// when building host:port URL")
    parser.add_argument("--listen-host", default="127.0.0.1")
    parser.add_argument("--listen-port", type=int, default=4444)
    parser.add_argument("--poc-difficulty", type=float, default=POC_SHARE_DIFFICULTY)
    parser.add_argument("--share-difficulty", type=int, default=1000)
    parser.add_argument("--rpc-login", help="user:pass for monerod rpc-login")
    parser.add_argument("--simulate", action="store_true")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--storage", default="public/treasure/poc_chain.json")
    parser.add_argument("--out", default="public/treasure/poc-merge-proxy.json")
    args = parser.parse_args(argv)

    rpc_user = rpc_pass = None
    if args.rpc_login and ":" in args.rpc_login:
        rpc_user, rpc_pass = args.rpc_login.split(":", 1)

    preset = "triplebit" if args.triplebit else args.daemon
    daemon_url = resolve_daemon_url(
        preset=preset,
        explicit=args.daemon_url,
        host=None if (preset or args.daemon_url) else args.monero_host,
        port=None if (preset or args.daemon_url) else args.monero_port,
        tls=args.tls,
    )

    proxy = MergeMiningProxy(
        wallet=args.wallet,
        daemon_url=daemon_url,
        poc_difficulty=args.poc_difficulty,
        share_difficulty=args.share_difficulty,
        simulate=args.simulate,
        rpc_user=rpc_user,
        rpc_password=rpc_pass,
        storage=None if args.simulate else args.storage,
    )

    if args.json or args.simulate:
        server = StratumServer(proxy, args.listen_host, 0 if args.simulate else args.listen_port)
        port = server.start()
        try:
            demo = stratum_roundtrip(args.listen_host, port, args.wallet)
            demo["daemon_url"] = daemon_url
            demo["stats"] = proxy.stats
            demo["honesty"] = HONESTY
            demo["stratum"] = f"{args.listen_host}:{port}"
            print(json.dumps(demo, indent=2))
            if args.out:
                out = Path(args.out)
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_text(json.dumps(demo, indent=2) + "\n", encoding="utf-8")
        finally:
            if args.simulate:
                server.stop()
        if args.simulate:
            return 0
        print(f"Stratum listening on {args.listen_host}:{port}", file=sys.stderr)
        print(HONESTY, file=sys.stderr)
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            server.stop()
        return 0

    server = StratumServer(proxy, args.listen_host, args.listen_port)
    port = server.start()
    print(f"PoC merge proxy Stratum on {args.listen_host}:{port}")
    print(f"daemon {proxy.daemon_url}  simulate={args.simulate}")
    print(HONESTY)
    print(f"xmrig -o {args.listen_host}:{port} -u {args.wallet} -p x -a rx/0 -k")
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        server.stop()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
