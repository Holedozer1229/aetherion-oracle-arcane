#!/usr/bin/env python3
"""
Desktop RandomX worker for ScalarWaze iOS / orchestrator miners.

Listens for newline-delimited JSON:
  {"blob": "<hex>", "nonce": <int>, "seed_hash": "<hex>", "height": <int>}

Returns:
  {"hash": "<hex>", "ok": true}

Requires ``pip install randomx`` for real mainnet shares. Without it, falls
back to SHA-256 (testing only — pools will reject those shares).

Usage:
  python3 scripts/scalarwaze_randomx_worker.py --host 0.0.0.0 --port 9999
"""

from __future__ import annotations

import argparse
import hashlib
import json
import socket
import struct
import threading
from typing import Any, Dict, Optional, Tuple

try:
    import randomx  # type: ignore

    _HAS_RANDOMX = True
except ImportError:
    randomx = None  # type: ignore
    _HAS_RANDOMX = False

NONCE_OFFSET = 39
_CACHE: Dict[str, Any] = {}


def inject_nonce(blob_hex: str, nonce: int) -> bytes:
    blob = bytearray.fromhex(blob_hex)
    if len(blob) < NONCE_OFFSET + 4:
        raise ValueError("blob too short for nonce injection")
    struct.pack_into("<I", blob, NONCE_OFFSET, nonce & 0xFFFFFFFF)
    return bytes(blob)


def _dataset_for_seed(seed_hash: str) -> Tuple[Any, bool]:
    """Return (dataset, is_real_randomx)."""
    if not _HAS_RANDOMX:
        return None, False
    if seed_hash not in _CACHE:
        key = bytes.fromhex(seed_hash) if seed_hash else b"monero"
        cache = randomx.Cache(key)
        dataset = randomx.Dataset(cache)
        _CACHE[seed_hash] = dataset
    return _CACHE[seed_hash], True


def randomx_hash_blob(
    blob_hex: str,
    nonce: int,
    seed_hash: str = "",
    height: int = 0,
) -> Tuple[str, bool]:
    """
    Hash mining blob with nonce injected.

    Returns (hash_hex, is_real_randomx).
    """
    blob = inject_nonce(blob_hex, nonce)
    dataset, real = _dataset_for_seed(seed_hash)
    if real and dataset is not None:
        digest = randomx.calculate_hash(dataset, blob)
        return digest.hex(), True
    # Testing fallback — NOT valid for pool submission
    digest = hashlib.sha256(blob + struct.pack("<I", nonce)).digest()
    return digest.hex(), False


def handle_request(request: Dict[str, Any]) -> Dict[str, Any]:
    blob = str(request.get("blob", ""))
    nonce = int(request.get("nonce", 0))
    seed_hash = str(request.get("seed_hash", "") or "")
    height = int(request.get("height", 0) or 0)
    if not blob:
        return {"ok": False, "error": "missing blob"}
    try:
        hash_hex, real = randomx_hash_blob(blob, nonce, seed_hash=seed_hash, height=height)
        return {"hash": hash_hex, "ok": True, "real_randomx": real}
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def _handle_client(conn: socket.socket, addr: Tuple[str, int]) -> None:
    try:
        data = conn.recv(65536)
        if not data:
            return
        request = json.loads(data.decode("utf-8").strip())
        response = handle_request(request)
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
    mode = "RandomX" if _HAS_RANDOMX else "SHA-256 fallback (testing only)"
    print(f"ScalarWaze RandomX worker on {host}:{port} [{mode}]")
    while True:
        conn, addr = sock.accept()
        threading.Thread(target=_handle_client, args=(conn, addr), daemon=True).start()


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze desktop RandomX worker")
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=9999)
    args = parser.parse_args(argv)
    serve(args.host, args.port)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
