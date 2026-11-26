#!/usr/bin/env python3
"""TriFold SHA-256 batch throughput prototype; standard SHA-256 only."""
import argparse
import hashlib
import time
from concurrent.futures import ThreadPoolExecutor

LANES = 3

def sha256_one(data: bytes) -> bytes:
    return hashlib.sha256(data).digest()

def _lane(items):
    return [sha256_one(item) for item in items]

def sha256_batch_serial(items):
    return [sha256_one(item) for item in items]

def sha256_batch_trifold(items):
    """Hash independent inputs on three workers and retain input order."""
    items = list(items)
    if len(items) < LANES:
        return sha256_batch_serial(items)
    partitions = [items[i::LANES] for i in range(LANES)]
    with ThreadPoolExecutor(max_workers=LANES) as pool:
        parts = list(pool.map(_lane, partitions))
    # Re-interleave partitioned results to match original sequence.
    out = [None] * len(items)
    for lane_index, lane_items in enumerate(parts):
        for offset, digest in enumerate(lane_items):
            original_index = lane_index + offset * LANES
            out[original_index] = digest
    return out

def benchmark(count=10000, size=4096):
    if count < 1 or size < 0:
        raise ValueError("count must be >= 1 and size >= 0")
    payloads = [bytes([i % 251]) * size for i in range(count)]
    start = time.perf_counter()
    serial = sha256_batch_serial(payloads)
    serial_s = time.perf_counter() - start
    start = time.perf_counter()
    trifold = sha256_batch_trifold(payloads)
    trifold_s = time.perf_counter() - start
    if serial != trifold:
        raise AssertionError("TriFold digest mismatch!")
    return {
        "algorithm": "SHA-256 (hashlib reference)",
        "lanes": LANES,
        "count": count,
        "message_size_bytes": size,
        "serial_seconds": serial_s,
        "trifold_seconds": trifold_s,
        "serial_hashes_per_second": count / serial_s if serial_s else None,
        "trifold_hashes_per_second": count / trifold_s if trifold_s else None,
        "speedup": serial_s / trifold_s if trifold_s else None,
        "digests_identical": True,
        "note": "Measured on this run; batch throughput only. Not a single-message latency claim."
    }

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--count", type=int, default=10000)
    parser.add_argument("--size", type=int, default=4096)
    args = parser.parse_args()
    import json
    print(json.dumps(benchmark(args.count, args.size), indent=2))
