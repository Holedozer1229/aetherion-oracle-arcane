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
import math
import struct
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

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
    import json

    parser = argparse.ArgumentParser(description="Height of Light null trace lab")
    parser.add_argument("--job-id", default="00006d51")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    job = {
        "job_id": args.job_id,
        "prev_hash": "a8f5058d0131aa46" + "00" * 24,
        "nbits": "17023cc1",
        "ntime": "68bad001",
    }
    report = {
        "metadata": height_of_light_metadata(),
        "nullTrace": apply_null_trace(job, "00006d50", 1, 4, lane_count=4),
    }
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        tr = report["nullTrace"]["trace"]
        print(f"H_L={tr['H_L']} Θ_L={tr['theta_L']} band={tr['resonanceBand']}")
        print(f"nonceOffset={report['nullTrace']['nonceOffset']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
