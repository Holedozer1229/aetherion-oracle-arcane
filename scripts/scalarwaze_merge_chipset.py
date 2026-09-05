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
    WORKER_SUFFIX,
    active_hexagram,
    blend_chipset_nonce,
    hexagram_orchestra_metadata,
    orchestra_poc,
)

MERGE_CHIPSET_KIND = "scalarwaze-merge-chipset"
MERGE_CHIPSET_VERSION = "1.1.0"

MERGE_CHIPSET_HONESTY = (
    "Merge chipset applies full advanced AQAI orchestration + hexagram orchestra "
    "(17 Following, 35 Progress, 46 Pushing Upward, 53 Development, 62 Preponderance of the Small) "
    "to SHA256d parent header nonce/extranonce search. PoW hash is unchanged; lanes reorder search only."
)


def _sha256d_from_prefix(prefix: bytes, nonce: int) -> bytes:
    """Hash 80-byte header where last 4 bytes are nonce (little-endian)."""
    header = prefix + struct.pack("<I", nonce)
    return sha256d(header)


def _sha256d_batch_worker(args: Tuple[bytes, List[int]]) -> List[Tuple[int, bytes]]:
    prefix, nonces = args
    return [(n, _sha256d_from_prefix(prefix, n)) for n in nonces]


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


def build_job_context(
    job: Dict[str, Any],
    extranonce1: str,
    extranonce2: str,
    difficulty: float,
    target_int: int,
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
      - Hexagram orchestra: 17, 35, 46, 53, 62 lane rotation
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
        self.height = MERGE_HEXAGRAM_NUMBERS[-1]  # 53 anchor

    def bind_job(self, job_seal: str, height: int = 0) -> None:
        self.job_seal = job_seal
        self.height = height or MERGE_HEXAGRAM_NUMBERS[-1]
        self.tick = 0

    def _blend_nonce(self, chipset_nonce: int, idx: int) -> int:
        blended, _ = blend_chipset_nonce(chipset_nonce, idx, self.tick)
        return blended

    def iter_nonces(self, max_count: int) -> Iterator[int]:
        """Stream advanced + 5-hexagram orchestra nonces."""
        yielded = 0
        idx = 0
        blob = f"{self.job_seal}|hex-orchestra|tick={self.tick}"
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
            if idx % len(MERGE_HEXAGRAM_NUMBERS) == 0:
                self.tick += 1
                blob = f"{self.job_seal}|hex-orchestra|tick={self.tick}"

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
                for nonce, hash_be in _sha256d_batch_worker((lane_ctx.header_prefix, batch)):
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
