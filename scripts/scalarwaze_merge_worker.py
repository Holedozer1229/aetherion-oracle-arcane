#!/usr/bin/env python3
"""
Multi-algorithm desktop worker for ScalarWaze merge miner.

Listens for newline-delimited JSON batch requests:

  {
    "nonces": [1, 2, 3],
    "algos": ["randomx", "keccak", "blake2b"],
    "randomx": {"blob": "<hex>", "seed_hash": "<hex>", "height": 0},
    "generic": {"prev_hash": "<hex>", "ntime": "5f5e100"}
  }

Returns:

  {"ok": true, "hashes": {"randomx": ["<hex>", ...], "keccak": [...], "blake2b": [...]}}

RandomX uses proper blob nonce injection (mainnet-valid when ``randomx`` is installed).
Keccak and Blake2b use the generic prev_hash/ntime/nonce template from merge-miner
drafts (for altcoin stratum pools — not Monero).

Usage:
  python3 scripts/scalarwaze_merge_worker.py --host 0.0.0.0 --port 9999
"""

from __future__ import annotations

import argparse
import hashlib
import json
import socket
import sys
import threading
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_randomx_worker import randomx_hash_blob

HashFn = Callable[[int, Dict[str, Any]], str]


def keccak_hash(nonce: int, ctx: Dict[str, Any]) -> str:
    prev_hash = str(ctx.get("prev_hash", "0" * 64))
    ntime = str(ctx.get("ntime", "0"))
    data = f"{prev_hash}{ntime}{nonce:08x}".encode()
    return hashlib.sha3_256(data).digest().hex()


def blake2b_hash(nonce: int, ctx: Dict[str, Any]) -> str:
    prev_hash = str(ctx.get("prev_hash", "0" * 64))
    ntime = str(ctx.get("ntime", "0"))
    data = f"{prev_hash}{ntime}{nonce:08x}".encode()
    return hashlib.blake2b(data, digest_size=32).digest().hex()


def randomx_batch_hash(nonce: int, ctx: Dict[str, Any]) -> str:
    blob = str(ctx.get("blob", ""))
    seed_hash = str(ctx.get("seed_hash", "") or "")
    height = int(ctx.get("height", 0) or 0)
    if not blob:
        raise ValueError("randomx context missing blob")
    hash_hex, real = randomx_hash_blob(blob, nonce, seed_hash=seed_hash, height=height)
    if not real:
        raise ValueError("RandomX unavailable; refusing to use the SHA-256 fallback for pool mining")
    return hash_hex


ALGO_MAP: Dict[str, HashFn] = {
    "randomx": randomx_batch_hash,
    "keccak": keccak_hash,
    "blake2b": blake2b_hash,
}


def hash_batch(request: Dict[str, Any]) -> Dict[str, Any]:
    nonces = [int(n) for n in request.get("nonces", [])]
    algos = [str(a) for a in request.get("algos", [])]
    randomx_ctx = dict(request.get("randomx") or {})
    generic_ctx = dict(request.get("generic") or {})

    if not nonces:
        return {"ok": False, "error": "missing nonces"}
    if not algos:
        return {"ok": False, "error": "missing algos"}

    results: Dict[str, List[str]] = {}
    errors: Dict[str, str] = {}
    for algo in algos:
        fn = ALGO_MAP.get(algo)
        if fn is None:
            continue
        ctx = randomx_ctx if algo == "randomx" else generic_ctx
        hashes: List[str] = []
        try:
            for nonce in nonces:
                hashes.append(fn(nonce, ctx))
        except Exception as exc:
            errors[algo] = str(exc)
            continue
        results[algo] = hashes

    return {"ok": bool(results), "hashes": results, "errors": errors}


def _handle_client(conn: socket.socket, addr: Tuple[str, ...]) -> None:
    try:
        data = conn.recv(65536)
        if not data:
            return
        request = json.loads(data.decode("utf-8").strip())
        response = hash_batch(request)
        conn.sendall((json.dumps(response) + "\n").encode("utf-8"))
    except Exception as exc:
        err = json.dumps({"ok": False, "error": str(exc)}) + "\n"
        conn.sendall(err.encode("utf-8"))
    finally:
        conn.close()


def serve(host: str, port: int) -> None:
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind((host, port))
    sock.listen(32)
    print(f"ScalarWaze merge worker on {host}:{port}")
    print(f"Supported algos: {', '.join(ALGO_MAP)}")
    while True:
        conn, addr = sock.accept()
        threading.Thread(target=_handle_client, args=(conn, addr), daemon=True).start()


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze multi-algorithm merge worker")
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=9999)
    args = parser.parse_args(argv)
    serve(args.host, args.port)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
