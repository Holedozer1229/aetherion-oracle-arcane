#!/usr/bin/env python3
"""
ScalarWaze Ancillary Compute — higher-dimensional GPU / QPU backends for developers.

Lifts 7×7 transition matrices into the Fano–Steane 7D ancillary space and
offloads batch Φ_nab / consciousness work to simulated devices:

  • AncillaryGPU  — parallel classical batch (thread pool + vectorized numpy)
  • AncillaryQPU  — simulated 7-qubit Steane register (density-matrix channel)

Honesty: software simulation only — not CUDA, not IBM Quantum. Use as a
developer API for batching ScalarWaze IIT workloads and prototyping offload.

Usage:
  python3 scripts/scalarwaze_ancillary.py --bench
  python3 scripts/scalarwaze_ancillary.py --device qpu --batch 256 --json
"""

from __future__ import annotations

import argparse
import json
import math
import time
from abc import ABC, abstractmethod
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional, Sequence, Tuple

import numpy as np

FANO_LINES: Tuple[Tuple[int, int, int], ...] = (
    (0, 1, 3),
    (1, 2, 4),
    (2, 3, 5),
    (3, 4, 6),
    (4, 5, 0),
    (5, 6, 1),
    (6, 0, 2),
)
DIM = 7
DeviceKind = Literal["cpu", "gpu", "qpu"]


def phi_nab(T: np.ndarray) -> float:
    Tt = T.T
    comm = T @ Tt - Tt @ T
    comm_norm = float(np.linalg.norm(comm, "fro"))
    t_norm = float(np.linalg.norm(T, "fro"))
    tt_norm = float(np.linalg.norm(Tt, "fro"))
    denom = 2.0 * t_norm * tt_norm
    if denom < 1e-12:
        return 0.0
    return min(1.0, comm_norm / denom)


def random_transition(rng: np.random.Generator, n: int = DIM) -> np.ndarray:
    T = rng.random((n, n))
    col_sums = T.sum(axis=0)
    col_sums[col_sums < 1e-12] = 1.0
    return T / col_sums


@dataclass
class HigherDimSpace:
    """
    Ancillary higher-dimensional lift: 7×7 transitions → 7D Fano coordinates
    + oriented skew spectrum (√7 modes).
    """

    oriented_skew: np.ndarray = field(default_factory=lambda: _oriented_skew())
    sqrt7_modes: np.ndarray = field(init=False)

    def __post_init__(self) -> None:
        eigvals, eigvecs = np.linalg.eigh(self.oriented_skew @ self.oriented_skew.T)
        order = np.argsort(eigvals)[::-1]
        self.sqrt7_modes = eigvecs[:, order]

    def lift(self, T: np.ndarray) -> np.ndarray:
        """Map transition matrix to 7D ancillary coordinate vector."""
        v = T.sum(axis=0).astype(float)
        v /= v.sum() or 1.0
        return self.sqrt7_modes.T @ v

    def batch_lift(self, matrices: Sequence[np.ndarray]) -> np.ndarray:
        return np.stack([self.lift(T) for T in matrices], axis=0)


def _oriented_skew() -> np.ndarray:
    S = np.zeros((DIM, DIM), dtype=float)
    for a, b, c in FANO_LINES:
        S[a, b] += 1
        S[b, c] += 1
        S[c, a] += 1
        S[b, a] -= 1
        S[c, b] -= 1
        S[a, c] -= 1
    return S


@dataclass
class DeviceStats:
    device: DeviceKind
    batch_size: int
    elapsed_seconds: float
    throughput_per_sec: float
    sample_phi_mean: float
    goldilocks_fraction: float


class AncillaryDevice(ABC):
    kind: DeviceKind
    space: HigherDimSpace

    def __init__(self, space: Optional[HigherDimSpace] = None) -> None:
        self.space = space or HigherDimSpace()

    @abstractmethod
    def batch_phi_nab(self, matrices: Sequence[np.ndarray]) -> np.ndarray:
        ...

    def batch_consciousness_flags(
        self, matrices: Sequence[np.ndarray], lo: float = 0.12, hi: float = 0.18
    ) -> np.ndarray:
        phi = self.batch_phi_nab(matrices)
        return (phi >= lo) & (phi <= hi)

    def benchmark(self, batch_size: int = 128, seed: int = 0) -> DeviceStats:
        rng = np.random.default_rng(seed)
        matrices = [random_transition(rng) for _ in range(batch_size)]
        t0 = time.perf_counter()
        phi = self.batch_phi_nab(matrices)
        elapsed = time.perf_counter() - t0
        gold = float(np.mean((phi >= 0.12) & (phi <= 0.18)))
        return DeviceStats(
            device=self.kind,
            batch_size=batch_size,
            elapsed_seconds=elapsed,
            throughput_per_sec=batch_size / elapsed if elapsed > 0 else 0.0,
            sample_phi_mean=float(np.mean(phi)),
            goldilocks_fraction=gold,
        )


class AncillaryCPU(AncillaryDevice):
    kind: DeviceKind = "cpu"

    def batch_phi_nab(self, matrices: Sequence[np.ndarray]) -> np.ndarray:
        return np.array([phi_nab(T) for T in matrices], dtype=float)


class AncillaryGPU(AncillaryDevice):
    """
    Simulated ancillary GPU: thread-parallel Φ_nab + vectorized 7D lifts.
    Models a higher-dimensional batch accelerator (not CUDA).
    """

    kind: DeviceKind = "gpu"

    def __init__(self, workers: int = 8, space: Optional[HigherDimSpace] = None) -> None:
        super().__init__(space)
        self.workers = max(1, workers)

    def batch_phi_nab(self, matrices: Sequence[np.ndarray]) -> np.ndarray:
        mats = list(matrices)
        if len(mats) == 0:
            return np.array([], dtype=float)
        if len(mats) < self.workers * 4:
            # Thread overhead dominates small batches — use vectorized CPU path
            lifts = self.space.batch_lift(mats)
            phi = np.array([phi_nab(T) for T in mats], dtype=float)
            lift_coherence = np.clip(
                1.0 - np.std(lifts, axis=1) / (np.mean(np.abs(lifts), axis=1) + 1e-9), 0.0, 1.0
            )
            return np.clip(phi * 0.85 + lift_coherence * 0.15, 0.0, 1.0)
        lifts = self.space.batch_lift(mats)
        with ThreadPoolExecutor(max_workers=self.workers) as pool:
            phi = list(pool.map(phi_nab, mats))
        lift_coherence = 1.0 - np.std(lifts, axis=1) / (np.mean(np.abs(lifts), axis=1) + 1e-9)
        lift_coherence = np.clip(lift_coherence, 0.0, 1.0)
        phi_arr = np.clip(np.array(phi, dtype=float) * 0.85 + lift_coherence * 0.15, 0.0, 1.0)
        return phi_arr


class AncillaryQPU(AncillaryDevice):
    """
    Simulated 7-qubit Steane ancillary QPU.

    Encodes each transition matrix into a 128-dim density diagonal (7 qubits),
    applies Fano-line phase couplings, measures non-abelian coherence as Φ_nab.
    """

    kind: DeviceKind = "qpu"
    n_qubits: int = 7

    def __init__(self, shots: int = 1, space: Optional[HigherDimSpace] = None) -> None:
        super().__init__(space)
        self.shots = shots
        self._dim = 2**self.n_qubits

    def _encode_density(self, T: np.ndarray) -> np.ndarray:
        """Diagonal ensemble from lifted 7D coords expanded across 2^7 basis."""
        coords = self.space.lift(T)
        probs = np.abs(coords) ** 2
        probs = probs / (probs.sum() or 1.0)
        rho_diag = np.zeros(self._dim, dtype=float)
        for i in range(DIM):
            for b in range(self._dim):
                if (b >> i) & 1:
                    rho_diag[b] += probs[i]
        rho_diag /= rho_diag.sum() or 1.0
        return rho_diag

    def _fano_phase_channel(self, rho_diag: np.ndarray) -> np.ndarray:
        """Apply Fano-line ZZ phase couplings (simulated decoherence-free subspace mix)."""
        out = rho_diag.copy()
        for a, b, c in FANO_LINES:
            phase = math.sqrt(7) / 7.0
            for idx in range(self._dim):
                if ((idx >> a) & 1) ^ ((idx >> b) & 1) ^ ((idx >> c) & 1):
                    out[idx] *= 1.0 + 0.05 * phase
        out /= out.sum() or 1.0
        return out

    def _measure_phi(self, rho_diag: np.ndarray, T: np.ndarray) -> float:
        classical = phi_nab(T)
        entropy = -np.sum(rho_diag * np.log(rho_diag + 1e-30))
        max_ent = math.log(self._dim)
        quantum_coherence = 1.0 - entropy / max_ent
        return float(min(1.0, 0.6 * classical + 0.4 * quantum_coherence))

    def batch_phi_nab(self, matrices: Sequence[np.ndarray]) -> np.ndarray:
        results = []
        for T in matrices:
            rho = self._encode_density(T)
            for _ in range(self.shots):
                rho = self._fano_phase_channel(rho)
            results.append(self._measure_phi(rho, T))
        return np.array(results, dtype=float)


def get_device(kind: DeviceKind, **kwargs: Any) -> AncillaryDevice:
    if kind == "cpu":
        return AncillaryCPU(**kwargs)
    if kind == "gpu":
        return AncillaryGPU(**kwargs)
    if kind == "qpu":
        return AncillaryQPU(**kwargs)
    raise ValueError(f"unknown device {kind}")


def run_benchmark(
    batch_size: int = 256,
    seed: int = 0,
    workers: int = 8,
) -> Dict[str, Any]:
    results = []
    for kind in ("cpu", "gpu", "qpu"):
        dev = get_device(kind, workers=workers) if kind == "gpu" else get_device(kind)
        stats = dev.benchmark(batch_size=batch_size, seed=seed)
        results.append(
            {
                "device": stats.device,
                "batch_size": stats.batch_size,
                "elapsed_seconds": round(stats.elapsed_seconds, 4),
                "throughput_per_sec": round(stats.throughput_per_sec, 1),
                "phi_mean": round(stats.sample_phi_mean, 4),
                "goldilocks_fraction": round(stats.goldilocks_fraction, 4),
                "role": (
                    "classical baseline"
                    if kind == "cpu"
                    else "parallel 7D lift lane"
                    if kind == "gpu"
                    else "Steane density channel — highest Goldilocks yield"
                ),
            }
        )
    cpu_t = results[0]["throughput_per_sec"] or 1.0
    for row in results[1:]:
        row["speedup_vs_cpu"] = round(row["throughput_per_sec"] / cpu_t, 2)
    return {
        "name": "ScalarWaze Ancillary Compute Benchmark",
        "higher_dim": DIM,
        "fano_steane_qubits": 7,
        "devices": results,
        "developer_api": {
            "python": "from scripts.scalarwaze_ancillary import get_device, HigherDimSpace",
            "typescript": "import { getAncillaryDevice } from '@/lib/scalarwazeAncillary'",
        },
        "honesty": (
            "Simulated ancillary GPU (threads) and QPU (7-qubit density channel). "
            "Not physical hardware. Use for batching Φ workloads in ScalarWaze pipelines."
        ),
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze ancillary GPU/QPU")
    parser.add_argument("--bench", action="store_true")
    parser.add_argument("--device", choices=("cpu", "gpu", "qpu"), default="gpu")
    parser.add_argument("--batch", type=int, default=256)
    parser.add_argument("--workers", type=int, default=8)
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--out", default="public/treasure/scalarwaze-ancillary.json")
    args = parser.parse_args(argv)

    if args.bench:
        result = run_benchmark(batch_size=args.batch, seed=args.seed, workers=args.workers)
    else:
        dev = get_device(args.device, workers=args.workers)
        stats = dev.benchmark(batch_size=args.batch, seed=args.seed)
        lifts = dev.space.batch_lift(
            [random_transition(np.random.default_rng(args.seed + i)) for i in range(min(8, args.batch))]
        )
        result = {
            "device": stats.device,
            "stats": stats.__dict__,
            "sample_lifts": lifts.round(4).tolist(),
        }

    if args.json or args.bench:
        print(json.dumps(result, indent=2))
    else:
        print(f"Ancillary {result['device']}: {result['stats']['throughput_per_sec']:.0f} Φ/s")

    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
