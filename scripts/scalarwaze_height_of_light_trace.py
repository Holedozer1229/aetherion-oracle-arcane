#!/usr/bin/env python3
"""
Height of Light (H_L) — 6D null trace orchestration for merge mining.

Maps stratum job fields into a 6D (3,3) search manifold:
  - H_L seeds nonce offset rotation per job (temporal height)
  - Θ_L partitions extranonce2 lanes (normalized resonance bands)
  - Null trace segments label mining.notify job transitions

PoW hash unchanged — search order / lane layout only (honest rails).

Usage:
  from scripts.scalarwaze_height_of_light_trace import trace_from_job, apply_null_trace
"""

from __future__ import annotations

import hashlib
import json
import math
import struct
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[1]
HOL_ARTIFACT = ROOT / "public/treasure/scalarwaze-height-of-light.json"

HEIGHT_OF_LIGHT_KIND = "scalarwaze-height-of-light-trace"
HEIGHT_OF_LIGHT_VERSION = "1.0.0"

HEIGHT_OF_LIGHT_HONESTY = (
    "6D null-trace orchestration: H_L and Θ_L derive from job manifold coordinates "
    "and reorder nonce offset + extranonce2 lanes only. SHA256d PoW odds per hash "
    "are unchanged."
)

# Aetherion triad axis labels (educational metadata)
AETHERION_TRIAD = {
    "sphinx": "spatial coherence (x, y, z)",
    "anubis": "temporal inversion (τ₁, τ₂)",
    "aetherion": "interference equilibrium (H_L, Θ_L)",
}


@dataclass(frozen=True)
class HeightOfLightTrace:
    """Null trace state for one stratum job."""

    job_id: str
    prev_hash: str
    nbits: str
    ntime: str
    x: float
    y: float
    z: float
    dt: float
    tau1: float
    tau2: float
    H_L: float
    theta_L: float
    spatial_radius: float
    resonance_band: str

    def as_dict(self) -> Dict[str, Any]:
        return {
            "jobId": self.job_id,
            "prevHash": self.prev_hash[:16] + "…",
            "nbits": self.nbits,
            "ntime": self.ntime,
            "manifold": {"x": self.x, "y": self.y, "z": self.z, "dt": self.dt},
            "hiddenTemporal": {"tau1": self.tau1, "tau2": self.tau2},
            "H_L": round(self.H_L, 6),
            "theta_L": round(self.theta_L, 6),
            "spatialRadius": round(self.spatial_radius, 6),
            "resonanceBand": self.resonance_band,
            "aetherionTriad": AETHERION_TRIAD,
        }


@dataclass(frozen=True)
class NullTraceSegment:
    """Labeled null-path segment across a mining.notify transition."""

    segment_index: int
    null_path_id: str
    job_id: str
    prev_job_id: Optional[str]
    label: str
    trace: HeightOfLightTrace

    def as_dict(self) -> Dict[str, Any]:
        return {
            "segmentIndex": self.segment_index,
            "nullPathId": self.null_path_id,
            "jobId": self.job_id,
            "prevJobId": self.prev_job_id,
            "label": self.label,
            "trace": self.trace.as_dict(),
        }


def _normalize_u64(b: bytes) -> float:
    return int.from_bytes(b[:8], "big") / float(2**64 - 1)


def job_manifold_coords(job: Dict[str, Any]) -> Tuple[float, float, float, float, float, float]:
    """
    Embed job into 6D search coordinates.

    Spatial (x,y,z) from prev_hash; temporal dt from ntime;
    hidden τ₁, τ₂ from job_id seal.
    """
    prev_hex = str(job.get("prev_hash") or "00" * 32)
    try:
        prev = bytes.fromhex(prev_hex.zfill(64))[:32]
    except ValueError:
        prev = b"\x00" * 32

    x = _normalize_u64(prev[0:8])
    y = _normalize_u64(prev[8:16])
    z = _normalize_u64(prev[16:24])
    ntime = int(str(job.get("ntime") or "0"), 16)
    dt = (ntime % 86400) / 86400.0

    seal = hashlib.sha256(
        f"{job.get('job_id', '')}|{job.get('nbits', '')}|{prev_hex}".encode()
    ).digest()
    tau1 = int.from_bytes(seal[0:2], "big") / 65535.0
    tau2 = int.from_bytes(seal[2:4], "big") / 65535.0
    return x, y, z, dt, tau1, tau2


def compute_H_L(x: float, y: float, z: float, dt: float, tau1: float, tau2: float) -> float:
    """
    Height of Light — displacement through hidden temporal manifold.

    Null trace: H_L = √(dx² + dy² + dz² − dt²) when positive;
    blended with √(τ₁² + τ₂²) for hidden-dimension embedding.
    """
    spatial_sq = x * x + y * y + z * z
    null_arg = spatial_sq - dt * dt
    h_null = math.sqrt(null_arg) if null_arg > 0 else 0.0
    h_tau = math.sqrt(tau1 * tau1 + tau2 * tau2)
    return max(h_null, h_tau * 0.6180339887)  # φ⁻¹ blend


def compute_theta_L(H_L: float, x: float, y: float, z: float) -> float:
    """Normalized trace curvature Θ_L = H_L / √(x² + y² + z²), capped at 1."""
    spatial_r = math.sqrt(x * x + y * y + z * z)
    if spatial_r <= 1e-12:
        return 0.0
    return min(H_L / spatial_r, 1.0)


def resonance_band_label(theta_L: float) -> str:
    if theta_L <= 0.0:
        return "classical-light"
    if theta_L < 0.28:
        return "hyper-temporal-embedding"
    if theta_L < 0.85:
        return "quantum-resonance-corridor"
    return "maximal-6d-resonance"


def trace_from_job(job: Dict[str, Any]) -> HeightOfLightTrace:
    x, y, z, dt, tau1, tau2 = job_manifold_coords(job)
    H_L = compute_H_L(x, y, z, dt, tau1, tau2)
    theta_L = compute_theta_L(H_L, x, y, z)
    spatial_r = math.sqrt(x * x + y * y + z * z)
    return HeightOfLightTrace(
        job_id=str(job.get("job_id", "")),
        prev_hash=str(job.get("prev_hash", "")),
        nbits=str(job.get("nbits", "")),
        ntime=str(job.get("ntime", "")),
        x=x,
        y=y,
        z=z,
        dt=dt,
        tau1=tau1,
        tau2=tau2,
        H_L=H_L,
        theta_L=theta_L,
        spatial_radius=spatial_r,
        resonance_band=resonance_band_label(theta_L),
    )


def nonce_offset_from_H_L(trace: HeightOfLightTrace, segment_index: int = 0) -> int:
    """Seed nonce offset from temporal height H_L + null segment index."""
    raw = struct.unpack(
        ">I",
        hashlib.sha256(
            f"H_L|{trace.H_L:.12f}|{trace.theta_L:.12f}|seg={segment_index}|{trace.job_id}".encode()
        ).digest()[:4],
    )[0]
    return raw & 0xFFFFFFFF


def theta_lanes(
    size_bytes: int,
    lane_count: int,
    trace: HeightOfLightTrace,
) -> List[str]:
    """
    Partition extranonce2 lanes by Θ_L resonance bands.

    Each lane sits at a normalized band center derived from Θ_L.
    """
    if size_bytes <= 0 or lane_count <= 0:
        return ["0" * max(size_bytes * 2, 8)]

    max_val = (1 << (size_bytes * 8)) - 1
    lanes: List[str] = []
    seen = set()
    theta = trace.theta_L
    h_seed = int(trace.H_L * max_val) & max_val

    for i in range(lane_count):
        band_center = (theta * (i + 1)) / (lane_count + 1)
        val = int(band_center * max_val) ^ h_seed ^ (i * 0xCADCE0)
        val &= max_val
        hex_val = format(val, f"0{size_bytes * 2}x")
        if hex_val not in seen:
            seen.add(hex_val)
            lanes.append(hex_val)

    zero = "0" * (size_bytes * 2)
    if zero not in seen:
        lanes.append(zero)
    return lanes


def null_trace_segment(
    job: Dict[str, Any],
    prev_job_id: Optional[str],
    segment_index: int,
) -> NullTraceSegment:
    """Label a new mining.notify transition as a null-path segment."""
    trace = trace_from_job(job)
    job_id = str(job.get("job_id", ""))
    path_id = hashlib.sha256(
        f"null|{prev_job_id or 'genesis'}|{job_id}|{segment_index}".encode()
    ).hexdigest()[:16]
    label = f"null-seg-{segment_index:04d}"
    return NullTraceSegment(
        segment_index=segment_index,
        null_path_id=path_id,
        job_id=job_id,
        prev_job_id=prev_job_id,
        label=label,
        trace=trace,
    )


def compute_job_seal(
    job: Dict[str, Any],
    extranonce1: str = "",
    extranonce2: str = "00000000",
    ntime: Optional[str] = None,
) -> str:
    """Job seal — same binding as merge chipset Sha256dJobContext."""
    nt = ntime or str(job.get("ntime") or format(int(time.time()), "08x"))
    return hashlib.sha256(
        f"{job.get('prev_hash', '')}|{job.get('job_id', '')}|{extranonce1}|{extranonce2}|{nt}".encode()
    ).hexdigest()


def trace_from_job_seal(
    job: Dict[str, Any],
    job_seal: str,
    extranonce1: str = "",
    extranonce2: str = "00000000",
) -> Dict[str, Any]:
    """Compute H_L and Θ_L with explicit job seal (lab + scheduler)."""
    trace = trace_from_job(job)
    return {
        "jobSeal": job_seal,
        "jobSealPreview": job_seal[:32] + "…",
        "extranonce1": extranonce1[:12] + "…" if len(extranonce1) > 12 else extranonce1,
        "extranonce2": extranonce2,
        "prevHash": str(job.get("prev_hash", "")),
        "H_L": trace.H_L,
        "theta_L": trace.theta_L,
        "resonanceBand": trace.resonance_band,
        "manifold": trace.as_dict()["manifold"],
        "hiddenTemporal": trace.as_dict()["hiddenTemporal"],
        "trace": trace.as_dict(),
    }


@dataclass
class HeightOfLightScheduler:
    """
    Honest nonce-offset / extranonce2 lane scheduler for merge reward hunt.

    Wired on each mining.notify (new job_id):
      - H_L → nonce offset seed
      - Θ_L → extranonce2 resonance-band lanes
      - null trace segment label
    """

    extranonce2_size: int = 4
    theta_lane_count: int = 4
    prev_job_id: Optional[str] = None
    segment_index: int = 0
    state: Optional[Dict[str, Any]] = None
    lane_values: Optional[List[str]] = None

    def on_job(
        self,
        job: Dict[str, Any],
        extranonce1: str = "",
        default_extranonce2: Optional[str] = None,
    ) -> Dict[str, Any]:
        en2 = default_extranonce2 or ("0" * (self.extranonce2_size * 2))
        hol = apply_null_trace(
            job,
            self.prev_job_id,
            self.segment_index,
            self.extranonce2_size,
            lane_count=self.theta_lane_count,
        )
        seal = compute_job_seal(job, extranonce1, en2)
        hol["jobSeal"] = seal
        hol["metrics"] = trace_from_job_seal(job, seal, extranonce1, en2)
        self.state = hol
        self.lane_values = hol["extranonce2Lanes"]
        self.prev_job_id = str(job.get("job_id", ""))
        self.segment_index += 1
        return hol

    @property
    def nonce_offset(self) -> int:
        return int(self.state.get("nonceOffset", 0)) if self.state else 0

    def reset(self) -> None:
        self.prev_job_id = None
        self.segment_index = 0
        self.state = None
        self.lane_values = None


def write_height_of_light_artifact(report: Dict[str, Any]) -> Path:
    HOL_ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    HOL_ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return HOL_ARTIFACT


def run_height_of_light_lab(
    job: Optional[Dict[str, Any]] = None,
    prev_job_id: Optional[str] = "00000000",
    segment_index: int = 0,
    extranonce2_size: int = 4,
    lane_count: int = 4,
    live: bool = False,
    extranonce1: str = "",
) -> Dict[str, Any]:
    """Build lab report with H_L, Θ_L from job seal + prev_hash."""
    updated_at = datetime.now(timezone.utc).isoformat()

    if live:
        from scripts.scalarwaze_auxpow_merged_pool import (
            DEFAULT_BTC,
            DEFAULT_NMC,
            DEFAULT_POOL,
            MERGED_POOLS,
            MergedMiningStratumClient,
            build_merged_username,
        )

        pool = MERGED_POOLS[DEFAULT_POOL]
        username = build_merged_username(DEFAULT_BTC, DEFAULT_NMC)
        client = MergedMiningStratumClient(pool["host"], pool["port"], username)
        try:
            client.connect()
            if not client.wait_ready(20.0) or not client.wait_job(25.0):
                return {"error": "pool_not_ready", "updatedAt": updated_at}
            job = client.job
            extranonce1 = client.extranonce1
            extranonce2_size = client.extranonce2_size
            prev_job_id = None
        finally:
            client.stop()

    if not job:
        job = {
            "job_id": "00006d51",
            "prev_hash": "a8f5058d0131aa46" + "00" * 24,
            "nbits": "17023cc1",
            "ntime": "68bad001",
        }

    en2 = "0" * (extranonce2_size * 2)
    seal = compute_job_seal(job, extranonce1, en2)
    null_trace = apply_null_trace(job, prev_job_id, segment_index, extranonce2_size, lane_count)
    metrics = trace_from_job_seal(job, seal, extranonce1, en2)
    scheduler = HeightOfLightScheduler(extranonce2_size, lane_count)
    scheduler.on_job(job, extranonce1, en2)

    return {
        "kind": "scalarwaze-height-of-light",
        "version": HEIGHT_OF_LIGHT_VERSION,
        "updatedAt": updated_at,
        "honesty": HEIGHT_OF_LIGHT_HONESTY,
        "live": live,
        "metadata": height_of_light_metadata(),
        "jobSeal": seal,
        "jobSealPreview": seal[:40] + "…",
        "prevHash": str(job.get("prev_hash", "")),
        "metrics": {
            "H_L": metrics["H_L"],
            "theta_L": metrics["theta_L"],
            "resonanceBand": metrics["resonanceBand"],
            "nonceOffset": null_trace["nonceOffset"],
            "extranonce2Lanes": null_trace["extranonce2Lanes"],
            "laneCount": null_trace["laneCount"],
        },
        "nullTrace": null_trace,
        "scheduler": {
            "segmentIndex": scheduler.segment_index,
            "prevJobId": scheduler.prev_job_id,
            "nonceOffset": scheduler.nonce_offset,
            "laneValues": scheduler.lane_values,
        },
        "rails": [
            "H_L seeds nonce offset — temporal height through search manifold",
            "Θ_L partitions extranonce2 lanes — normalized resonance bands",
            "job seal binds prev_hash|job_id|extranonce|ntime",
            "PoW odds per hash unchanged",
        ],
    }


def apply_null_trace(
    job: Dict[str, Any],
    prev_job_id: Optional[str],
    segment_index: int,
    extranonce2_size: int,
    lane_count: int = 4,
) -> Dict[str, Any]:
    """
    Full null-trace application for a job transition.

    Returns nonce_offset, extranonce2 lane values, segment metadata.
    """
    segment = null_trace_segment(job, prev_job_id, segment_index)
    trace = segment.trace
    lanes = theta_lanes(extranonce2_size, lane_count, trace)
    offset = nonce_offset_from_H_L(trace, segment_index)
    return {
        "segment": segment.as_dict(),
        "nonceOffset": offset,
        "extranonce2Lanes": lanes,
        "laneCount": len(lanes),
        "trace": trace.as_dict(),
    }


def height_of_light_metadata() -> Dict[str, Any]:
    return {
        "kind": HEIGHT_OF_LIGHT_KIND,
        "version": HEIGHT_OF_LIGHT_VERSION,
        "honesty": HEIGHT_OF_LIGHT_HONESTY,
        "metric": "ds² = dt² + dτ₁² + dτ₂² − dx² − dy² − dz²",
        "nullCondition": "ds² = 0",
        "H_L": "√(dτ₁² + dτ₂²) — height through hidden temporal manifold",
        "theta_L": "H_L / √(x² + y² + z²) — normalized trace curvature",
        "aetherionTriad": AETHERION_TRIAD,
        "rails": [
            "H_L → nonce offset seed per job",
            "Θ_L → extranonce2 resonance-band lanes",
            "mining.notify → null trace segment label",
            "PoW unchanged — orchestration only",
        ],
    }


def main() -> int:
    import argparse

    parser = argparse.ArgumentParser(description="Height of Light null trace lab")
    parser.add_argument("--job-id", default=None, help="Synthetic job id (offline lab)")
    parser.add_argument("--prev-hash", default=None)
    parser.add_argument("--live", action="store_true", help="Fetch live stratum job from SoloPool")
    parser.add_argument("--write-artifact", action="store_true", help="Write treasure JSON artifact")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    job = None
    if args.job_id and not args.live:
        job = {
            "job_id": args.job_id,
            "prev_hash": args.prev_hash or ("a8f5058d0131aa46" + "00" * 24),
            "nbits": "17023cc1",
            "ntime": "68bad001",
        }

    report = run_height_of_light_lab(job=job, live=args.live)
    if args.write_artifact and "error" not in report:
        path = write_height_of_light_artifact(report)
        report["artifactPath"] = str(path)

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        m = report.get("metrics", {})
        print(f"H_L={m.get('H_L')} Θ_L={m.get('theta_L')} band={m.get('resonanceBand')}")
        print(f"jobSeal={report.get('jobSealPreview')}")
        print(f"nonceOffset={m.get('nonceOffset')}")
        if args.write_artifact:
            print(f"Wrote {HOL_ARTIFACT}")
    return 0 if "error" not in report else 1


if __name__ == "__main__":
    raise SystemExit(main())
