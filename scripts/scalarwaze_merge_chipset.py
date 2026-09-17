#!/usr/bin/env python3
"""
Merge-miner chipset — fullest advanced orchestration for SHA256d merged mining.

Combines all 7 AQAI advanced modes + hexagram 53 (漸) + parallel SHA256d lanes.
Hash algorithm unchanged — orchestration only (honest rails).

Modes: unity-field, twin-braid, skin-edge, ep-switch, pom-epoch, sphinx-fold, octonion-lane
Constants: λ=0.33333333326, θ₀=75/17, φ₀=arctan(2)

Usage:
  from scripts.scalarwaze_merge_chipset import MergeChipsetOrchestrator, hunt_sha256d_advanced
"""

from __future__ import annotations

import hashlib
import os
import struct
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from dataclasses import dataclass, field
from typing import Any, Dict, Iterator, List, Optional, Tuple

from scripts.scalarwaze_auxpow_header import sha256d
from scripts.scalarwaze_chipset_advanced import (
    ADVANCED_MODES,
    CHIPSET_ADVANCED_HONESTY,
    CHIPSET_LAMBDA,
    PHASE_ATAN2,
    THETA_75_17,
    ChipsetAdvancedSearcher,
    skin_localize_weights,
)
from scripts.scalarwaze_hexagram_orchestra import (
    MERGE_HEXAGRAM_NUMBERS,
    VORTEX_SIZE,
    WORKER_SUFFIX,
    active_hexagram,
    blend_chipset_nonce,
    hexagram_orchestra_metadata,
    orchestra_poc,
)

MERGE_CHIPSET_KIND = "scalarwaze-merge-chipset"
MERGE_CHIPSET_VERSION = "1.3.0"

MERGE_CHIPSET_HONESTY = (
    "Merge chipset applies full advanced AQAI orchestration + 8-hex vortex "
    "(1·2·17·35·46·53·62·63: 乾坤 → merge arc → 既济) to SHA256d parent header "
    "nonce/extranonce search. PoW hash is unchanged; lanes reorder search only."
)


def _sha256d_from_prefix(prefix: bytes, nonce: int) -> bytes:
    """Hash 80-byte header where last 4 bytes are nonce (little-endian)."""
    header = prefix + struct.pack("<I", nonce)
    return sha256d(header)


def _sha256d_batch_turbo(prefix: bytes, nonces: List[int]) -> List[Tuple[int, bytes]]:
    """Tight SHA256d loop — reuse 80-byte buffer (push-limit path)."""
    header = bytearray(prefix) + bytearray(4)
    digest = hashlib.sha256
    out: List[Tuple[int, bytes]] = []
    pack = struct.pack
    for n in nonces:
        header[76:80] = pack("<I", n)
        h = digest(digest(header).digest()).digest()
        out.append((n, h))
    return out


def _sha256d_linear_scan(
    prefix: bytes,
    count: int,
    start_nonce: int = 0,
) -> Iterator[Tuple[int, bytes]]:
    """Fastest path — linear nonce sweep, no list materialization."""
    header = bytearray(prefix) + bytearray(4)
    digest = hashlib.sha256
    pack = struct.pack
    for i in range(count):
        nonce = (start_nonce + i) & 0xFFFFFFFF
        header[76:80] = pack("<I", nonce)
        yield nonce, digest(digest(header).digest()).digest()


def _sha256d_batch_worker(args: Tuple[bytes, List[int]]) -> List[Tuple[int, bytes]]:
    prefix, nonces = args
    return _sha256d_batch_turbo(prefix, nonces)


@dataclass
class Sha256dJobContext:
    """Precomputed stratum job context for fast nonce sweeps."""

    job_id: str
    header_prefix: bytes  # 76 bytes — version..nbits
    target_int: int
    extranonce1: str
    extranonce2: str
    ntime: str
    difficulty: float
    job_seal: str
    prev_hash: str = ""
    block_target_int: Optional[int] = None


def build_job_context(
    job: Dict[str, Any],
    extranonce1: str,
    extranonce2: str,
    difficulty: float,
    target_int: int,
    block_target_int: Optional[int] = None,
) -> Sha256dJobContext:
    """Build header prefix from stratum job (merkle fixed for extranonce2 lane)."""
    from scripts.scalarwaze_auxpow_merged_pool import build_header_from_job

    ntime = str(job.get("ntime") or format(int(time.time()), "08x"))
    # Dummy nonce 0 to extract prefix
    full = build_header_from_job(job, extranonce1, extranonce2, ntime, 0)
    prefix = full[:76]
    seal = hashlib.sha256(
        f"{job.get('prev_hash','')}|{job.get('job_id','')}|{extranonce1}|{extranonce2}|{ntime}".encode()
    ).hexdigest()
    return Sha256dJobContext(
        job_id=str(job["job_id"]),
        header_prefix=prefix,
        target_int=target_int,
        extranonce1=extranonce1,
        extranonce2=extranonce2,
        ntime=ntime,
        difficulty=difficulty,
        job_seal=seal,
        prev_hash=str(job.get("prev_hash", "")),
        block_target_int=block_target_int,
    )


def extranonce2_lanes(size_bytes: int, lane_count: int = 6) -> List[str]:
    """Skin-edge weighted extranonce2 lanes for merged-mining search breadth."""
    weights = skin_localize_weights(lane_count)
    max_val = (1 << (size_bytes * 8)) - 1
    lanes: List[str] = []
    seen = set()
    for i, w in enumerate(weights):
        val = int(w * max_val) ^ (i * 0x9E3779B9)
        val &= max_val
        hex_val = format(val, f"0{size_bytes * 2}x")
        if hex_val not in seen:
            seen.add(hex_val)
            lanes.append(hex_val)
    lanes.append("0" * (size_bytes * 2))
    return lanes


class MergeChipsetOrchestrator:
    """
    Full advanced merge-miner chipset:
      - All 7 AQAI modes active
      - Hexagram vortex: 8-fold cycle (octonion-closed)
      - Octonion lane rotation across CPU workers
      - Job-seal bound EPR channel
    """

    def __init__(
        self,
        job_seal: str = "merge",
        modes: Optional[List[str]] = None,
        poc: float = 0.53,
        seed: int = 53,
    ) -> None:
        self.job_seal = job_seal
        self.poc = poc
        self.modes = modes or list(ADVANCED_MODES)
        self.searcher = ChipsetAdvancedSearcher(seed=seed, modes=self.modes)
        self.tick = 0
        self.lane_count = max(1, (os.cpu_count() or 2) - 1)
        self.height = 53  # Development anchor in vortex spine

    def bind_job(self, job_seal: str, height: int = 0) -> None:
        self.job_seal = job_seal
        self.height = height or 53
        self.tick = 0

    def _blend_nonce(self, chipset_nonce: int, idx: int) -> int:
        blended, _ = blend_chipset_nonce(chipset_nonce, idx, self.tick)
        return blended

    def iter_nonces(self, max_count: int) -> Iterator[int]:
        """Stream advanced + 5-hexagram orchestra nonces."""
        yielded = 0
        idx = 0
        blob = f"{self.job_seal}|hex8vortex|tick={self.tick}"
        while yielded < max_count:
            h = active_hexagram(idx)
            poc = orchestra_poc(idx, self.poc)
            for n in self.searcher.nonces_to_try(
                f"{blob}|{h.number}",
                height=h.number,
                poc=poc,
            ):
                blended = self._blend_nonce(n, idx)
                yield blended
                yielded += 1
                idx += 1
                if yielded >= max_count:
                    return
            if idx % VORTEX_SIZE == 0:
                self.tick += 1
                blob = f"{self.job_seal}|hex8vortex|tick={self.tick}"

    def next_batch(self, batch_size: int) -> List[int]:
        return list(self.iter_nonces(batch_size))

    def lane_batches(self, total: int) -> List[List[int]]:
        """Split nonce stream across octonion lanes for parallel workers."""
        per_lane = max(1, total // self.lane_count)
        batches: List[List[int]] = []
        stream = self.iter_nonces(total)
        buf: List[int] = []
        for n in stream:
            buf.append(n)
            if len(buf) >= per_lane:
                batches.append(buf)
                buf = []
        if buf:
            batches.append(buf)
        return batches

    def status(self) -> Dict[str, Any]:
        st = self.searcher.status(self.job_seal, self.height, self.poc)
        return {
            "kind": MERGE_CHIPSET_KIND,
            "version": MERGE_CHIPSET_VERSION,
            "honesty": MERGE_CHIPSET_HONESTY,
            "chipsetAdvanced": st,
            "hexagramOrchestra": hexagram_orchestra_metadata(),
            "activeModes": self.modes,
            "laneCount": self.lane_count,
            "jobSeal": self.job_seal[:32] + "…" if len(self.job_seal) > 32 else self.job_seal,
            "tick": self.tick,
            "poc": self.poc,
            "constants": {
                "lambda": CHIPSET_LAMBDA,
                "theta7517": THETA_75_17,
                "arctan2": PHASE_ATAN2,
            },
        }


def hash_meets_target(hash_be: bytes, target_int: int) -> bool:
    return int.from_bytes(hash_be, "big") <= target_int


def _target_int_to_bytes(target_int: int) -> bytes:
    return target_int.to_bytes(32, "big")


def hash_meets_target_bytes(hash_be: bytes, target_be: bytes) -> bool:
    """Byte-wise compare — fast early exit when hash exceeds target."""
    for a, b in zip(hash_be, target_be):
        if a < b:
            return True
        if a > b:
            return False
    return True


# Prior VM benchmark ceiling (dual merge, pre-accelerated linear turbo)
KNOWN_LIMIT_HPS = 1652.64
ACCELERATED_BASELINE_HPS = 110962.3


def hunt_sha256d_accelerated(
    ctx: Sha256dJobContext,
    max_hashes: int = 250_000,
    start_nonce: int = 0,
    extranonce2_lanes_count: int = 1,
    extranonce2_lane_values: Optional[List[str]] = None,
    rebuild_ctx_fn: Optional[Any] = None,
    linear: bool = True,
    orchestrator: Optional[MergeChipsetOrchestrator] = None,
    check_block: bool = True,
) -> Dict[str, Any]:
    """
    Accelerated SHA256d hunt — linear nonce turbo (max H/s) with optional
    dual block+share target checks on every hash.
    """
    from scripts.scalarwaze_auxpow_merged_pool import count_leading_zero_bits

    block_target = ctx.block_target_int if check_block else None
    share_target = ctx.target_int
    start = time.perf_counter()
    tried = 0
    best_hash_int = (1 << 256) - 1
    best_hash = "f" * 64
    best_leading_zeros = 0
    block_hits: List[Dict[str, Any]] = []
    share_hits: List[Dict[str, Any]] = []

    en2_size = len(ctx.extranonce2) // 2
    if extranonce2_lane_values:
        lanes = extranonce2_lane_values
    elif extranonce2_lanes_count <= 1:
        lanes = [ctx.extranonce2]
    elif en2_size > 0:
        lanes = extranonce2_lanes(en2_size, extranonce2_lanes_count)
    else:
        lanes = [ctx.extranonce2]
    per_lane = max_hashes // max(len(lanes), 1)
    from_bytes = int.from_bytes
    share_hit_cap = 8

    def scan_lane(lane_idx: int, en2: str, lane_ctx: Sha256dJobContext, lane_count: int) -> bool:
        nonlocal tried, best_hash_int, best_hash, best_leading_zeros
        extranonce2 = en2

        def record_hit(kind: str, nonce: int, hash_be: bytes, hash_hex: str) -> None:
            hit = {
                "kind": kind,
                "nonce": nonce,
                "nonceHex": format(nonce, "08x"),
                "hashHex": hash_hex,
                "extranonce2": extranonce2,
                "lane": lane_idx,
                "leadingZeroBits": best_leading_zeros,
            }
            if kind == "block":
                block_hits.append(hit)
            else:
                share_hits.append(hit)

        if linear:
            for nonce, hash_be in _sha256d_linear_scan(
                lane_ctx.header_prefix, lane_count, start_nonce
            ):
                tried += 1
                if hash_be[0] != 0:
                    continue
                h_int = from_bytes(hash_be, "big")
                if h_int < best_hash_int:
                    best_hash_int = h_int
                    best_hash = hash_be[::-1].hex()
                    best_leading_zeros = max(
                        best_leading_zeros, count_leading_zero_bits(hash_be)
                    )
                if block_target is not None and h_int <= block_target:
                    record_hit("block", nonce, hash_be, hash_be[::-1].hex())
                    return True
                if len(share_hits) < share_hit_cap and h_int <= share_target:
                    record_hit("share", nonce, hash_be, hash_be[::-1].hex())
        else:
            orch = orchestrator or MergeChipsetOrchestrator(job_seal=lane_ctx.job_seal)
            nonces = list(orch.iter_nonces(lane_count))
            for nonce, hash_be in _sha256d_batch_turbo(lane_ctx.header_prefix, nonces):
                tried += 1
                h_int = from_bytes(hash_be, "big")
                if h_int < best_hash_int:
                    best_hash_int = h_int
                    best_hash = hash_be[::-1].hex()
                if block_target is not None and h_int <= block_target:
                    record_hit("block", nonce, hash_be, hash_be[::-1].hex())
                    return True
                if h_int <= share_target:
                    record_hit("share", nonce, hash_be, hash_be[::-1].hex())
        return False

    for lane_idx, en2 in enumerate(lanes):
        lane_ctx = rebuild_ctx_fn(en2) if rebuild_ctx_fn and en2 != ctx.extranonce2 else ctx
        if scan_lane(lane_idx, en2, lane_ctx, per_lane):
            break
        if tried >= max_hashes:
            break

    elapsed = max(time.perf_counter() - start, 1e-9)
    hps = round(tried / elapsed, 2)
    all_hits = block_hits + share_hits
    return {
        "hashesTried": tried,
        "hashesPerSec": hps,
        "elapsedSec": round(elapsed, 3),
        "bestHash": best_hash,
        "bestLeadingZeroBits": best_leading_zeros,
        "blockHits": len(block_hits),
        "localShareHits": len(share_hits),
        "hits": all_hits[:10],
        "blockHit": block_hits[0] if block_hits else None,
        "extranonce2Lanes": len(lanes),
        "linear": linear,
        "accelerated": True,
        "checkBlock": check_block,
        "knownLimitHps": KNOWN_LIMIT_HPS,
        "acceleratedBaselineHps": ACCELERATED_BASELINE_HPS,
        "pastKnownLimit": hps > KNOWN_LIMIT_HPS,
        "pastAcceleratedBaseline": hps > ACCELERATED_BASELINE_HPS,
        "speedupVsKnownLimit": round(hps / KNOWN_LIMIT_HPS, 3) if KNOWN_LIMIT_HPS else None,
        "speedupVsAcceleratedBaseline": round(hps / ACCELERATED_BASELINE_HPS, 3),
    }


def hunt_sha256d_push_limit(
    ctx: Sha256dJobContext,
    orchestrator: MergeChipsetOrchestrator,
    max_hashes: int = 200_000,
    workers: int = 1,
    extranonce2_lanes_count: int = 8,
    rebuild_ctx_fn: Optional[Any] = None,
    turbo: bool = True,
) -> Dict[str, Any]:
    """
    Push-limit hunt — max H/s burst past prior benchmark ceiling.
    Default: single-worker turbo (often beats multiprocessing on small VMs).
    """
    batch_fn = _sha256d_batch_turbo if turbo else _sha256d_batch_worker
    start = time.perf_counter()
    tried = 0
    best_hash = "f" * 64
    local_hits: List[Dict[str, Any]] = []

    en2_size = len(ctx.extranonce2) // 2
    lanes = extranonce2_lanes(en2_size, extranonce2_lanes_count) if en2_size > 0 else [ctx.extranonce2]
    per_lane = max_hashes // max(len(lanes), 1)

    for lane_idx, en2 in enumerate(lanes):
        lane_ctx = rebuild_ctx_fn(en2) if rebuild_ctx_fn and en2 != ctx.extranonce2 else ctx
        if rebuild_ctx_fn and en2 != ctx.extranonce2:
            orchestrator.bind_job(lane_ctx.job_seal, orchestrator.height)

        nonces = list(orchestrator.iter_nonces(per_lane))
        if workers > 1 and len(nonces) > 2000:
            chunk = max(500, len(nonces) // workers)
            batches = [nonces[i : i + chunk] for i in range(0, len(nonces), chunk)]
            with ProcessPoolExecutor(max_workers=workers) as pool:
                futures = [
                    pool.submit(_sha256d_batch_worker, (lane_ctx.header_prefix, b))
                    for b in batches
                ]
                for fut in as_completed(futures):
                    for nonce, hash_be in fut.result():
                        tried += 1
                        hash_hex = hash_be[::-1].hex()
                        if hash_hex < best_hash:
                            best_hash = hash_hex
                        if hash_meets_target(hash_be, lane_ctx.target_int):
                            local_hits.append({
                                "nonce": nonce,
                                "nonceHex": format(nonce, "08x"),
                                "hashHex": hash_hex,
                                "extranonce2": en2,
                                "lane": lane_idx,
                            })
        else:
            for nonce, hash_be in batch_fn(lane_ctx.header_prefix, nonces):
                tried += 1
                hash_hex = hash_be[::-1].hex()
                if hash_hex < best_hash:
                    best_hash = hash_hex
                if hash_meets_target(hash_be, lane_ctx.target_int):
                    local_hits.append({
                        "nonce": nonce,
                        "nonceHex": format(nonce, "08x"),
                        "hashHex": hash_hex,
                        "extranonce2": en2,
                        "lane": lane_idx,
                    })
        if tried >= max_hashes:
            break

    elapsed = max(time.perf_counter() - start, 1e-9)
    hps = round(tried / elapsed, 2)
    return {
        "hashesTried": tried,
        "hashesPerSec": hps,
        "elapsedSec": round(elapsed, 3),
        "bestHash": best_hash,
        "localShareHits": len(local_hits),
        "hits": local_hits[:10],
        "workers": workers,
        "extranonce2Lanes": len(lanes),
        "turbo": turbo,
        "knownLimitHps": KNOWN_LIMIT_HPS,
        "pastKnownLimit": hps > KNOWN_LIMIT_HPS,
        "speedupVsKnownLimit": round(hps / KNOWN_LIMIT_HPS, 3) if KNOWN_LIMIT_HPS else None,
        "pushLimit": True,
    }


def hunt_sha256d_direct_block(
    ctx: Sha256dJobContext,
    orchestrator: MergeChipsetOrchestrator,
    max_hashes: int = 120_000,
    workers: int = 1,
    extranonce2_lanes_count: int = 8,
    rebuild_ctx_fn: Optional[Any] = None,
    turbo: bool = True,
) -> Dict[str, Any]:
    """
    Direct block compute on fresh stratum job — checks network block target (nbits)
    and pool share target on every hash. Runs immediately after job receive.
    """
    from scripts.scalarwaze_auxpow_merged_pool import count_leading_zero_bits

    block_target = ctx.block_target_int
    if block_target is None:
        raise ValueError("Sha256dJobContext.block_target_int required for direct block hunt")

    batch_fn = _sha256d_batch_turbo if turbo else _sha256d_batch_worker
    start = time.perf_counter()
    tried = 0
    best_hash = "f" * 64
    best_leading_zeros = 0
    block_hits: List[Dict[str, Any]] = []
    share_hits: List[Dict[str, Any]] = []

    en2_size = len(ctx.extranonce2) // 2
    lanes = extranonce2_lanes(en2_size, extranonce2_lanes_count) if en2_size > 0 else [ctx.extranonce2]
    per_lane = max_hashes // max(len(lanes), 1)

    def process_hash(nonce: int, hash_be: bytes, en2: str, lane_idx: int, lane_ctx: Sha256dJobContext) -> None:
        nonlocal best_hash, best_leading_zeros
        hash_hex = hash_be[::-1].hex()
        if hash_hex < best_hash:
            best_hash = hash_hex
        lz = count_leading_zero_bits(hash_be)
        if lz > best_leading_zeros:
            best_leading_zeros = lz
        if hash_meets_target(hash_be, block_target):
            block_hits.append({
                "kind": "block",
                "nonce": nonce,
                "nonceHex": format(nonce, "08x"),
                "hashHex": hash_hex,
                "extranonce2": en2,
                "lane": lane_idx,
                "leadingZeroBits": lz,
            })
        elif hash_meets_target(hash_be, lane_ctx.target_int):
            share_hits.append({
                "kind": "share",
                "nonce": nonce,
                "nonceHex": format(nonce, "08x"),
                "hashHex": hash_hex,
                "extranonce2": en2,
                "lane": lane_idx,
                "leadingZeroBits": lz,
            })

    for lane_idx, en2 in enumerate(lanes):
        lane_ctx = rebuild_ctx_fn(en2) if rebuild_ctx_fn and en2 != ctx.extranonce2 else ctx
        if rebuild_ctx_fn and en2 != ctx.extranonce2:
            orchestrator.bind_job(lane_ctx.job_seal, orchestrator.height)

        nonces = list(orchestrator.iter_nonces(per_lane))
        if workers > 1 and len(nonces) > 2000:
            chunk = max(500, len(nonces) // workers)
            batches = [nonces[i : i + chunk] for i in range(0, len(nonces), chunk)]
            with ProcessPoolExecutor(max_workers=workers) as pool:
                futures = [
                    pool.submit(_sha256d_batch_worker, (lane_ctx.header_prefix, b))
                    for b in batches
                ]
                for fut in as_completed(futures):
                    for nonce, hash_be in fut.result():
                        tried += 1
                        process_hash(nonce, hash_be, en2, lane_idx, lane_ctx)
                        if block_hits:
                            break
                    if block_hits:
                        break
        else:
            for nonce, hash_be in batch_fn(lane_ctx.header_prefix, nonces):
                tried += 1
                process_hash(nonce, hash_be, en2, lane_idx, lane_ctx)
                if block_hits:
                    break
        if tried >= max_hashes or block_hits:
            break

    elapsed = max(time.perf_counter() - start, 1e-9)
    hps = round(tried / elapsed, 2)
    all_hits = block_hits + share_hits
    return {
        "hashesTried": tried,
        "hashesPerSec": hps,
        "elapsedSec": round(elapsed, 3),
        "bestHash": best_hash,
        "bestLeadingZeroBits": best_leading_zeros,
        "blockTargetInt": block_target,
        "blockHits": len(block_hits),
        "localShareHits": len(share_hits),
        "hits": all_hits[:10],
        "blockHit": block_hits[0] if block_hits else None,
        "directBlock": True,
        "workers": workers,
        "extranonce2Lanes": len(lanes),
        "turbo": turbo,
        "knownLimitHps": KNOWN_LIMIT_HPS,
        "pastKnownLimit": hps > KNOWN_LIMIT_HPS,
    }


def hunt_sha256d_advanced(
    ctx: Sha256dJobContext,
    orchestrator: MergeChipsetOrchestrator,
    max_hashes: int = 50_000,
    workers: Optional[int] = None,
    extranonce2_lanes_count: int = 3,
    rebuild_ctx_fn: Optional[Any] = None,
) -> Dict[str, Any]:
    """
    Advanced SHA256d hunt with parallel lanes + extranonce2 skin-edge sweep.

    rebuild_ctx_fn(job, extranonce1, extranonce2, difficulty, target) -> Sha256dJobContext
    """
    workers = workers or max(1, (os.cpu_count() or 2) - 1)
    start = time.perf_counter()
    tried = 0
    best_hash = "f" * 64
    local_hits: List[Dict[str, Any]] = []
    trace: List[Dict[str, Any]] = []

    # Extranonce2 lanes — rebuild context per lane if rebuild_fn provided
    en2_size = len(ctx.extranonce2) // 2
    lanes = extranonce2_lanes(en2_size, extranonce2_lanes_count) if en2_size > 0 else [ctx.extranonce2]

    for lane_idx, en2 in enumerate(lanes):
        lane_ctx = ctx
        if rebuild_ctx_fn and en2 != ctx.extranonce2:
            lane_ctx = rebuild_ctx_fn(en2)
            orchestrator.bind_job(lane_ctx.job_seal, orchestrator.height)

        batches = orchestrator.lane_batches(max_hashes // max(len(lanes), 1))
        if workers > 1 and sum(len(b) for b in batches) > 500:
            with ProcessPoolExecutor(max_workers=workers) as pool:
                futures = {
                    pool.submit(_sha256d_batch_worker, (lane_ctx.header_prefix, batch)): batch
                    for batch in batches
                    if batch
                }
                for fut in as_completed(futures):
                    for nonce, hash_be in fut.result():
                        tried += 1
                        hash_hex = hash_be[::-1].hex()
                        if hash_hex < best_hash:
                            best_hash = hash_hex
                        if hash_meets_target(hash_be, lane_ctx.target_int):
                            local_hits.append({
                                "nonce": nonce,
                                "nonceHex": format(nonce, "08x"),
                                "hashHex": hash_hex,
                                "extranonce2": en2,
                                "lane": lane_idx,
                            })
        else:
            for batch in batches:
                for nonce, hash_be in _sha256d_batch_turbo(lane_ctx.header_prefix, batch):
                    tried += 1
                    hash_hex = hash_be[::-1].hex()
                    if hash_hex < best_hash:
                        best_hash = hash_hex
                    if hash_meets_target(hash_be, lane_ctx.target_int):
                        local_hits.append({
                            "nonce": nonce,
                            "nonceHex": format(nonce, "08x"),
                            "hashHex": hash_hex,
                            "extranonce2": en2,
                            "lane": lane_idx,
                        })

        if len(trace) < 3:
            trace.append(orchestrator.status())

        if tried >= max_hashes:
            break

    elapsed = max(time.perf_counter() - start, 1e-9)
    return {
        "hashesTried": tried,
        "hashesPerSec": round(tried / elapsed, 2),
        "elapsedSec": round(elapsed, 3),
        "bestHash": best_hash,
        "localShareHits": len(local_hits),
        "hits": local_hits[:10],
        "workers": workers,
        "extranonce2Lanes": len(lanes),
        "chipsetTrace": trace,
        "orchestrator": orchestrator.status(),
    }


def nonces_for_merge_miner(
    blob: str,
    height: int,
    poc: float,
    batch_size: int,
    searcher: Optional[ChipsetAdvancedSearcher] = None,
) -> List[int]:
    """Drop-in advanced nonce batch for scalarwaze_merge_miner MultiPoolMiner."""
    orch = MergeChipsetOrchestrator(job_seal=blob, poc=poc)
    if searcher:
        orch.searcher = searcher
    orch.height = height
    return orch.next_batch(batch_size)
