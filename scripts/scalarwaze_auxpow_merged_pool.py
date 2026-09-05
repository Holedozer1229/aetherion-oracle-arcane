#!/usr/bin/env python3
"""
Real merged-mining pool connector — BTC parent SHA256d + Namecoin AuxPoW.

Primary pool: SoloPool BTC+NMC (btc.solopool.eu:3333)
Username format: btcAddress.workerName.nmcAddress

Includes 8-hex vortex orchestra (1·2·17·35·46·53·62·63) in worker suffix and coinbase tag.

Honest rails:
  - Parent PoW = SHA256d on Bitcoin block header (pool work)
  - Namecoin rewards require valid AuxPoW commitment per NMC rules
  - CPU share odds on mainnet ≈ 0; this is a live connectivity + orchestration path

Usage:
  python3 scripts/scalarwaze_auxpow_merged_pool.py --diagnose
  python3 scripts/scalarwaze_auxpow_merged_pool.py --mine --seconds 30
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import socket
import struct
import sys
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_auxpow_header import (
    NAMECOIN_CHAIN_ID,
    build_namecoin_merged_commitment,
    sha256d,
)
from scripts.scalarwaze_hexagram_orchestra import (
    COINBASE_TAG,
    WORKER_SUFFIX,
    hexagram_orchestra_metadata,
)
from scripts.scalarwaze_merge_chipset import (
    MergeChipsetOrchestrator,
    build_job_context,
    hunt_sha256d_advanced,
)

ARTIFACT = ROOT / "public/treasure/scalarwaze-auxpow-merged-live.json"

MERGED_POOLS: Dict[str, Dict[str, Any]] = {
    "solopool-btc-nmc": {
        "host": "btc.solopool.eu",
        "port": 3337,
        "label": "SoloPool BTC+NMC merged mining (main BTC stratum)",
        "parent": "Bitcoin SHA256d",
        "aux": "Namecoin AuxPoW",
        "usernameFormat": "btcAddress.workerName.nmcAddress",
        "reachable": True,
        "note": "Port 3337 = BTC solo + NMC merge; 3333 may reject authorize",
    },
    "emercoin-nmc": {
        "host": "nmc.emercoin.com",
        "port": 3333,
        "label": "Emercoin Namecoin stratum (fallback)",
        "parent": "Bitcoin SHA256d",
        "aux": "Namecoin",
        "usernameFormat": "nmcAddress.worker",
        "reachable": False,
        "note": "DNS often fails from cloud VMs",
    },
}

DEFAULT_POOL = "solopool-btc-nmc"
DEFAULT_BTC = os.environ.get("BTC_PAYOUT_ADDRESS", "13ShSVf84kochi9VqHLR8kv5L6rEfmxJzT")
DEFAULT_NMC = os.environ.get("NMC_PAYOUT_ADDRESS", "NJctztfiXxn7r7zhL")


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def build_merged_username(
    btc_address: str,
    nmc_address: str,
    worker: str = WORKER_SUFFIX,
) -> str:
    """SoloPool merged-mining username: btc.worker.nmc"""
    return f"{btc_address}.{worker}.{nmc_address}"


def probe_tcp(host: str, port: int, timeout: float = 5.0) -> Dict[str, Any]:
    try:
        sock = socket.create_connection((host, port), timeout=timeout)
        sock.close()
        return {"ok": True}
    except OSError as exc:
        return {"ok": False, "error": str(exc)}


def share_target_from_difficulty(difficulty: float) -> int:
    if difficulty <= 0:
        difficulty = 1.0
    max_target = 0x00000000FFFF0000000000000000000000000000000000000000000000000000
    return int(max_target / difficulty)


def block_target_from_nbits(nbits: int) -> int:
    """Network block target from compact bits (job nbits field)."""
    from scripts.scalarwaze_auxpow_header import bits_to_target

    return int.from_bytes(bits_to_target(nbits), "big")


def block_target_from_job(job: Dict[str, Any]) -> int:
    nbits = int(job.get("nbits") or "1d00ffff", 16)
    return block_target_from_nbits(nbits)


def job_block_metadata(job: Dict[str, Any]) -> Dict[str, Any]:
    nbits = int(job.get("nbits") or "1d00ffff", 16)
    target_int = block_target_from_nbits(nbits)
    return {
        "jobId": str(job.get("job_id", "")),
        "prevHash": str(job.get("prev_hash", ""))[:16] + "…",
        "nbits": format(nbits, "08x"),
        "blockTargetBits": target_int.bit_length(),
        "blockTargetHex": hex(target_int)[:22] + "…",
    }


def count_leading_zero_bits(hash_be: bytes) -> int:
    """Leading zero bits in big-endian hash (mining progress metric)."""
    bits = 0
    for byte in hash_be:
        if byte == 0:
            bits += 8
            continue
        for shift in range(7, -1, -1):
            if byte & (1 << shift):
                break
            bits += 1
        break
    return bits


def hash_meets_share_target(hash_be: bytes, target_int: int) -> bool:
    h = int.from_bytes(hash_be, "big")
    return h <= target_int


def compute_merkle_root(coinbase_hash_be: bytes, merkle_branch: List[str]) -> bytes:
    current = coinbase_hash_be
    for branch in merkle_branch:
        sibling = bytes.fromhex(branch)[::-1]
        current = sha256d(current + sibling)
    return current


def build_header_from_job(
    job: Dict[str, Any],
    extranonce1: str,
    extranonce2: str,
    ntime: str,
    nonce: int,
) -> bytes:
    coinbase_hex = job["coinb1"] + extranonce1 + extranonce2 + job["coinb2"]
    coinbase = bytes.fromhex(coinbase_hex)
    coinbase_hash = sha256d(coinbase)
    merkle_root = compute_merkle_root(coinbase_hash, job.get("merkle_branch") or [])
    version = int(job.get("version") or "20000000", 16)
    prev_hash = bytes.fromhex(job["prev_hash"])[::-1]
    nbits = int(job.get("nbits") or "1d00ffff", 16)
    ntime_i = int(ntime, 16) if isinstance(ntime, str) else int(ntime)
    return (
        struct.pack("<I", version)
        + prev_hash
        + merkle_root
        + struct.pack("<I", ntime_i)
        + struct.pack("<I", nbits)
        + struct.pack("<I", nonce)
    )


class MergedMiningStratumClient:
    """Bitcoin stratum for merged-mining pools (SoloPool BTC+NMC)."""

    def __init__(
        self,
        host: str,
        port: int,
        username: str,
        password: str = "x",
        agent: str = "scalarwaze-auxpow-merged/1.0",
        debug: bool = False,
    ) -> None:
        self.host = host
        self.port = port
        self.username = username
        self.password = password
        self.agent = agent
        self.debug = debug
        self.sock: Optional[socket.socket] = None
        self.running = False
        self.authorized = False
        self.subscribed = False
        self.job: Optional[Dict[str, Any]] = None
        self.difficulty = 1.0
        self.extranonce1 = ""
        self.extranonce2_size = 4
        self._msg_id = 0
        self._lock = threading.Lock()
        self.messages: List[Dict[str, Any]] = []
        self.last_error: Optional[str] = None
        self._listener: Optional[threading.Thread] = None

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
        with self._lock:
            self.sock.sendall(line.encode())
        self._log(f"→ {line.strip()}")

    def connect(self) -> None:
        self.sock = socket.create_connection((self.host, self.port), timeout=15)
        self.running = True
        self._listener = threading.Thread(target=self._listen, daemon=True)
        self._listener.start()
        sub_id = self._next_id()
        self._send({"id": sub_id, "method": "mining.subscribe", "params": [self.agent]})
        auth_id = self._next_id()
        self._send({
            "id": auth_id,
            "method": "mining.authorize",
            "params": [self.username, self.password],
        })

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
                self.last_error = str(exc)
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
        elif isinstance(msg.get("result"), list) and msg.get("id") is not None:
            result = msg["result"]
            if len(result) >= 2 and isinstance(result[1], str):
                self.extranonce1 = result[1]
            if len(result) >= 3 and isinstance(result[2], int):
                self.extranonce2_size = result[2]
            self.subscribed = True
        elif msg.get("id") is not None and "result" in msg:
            if msg.get("result") is True:
                self.authorized = True
            elif msg.get("result") is False:
                self.authorized = False

    def wait_ready(self, timeout: float = 15.0) -> bool:
        deadline = time.time() + timeout
        while time.time() < deadline:
            if self.subscribed and self.authorized:
                return True
            time.sleep(0.05)
        return self.subscribed

    def wait_job(self, timeout: float = 20.0) -> bool:
        deadline = time.time() + timeout
        while time.time() < deadline:
            if self.job:
                return True
            time.sleep(0.05)
        return self.job is not None

    def submit_share(
        self,
        job_id: str,
        extranonce2: str,
        ntime: str,
        nonce_hex: str,
    ) -> int:
        req_id = self._next_id()
        self._send({
            "id": req_id,
            "method": "mining.submit",
            "params": [self.username, job_id, extranonce2, ntime, nonce_hex],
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

    def stop(self) -> None:
        self.running = False
        if self.sock:
            try:
                self.sock.close()
            except OSError:
                pass
            self.sock = None


def hunt_pool_shares(
    client: MergedMiningStratumClient,
    max_hashes: int = 20_000,
    use_advanced: bool = True,
    workers: Optional[int] = None,
) -> Dict[str, Any]:
    if not client.job:
        return {"error": "no job", "hashesTried": 0}

    job = client.job
    target = share_target_from_difficulty(client.difficulty)
    extranonce2 = "0" * (client.extranonce2_size * 2)

    def _rebuild_ctx(en2: str):
        return build_job_context(job, client.extranonce1, en2, client.difficulty, target)

    ctx = _rebuild_ctx(extranonce2)
    orchestrator = MergeChipsetOrchestrator(job_seal=ctx.job_seal, poc=0.53)
    orchestrator.bind_job(ctx.job_seal)

    if use_advanced:
        hunt = hunt_sha256d_advanced(
            ctx,
            orchestrator,
            max_hashes=max_hashes,
            workers=workers,
            extranonce2_lanes_count=4,
            rebuild_ctx_fn=_rebuild_ctx,
        )
    else:
        hunt = {"hashesTried": 0, "hashesPerSec": 0, "localShareHits": 0, "hits": []}
        start = time.perf_counter()
        for i in range(max_hashes):
            header = build_header_from_job(job, client.extranonce1, extranonce2, ctx.ntime, i)
            hash_be = sha256d(header)
            if hash_meets_share_target(hash_be, target):
                hunt["hits"] = [{
                    "nonce": i,
                    "nonceHex": format(i, "08x"),
                    "hashHex": hash_be[::-1].hex(),
                    "extranonce2": extranonce2,
                }]
                hunt["localShareHits"] = 1
                break
        hunt["hashesTried"] = max_hashes if not hunt.get("hits") else hunt["hits"][0]["nonce"] + 1
        hunt["hashesPerSec"] = round(hunt["hashesTried"] / max(time.perf_counter() - start, 1e-9), 2)
        hunt["bestHash"] = "f" * 64

    submissions: List[Dict[str, Any]] = []
    for hit in hunt.get("hits", []):
        req_id = client.submit_share(
            job["job_id"],
            hit.get("extranonce2", extranonce2),
            ctx.ntime,
            hit["nonceHex"],
        )
        resp = client.wait_submit_response(req_id, timeout=6.0)
        submissions.append({**hit, "poolResponse": resp})

    hash_be = bytes.fromhex(hunt.get("bestHash", "ff" * 32))[::-1] if hunt.get("bestHash") else b"\xff" * 32
    nmc_commitment = build_namecoin_merged_commitment(hash_be).hex()

    return {
        "hashesTried": hunt.get("hashesTried", 0),
        "hashesPerSec": hunt.get("hashesPerSec", 0),
        "difficulty": client.difficulty,
        "shareTargetBits": hex(target)[:18] + "…",
        "bestHash": hunt.get("bestHash", "f" * 64),
        "localShareHits": hunt.get("localShareHits", 0),
        "submissions": submissions,
        "poolAccepted": any(s.get("poolResponse", {}).get("accepted") for s in submissions),
        "advancedChipset": use_advanced,
        "workers": hunt.get("workers"),
        "extranonce2Lanes": hunt.get("extranonce2Lanes"),
        "chipsetTrace": hunt.get("chipsetTrace"),
        "namecoinCommitmentPreview": nmc_commitment[:40] + "…",
        "coinbaseTag": COINBASE_TAG,
    }


def diagnose_merged_pool(
    pool_id: str = DEFAULT_POOL,
    btc_address: str = DEFAULT_BTC,
    nmc_address: str = DEFAULT_NMC,
) -> Dict[str, Any]:
    pool = MERGED_POOLS.get(pool_id)
    if not pool:
        return {"error": f"unknown pool {pool_id}"}

    host, port = pool["host"], pool["port"]
    probe = probe_tcp(host, port)
    username = build_merged_username(btc_address, nmc_address)

    result: Dict[str, Any] = {
        "poolId": pool_id,
        "pool": f"{host}:{port}",
        "label": pool["label"],
        "tcpProbe": probe,
        "usernameFormat": pool["usernameFormat"],
        "usernamePreview": f"{btc_address[:12]}….{WORKER_SUFFIX}.{nmc_address[:12]}…",
        "hexagramOrchestra": hexagram_orchestra_metadata(),
        "namecoinChainId": NAMECOIN_CHAIN_ID,
    }

    if not probe.get("ok"):
        result["authorized"] = False
        result["error"] = probe.get("error")
        return result

    client = MergedMiningStratumClient(host, port, username)
    try:
        client.connect()
        ready = client.wait_ready(15.0)
        has_job = client.wait_job(15.0)
        result.update({
            "subscribed": client.subscribed,
            "authorized": client.authorized,
            "ready": ready,
            "hasJob": has_job,
            "difficulty": client.difficulty,
            "extranonce1Len": len(client.extranonce1),
            "extranonce2Size": client.extranonce2_size,
            "jobPreview": {k: str(v)[:40] for k, v in (client.job or {}).items()},
            "lastError": client.last_error,
        })
    except Exception as exc:
        result["error"] = str(exc)
    finally:
        client.stop()

    return result


def run_merged_session(
    pool_id: str = DEFAULT_POOL,
    btc_address: str = DEFAULT_BTC,
    nmc_address: str = DEFAULT_NMC,
    max_hashes: int = 25_000,
    seconds: float = 30.0,
    workers: Optional[int] = None,
    advanced: bool = True,
) -> Dict[str, Any]:
    pool = MERGED_POOLS[pool_id]
    host, port = pool["host"], pool["port"]
    username = build_merged_username(btc_address, nmc_address)

    client = MergedMiningStratumClient(host, port, username)
    hunt: Dict[str, Any] = {}
    diagnose: Dict[str, Any] = {}

    try:
        client.connect()
        client.wait_ready(15.0)
        client.wait_job(20.0)
        diagnose = {
            "subscribed": client.subscribed,
            "authorized": client.authorized,
            "hasJob": client.job is not None,
            "difficulty": client.difficulty,
        }
        deadline = time.time() + seconds
        total_tried = 0
        all_submissions: List[Dict[str, Any]] = []
        total_hps = 0.0
        hps_samples = 0
        while time.time() < deadline and client.job:
            burst = hunt_pool_shares(
                client,
                max_hashes=max_hashes // 3,
                use_advanced=advanced,
                workers=workers,
            )
            total_tried += burst.get("hashesTried", 0)
            if burst.get("hashesPerSec"):
                total_hps += burst["hashesPerSec"]
                hps_samples += 1
            all_submissions.extend(burst.get("submissions", []))
            if burst.get("poolAccepted"):
                hunt = burst
                break
            time.sleep(0.2)
        if not hunt:
            hunt = {
                "hashesTried": total_tried,
                "hashesPerSec": round(total_hps / max(hps_samples, 1), 2),
                "submissions": all_submissions,
                "poolAccepted": any(s.get("poolResponse", {}).get("accepted") for s in all_submissions),
                "advancedChipset": advanced,
            }
    except Exception as exc:
        diagnose["error"] = str(exc)
    finally:
        client.stop()

    return {
        "kind": "scalarwaze-auxpow-merged-live",
        "version": "1.0.0",
        "updatedAt": _utc(),
        "honesty": (
            "Live merged-mining pool session: parent SHA256d work from SoloPool BTC stratum. "
            "Namecoin AuxPoW rewards require pool-side aux commitment — hexagram orchestra "
            "(1·2·17·35·46·53·62·63) orchestrates gradual nonce progression. CPU mainnet odds ≈ 0; "
            "connectivity and share submit path only."
        ),
        "poolId": pool_id,
        "pool": pool,
        "hexagramOrchestra": hexagram_orchestra_metadata(),
        "mergeChipset": MergeChipsetOrchestrator(job_seal="live").status(),
        "username": username,
        "btcPayout": btc_address[:16] + "…",
        "nmcPayout": nmc_address[:16] + "…",
        "diagnose": diagnose,
        "hunt": hunt,
        "rails": [
            "SoloPool username: btcAddress.worker.nmcAddress",
            "8-hex vortex: 1 Creative · 2 Receptive · 17·35·46·53·62 merge arc · 63 After Completion",
            "Full advanced chipset: 7 AQAI modes + parallel SHA256d lanes",
            "Namecoin chain id 0x0001 + fabe6d6d merged-mining magic",
            "NOT RandomX — Monero unrelated",
        ],
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Merged-mining pool — BTC+NMC + hexagram orchestra")
    parser.add_argument("--pool", default=DEFAULT_POOL, choices=list(MERGED_POOLS.keys()))
    parser.add_argument("--diagnose", action="store_true")
    parser.add_argument("--mine", action="store_true")
    parser.add_argument("--hashes", type=int, default=25_000)
    parser.add_argument("--seconds", type=float, default=30.0)
    parser.add_argument("--workers", type=int, default=None, help="Parallel SHA256d lanes")
    parser.add_argument("--no-advanced", action="store_true", help="Disable full advanced chipset")
    parser.add_argument("--btc", default=DEFAULT_BTC)
    parser.add_argument("--nmc", default=DEFAULT_NMC)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    print("=" * 60)
    print("MERGED MINING — SoloPool BTC+NMC + 8-hex vortex (hex8vortex)")
    print("=" * 60)

    if args.mine:
        report = run_merged_session(
            pool_id=args.pool,
            btc_address=args.btc,
            nmc_address=args.nmc,
            max_hashes=args.hashes,
            seconds=args.seconds,
            workers=args.workers,
            advanced=not args.no_advanced,
        )
    else:
        report = diagnose_merged_pool(args.pool, args.btc, args.nmc)

    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        orch = report.get("hexagramOrchestra") or hexagram_orchestra_metadata()
        nums = orch.get("numbers", [1, 2, 17, 35, 46, 53, 62, 63])
        print(f"8-hex vortex: {nums}")
        if "tcpProbe" in report:
            print(f"TCP: {report['tcpProbe']}  Authorized: {report.get('authorized')}")
        if report.get("hunt"):
            h = report["hunt"]
            print(f"Hashes: {h.get('hashesTried')} @ {h.get('hashesPerSec', '?')} H/s  Pool accepted: {h.get('poolAccepted')}")
        print(f"Wrote {ARTIFACT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
