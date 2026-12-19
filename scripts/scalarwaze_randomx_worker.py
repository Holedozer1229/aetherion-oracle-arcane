#!/usr/bin/env python3
"""
Desktop RandomX worker for ScalarWaze iOS / orchestrator miners.

Listens for newline-delimited JSON:
  {"blob": "<hex>", "nonce": <int>, "seed_hash": "<hex>", "height": <int>}

Returns:
  {"hash": "<hex>", "ok": true}

Requires a compatible ``randomx`` Python binding for real pool shares. The
PyPI native extension currently fails to link with MSVC on Windows; use a
compatible Linux environment for this worker or a native miner such as XMRig
on Windows. Without the binding, this worker falls back to SHA-256 for testing
only — pools will reject those shares. Set ``SCALARWAZE_RANDOMX_FULL_MEM=1``
to use the faster full dataset mode (about 2.5 GiB RAM); light mode is default.

Usage:
  python3 scripts/scalarwaze_randomx_worker.py --host 0.0.0.0 --port 9999
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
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
_CACHE_LOCK = threading.Lock()


def inject_nonce(blob_hex: str, nonce: int) -> bytes:
    blob = bytearray.fromhex(blob_hex)
    if len(blob) < NONCE_OFFSET + 4:
        raise ValueError("blob too short for nonce injection")
    struct.pack_into("<I", blob, NONCE_OFFSET, nonce & 0xFFFFFFFF)
    return bytes(blob)


def _randomx_vm_for_seed(seed_hash: str) -> Tuple[Any, bool]:
    """Return a RandomX VM for a 32-byte seed, if the binding is available."""
    if not _HAS_RANDOMX:
        return None, False
    if len(seed_hash) != 64:
        raise ValueError("expected a 32-byte RandomX seed in hex")
    try:
        key = bytes.fromhex(seed_hash)
    except ValueError as exc:
        raise ValueError("expected a 32-byte RandomX seed in hex") from exc
    if len(key) != 32:
        raise ValueError("expected a 32-byte RandomX seed in hex")
    cache_key = key.hex()
    with _CACHE_LOCK:
        if cache_key not in _CACHE:
            _CACHE.clear()
            full_mem = os.environ.get("SCALARWAZE_RANDOMX_FULL_MEM", "0").strip().lower() in {
                "1",
                "true",
                "yes",
                "on",
            }
            _CACHE[cache_key] = randomx.RandomX(
                key,
                full_mem=full_mem,
                secure=True,
                large_pages=False,
            )
        return _CACHE[cache_key], True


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
    vm, real = _randomx_vm_for_seed(seed_hash)
    if real and vm is not None:
        digest = vm(blob)
        if not isinstance(digest, bytes) or len(digest) != 32:
            raise RuntimeError("RandomX binding returned an invalid hash")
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
