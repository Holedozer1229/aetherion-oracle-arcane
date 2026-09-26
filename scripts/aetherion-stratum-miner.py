#!/usr/bin/env python3
"""
Aetherion Stratum Miner — URUU-guided Stratum v1 client.

Connects to solo.cat (or any standard Stratum pool) and hunts block headers
using the on-origin URUU recurrence. Dry-run by default; set STRATUM_LIVE=1
to submit shares.

Honesty: Python CPU mining on Bitcoin mainnet is astronomically unlikely to
find a block. This script is for protocol exercise, pool connectivity, and
Caduceus/URUU experimentation — not a production hashrate path.
"""

from __future__ import annotations

import hashlib
import json
import os
import socket
import struct
import sys
import threading
import time
from typing import Dict, List, Optional

# =============================================================================
# AETHERION / URUU CORE
# =============================================================================
GAMMA_1 = 14.1347
PHI = 1.61803398875
MASK = 0b111111


def rot3(x: int) -> int:
    return ((x << 3) | (x >> (6 - 3))) & MASK


def uruu_step(a: int, b: int) -> int:
    xor_part = b ^ rot3(a)
    and_part = b & a
    phi_term = int((PHI * and_part) % 64)
    return (xor_part ^ phi_term) & MASK


def compute_displacement(seq: List[int], duration: float = 0.5) -> float:
    if not seq:
        return 0.0
    xor_val = 0
    for h in seq:
        xor_val ^= h
    xor_norm = (xor_val / 63.0) * 2.0 - 1.0
    total_time = len(seq) * duration
    return xor_norm * total_time * 0.01


# =============================================================================
# BITCOIN UTILITIES
# =============================================================================
def pack_uint32(x: int) -> bytes:
    return struct.pack("<I", x & 0xFFFFFFFF)


def pack_uint16(x: int) -> bytes:
    return struct.pack("<H", x & 0xFFFF)


def hex_to_bytes(h: str) -> bytes:
    h = h.strip()
    if h.startswith("0x"):
        h = h[2:]
    return bytes.fromhex(h)


def bytes_to_hex(b: bytes) -> str:
    return b.hex()


def double_sha256(data: bytes) -> bytes:
    return hashlib.sha256(hashlib.sha256(data).digest()).digest()


def build_merkle_root(coinbase_hash: bytes, branches: List[str]) -> bytes:
    h = coinbase_hash
    for branch in branches:
        branch_bytes = hex_to_bytes(branch)
        if int.from_bytes(h[:4], "little") < int.from_bytes(branch_bytes[:4], "little"):
            h = double_sha256(h + branch_bytes)
        else:
            h = double_sha256(branch_bytes + h)
    return h


def parse_nbits(nbits: int) -> int:
    exponent = nbits >> 24
    mantissa = nbits & 0x00FFFFFF
    if exponent <= 3:
        return mantissa >> (8 * (3 - exponent))
    return mantissa << (8 * (exponent - 3))


def difficulty_to_target(difficulty: float) -> int:
    """Pool share difficulty → target (diff1 / difficulty)."""
    diff1 = 0x00000000FFFF0000000000000000000000000000000000000000000000000000
    if difficulty <= 0:
        return diff1
    return int(diff1 / difficulty)


# =============================================================================
# STRATUM CLIENT
# =============================================================================
class StratumClient:
    def __init__(
        self,
        wallet: str,
        host: str = "solo.cat",
        ports: Optional[List[int]] = None,
        live_submit: bool = False,
        max_attempts_per_job: int = 10_000,
    ):
        self.wallet = wallet
        self.host = host
        self.ports = ports or [4444, 3333]
        self.live_submit = live_submit
        self.max_attempts_per_job = max_attempts_per_job
        self.sock: Optional[socket.socket] = None
        self.port = self.ports[0]
        self.buffer = ""
        self.req_id = 0
        self.pending: Dict[int, str] = {}
        self.running = False
        self.last_activity = 0.0
        self.extranonce1 = b""
        self.extranonce2_size = 4
        self.difficulty = 1.0
        self.share_target = difficulty_to_target(1.0)
        self.job_id: Optional[str] = None
        self.prev_hash = b""
        self.coinbase1 = b""
        self.coinbase2 = b""
        self.merkle_branches: List[str] = []
        self.version = 0
        self.nbits = 0
        self.ntime = 0
        self.block_target = 0
        self.clean_jobs = True
        self.mining_thread: Optional[threading.Thread] = None
        self.receiver_thread: Optional[threading.Thread] = None
        self.job_lock = threading.Lock()
        self.seq: List[int] = []

    def connect(self) -> bool:
        if self.sock:
            try:
                self.sock.close()
            except OSError:
                pass
        self.sock = None
        for port in self.ports:
            for attempt in range(3):
                try:
                    print(f"🔗 Connecting to {self.host}:{port} (attempt {attempt + 1})...", flush=True)
                    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
                    sock.settimeout(30.0)
                    sock.connect((self.host, port))
                    self.sock = sock
                    self.port = port
                    print(f"✅ Connected to {self.host}:{port}", flush=True)
                    self.running = True
                    self.last_activity = time.time()
                    if not self.receiver_thread or not self.receiver_thread.is_alive():
                        self.receiver_thread = threading.Thread(target=self._receiver, daemon=True)
                        self.receiver_thread.start()
                    return True
                except socket.timeout:
                    print(f"⏳ Timeout on {port} (attempt {attempt + 1})", flush=True)
                    time.sleep(2 ** attempt)
                except OSError as e:
                    print(f"⚠️ Error on {port}: {e}", flush=True)
                    break
            print(f"❌ Could not connect to {self.host}:{port}", flush=True)
        print("❌ All connection attempts failed.", flush=True)
        self.running = False
        return False

    def _send(self, data: dict) -> None:
        if not self.sock:
            return
        payload = json.dumps(data) + "\n"
        self.sock.sendall(payload.encode())
        self.last_activity = time.time()

    def _send_ping(self) -> None:
        self.req_id += 1
        self.pending[self.req_id] = "ping"
        self._send({"id": self.req_id, "method": "mining.ping", "params": []})
        print("🏓 Ping sent", flush=True)

    def subscribe(self) -> None:
        self.req_id += 1
        self.pending[self.req_id] = "subscribe"
        print("📤 Sending mining.subscribe...", flush=True)
        self._send({
            "id": self.req_id,
            "method": "mining.subscribe",
            "params": ["aetherion-miner/1.0"],
        })

    def authorize(self) -> None:
        self.req_id += 1
        self.pending[self.req_id] = "authorize"
        print(f"📤 Sending mining.authorize for {self.wallet}...", flush=True)
        self._send({
            "id": self.req_id,
            "method": "mining.authorize",
            "params": [self.wallet, ""],
        })

    def submit(self, job_id: str, extra_nonce2: bytes, ntime: int, nonce: int) -> None:
        if not self.live_submit:
            print(
                f"🧪 DRY-RUN share (set STRATUM_LIVE=1 to submit): "
                f"job={job_id[:8]}… en2={bytes_to_hex(extra_nonce2)} ntime={ntime:08x} nonce={nonce:08x}",
                flush=True,
            )
            return
        self.req_id += 1
        self.pending[self.req_id] = "submit"
        en2_hex = bytes_to_hex(extra_nonce2).zfill(self.extranonce2_size * 2)
        self._send({
            "id": self.req_id,
            "method": "mining.submit",
            "params": [
                self.wallet,
                job_id,
                en2_hex,
                f"{ntime:08x}",
                f"{nonce:08x}",
            ],
        })

    def _receiver(self) -> None:
        while self.running and self.sock:
            try:
                data = self.sock.recv(4096).decode(errors="replace")
                if not data:
                    print("⚠️ Connection closed by remote.", flush=True)
                    self.running = False
                    break
                self.buffer += data
                self.last_activity = time.time()
                while "\n" in self.buffer:
                    line, self.buffer = self.buffer.split("\n", 1)
                    if not line.strip():
                        continue
                    preview = line[:120] + ("..." if len(line) > 120 else "")
                    print(f"📩 RAW: {preview}", flush=True)
                    try:
                        msg = json.loads(line)
                    except json.JSONDecodeError:
                        print(f"⚠️ Invalid JSON: {line}", flush=True)
                        continue
                    self._handle_message(msg)
            except socket.timeout:
                if time.time() - self.last_activity > 60:
                    self._send_ping()
                continue
            except OSError as e:
                print(f"⚠️ Receiver error: {e}", flush=True)
                self.running = False
                break

    def _handle_message(self, msg: dict) -> None:
        if "id" in msg and msg["id"] is not None:
            req_kind = self.pending.pop(msg["id"], "unknown")
            if msg.get("error"):
                print(f"❌ Error ({req_kind} id={msg['id']}): {msg['error']}", flush=True)
                return
            result = msg.get("result")
            if req_kind == "subscribe" and isinstance(result, list):
                if len(result) >= 2:
                    self.extranonce1 = hex_to_bytes(result[1])
                if len(result) >= 3:
                    self.extranonce2_size = int(result[2])
                print(
                    f"✅ Subscribed: extranonce1={bytes_to_hex(self.extranonce1)}, "
                    f"en2_size={self.extranonce2_size}",
                    flush=True,
                )
            elif req_kind == "authorize":
                if result is True:
                    print("✅ Authorized", flush=True)
                else:
                    print("❌ Authorization failed", flush=True)
            elif req_kind == "submit":
                if result is True:
                    print("✅ Share submitted successfully!", flush=True)
                else:
                    print("❌ Share submission rejected", flush=True)
            elif req_kind == "ping":
                print("🏓 Ping acknowledged", flush=True)
            return

        method = msg.get("method")
        if method == "mining.notify":
            self._on_notify(msg["params"])
        elif method == "mining.set_difficulty":
            self.difficulty = float(msg["params"][0])
            self.share_target = difficulty_to_target(self.difficulty)
            print(f"⚙️ Share difficulty {self.difficulty} (target bits ~{self.share_target.bit_length()})", flush=True)
        elif method == "mining.pong":
            print("🏓 Pong received", flush=True)
        else:
            if method:
                print(f"ℹ️ Unhandled method: {method}", flush=True)

    def _on_notify(self, params: List) -> None:
        with self.job_lock:
            self.job_id = params[0]
            prev_hash_hex = params[1]
            coinbase1_hex = params[2]
            coinbase2_hex = params[3]
            self.merkle_branches = list(params[4])
            version_hex = params[5]
            nbits_hex = params[6]
            ntime_hex = params[7]
            self.clean_jobs = bool(params[8]) if len(params) > 8 else True

            self.prev_hash = hex_to_bytes(prev_hash_hex)[::-1]
            self.coinbase1 = hex_to_bytes(coinbase1_hex)
            self.coinbase2 = hex_to_bytes(coinbase2_hex)
            self.version = int(version_hex, 16)
            self.nbits = int(nbits_hex, 16)
            self.ntime = int(ntime_hex, 16)
            self.block_target = parse_nbits(self.nbits)

            print(
                f"⛏️ New job {self.job_id[:8]}… nbits={nbits_hex} "
                f"share_diff={self.difficulty}",
                flush=True,
            )

            seed = int(prev_hash_hex[:8], 16) & MASK
            self.seq = [seed & MASK, (~seed) & MASK]
            for _ in range(2):
                self.seq.append(uruu_step(self.seq[-2], self.seq[-1]))

            job_id = self.job_id
        if self.mining_thread and self.mining_thread.is_alive():
            return
        self.mining_thread = threading.Thread(target=self._mine_loop, args=(job_id,), daemon=True)
        self.mining_thread.start()

    def _mine_loop(self, job_id: str) -> None:
        attempt = 0
        while self.running:
            with self.job_lock:
                if self.job_id != job_id:
                    break
                prev_hash = self.prev_hash
                coinbase1 = self.coinbase1
                coinbase2 = self.coinbase2
                merkle_branches = list(self.merkle_branches)
                version = self.version
                nbits = self.nbits
                base_ntime = self.ntime
                share_target = self.share_target
                block_target = self.block_target
                extranonce1 = self.extranonce1
                en2_size = self.extranonce2_size
                seq = list(self.seq)

            disp = compute_displacement(seq[-6:])
            ntime = base_ntime + int(disp * 100)
            ntime = max(base_ntime - 7200, min(base_ntime + 7200, ntime))
            version_roll = (version & 0x00FFFFFF) | ((attempt % 3) * 0x01000000)

            en2_int = ((seq[-1] << 8) | (attempt & 0xFF)) & ((1 << (en2_size * 8)) - 1)
            extra_nonce2 = en2_int.to_bytes(en2_size, byteorder="big")

            coinbase = coinbase1 + extranonce1 + extra_nonce2 + coinbase2
            coinbase_hash = double_sha256(coinbase)
            merkle_root = build_merkle_root(coinbase_hash, merkle_branches)

            xor_val = 0
            for h in seq[-4:]:
                xor_val ^= h
            nonce = (attempt << 16) | ((xor_val & 0xFF) << 8) | (seq[-1] & 0xFF)

            header = (
                pack_uint32(version_roll)
                + prev_hash
                + merkle_root[::-1]
                + pack_uint32(ntime)
                + pack_uint32(nbits)
                + pack_uint32(nonce)
            )
            hash_int = int.from_bytes(double_sha256(header)[::-1], "big")

            if hash_int < share_target:
                label = "BLOCK" if hash_int < block_target else "SHARE"
                print(
                    f"🎯 {label} candidate! nonce={nonce:08x} en2={bytes_to_hex(extra_nonce2)}",
                    flush=True,
                )
                self.submit(job_id, extra_nonce2, ntime, nonce)
                if hash_int < block_target:
                    break

            next_state = uruu_step(seq[-2], seq[-1])
            seq.append(next_state)
            if len(seq) > 8:
                seq.pop(0)

            with self.job_lock:
                if self.job_id == job_id:
                    self.seq = seq

            attempt += 1
            if attempt >= self.max_attempts_per_job:
                new_seed = (seq[-1] + int(abs(disp) * 10)) & MASK
                seq[:] = [new_seed, (~new_seed) & MASK]
                attempt = 0

            if attempt % 10 == 0:
                time.sleep(0.001)

        print("⏳ Mining loop finished for this job.", flush=True)

    def shutdown(self) -> None:
        self.running = False
        if self.sock:
            try:
                self.sock.close()
            except OSError:
                pass


def main() -> int:
    wallet = os.environ.get("STRATUM_WALLET") or (sys.argv[1] if len(sys.argv) > 1 else "")
    if not wallet:
        print("Usage: STRATUM_WALLET=<btc_address> python3 scripts/aetherion-stratum-miner.py")
        print("   or: python3 scripts/aetherion-stratum-miner.py <BITCOIN_ADDRESS>")
        return 1

    host = os.environ.get("STRATUM_HOST", "solo.cat")
    ports_raw = os.environ.get("STRATUM_PORTS", "4444,3333")
    ports = [int(p.strip()) for p in ports_raw.split(",") if p.strip()]
    live = os.environ.get("STRATUM_LIVE", "").strip() in ("1", "true", "yes")
    max_attempts = int(os.environ.get("STRATUM_MAX_ATTEMPTS", "10000"))

    print("╔══════════════════════════════════════════════════════════════╗")
    print("║  AETHERION STRATUM MINER — URUU-guided (honest CPU path)        ║")
    print("╚══════════════════════════════════════════════════════════════╝")
    print(f"Pool:     {host}:{ports}")
    print(f"Wallet:   {wallet}")
    print(f"Submit:   {'live' if live else 'dry-run (STRATUM_LIVE=1 to submit shares)'}")
    print("Note:     Mainnet BTC blocks from Python CPU are not realistically expected.")
    print("")

    miner = StratumClient(wallet, host=host, ports=ports, live_submit=live, max_attempts_per_job=max_attempts)
    if not miner.connect():
        return 1

    miner.subscribe()
    time.sleep(1)
    miner.authorize()

    print("🪄 Sphinx Core online. Mining with Aetherion… (dots = alive)", flush=True)

    try:
        while True:
            sys.stdout.write(".")
            sys.stdout.flush()
            time.sleep(1)
            if not miner.running:
                print("\n⚠️ Connection lost — reconnecting…", flush=True)
                if miner.connect():
                    miner.subscribe()
                    time.sleep(1)
                    miner.authorize()
                    print("🪄 Reconnected.", flush=True)
                else:
                    print("❌ Reconnection failed. Retrying in 10s…", flush=True)
                    time.sleep(10)
    except KeyboardInterrupt:
        print("\nShutting down…", flush=True)
        miner.shutdown()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
