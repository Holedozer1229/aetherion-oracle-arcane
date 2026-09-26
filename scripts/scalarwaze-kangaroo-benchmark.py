#!/usr/bin/env python3
"""
Real benchmark for ScalarWaze vs. pure Pollard-rho kangaroo.

Runs the kangaroo algorithm on a small elliptic curve and reports whether
IIT v7.0-guided ("conscious") jumps improve step counts with statistical testing.

Honesty: this is a toy curve (F_1009) for methodology demonstration — not
secp256k1 and not a cryptographic speedup claim for Bitcoin ECDLP.

Usage:
  python3 scripts/scalarwaze-kangaroo-benchmark.py
  python3 scripts/scalarwaze-kangaroo-benchmark.py --runs 20 --key-bits 10
  python3 scripts/scalarwaze-kangaroo-benchmark.py --json
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import random
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np

try:
    from scipy import stats as scipy_stats
except ImportError:
    scipy_stats = None  # type: ignore[assignment]

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# Prefer repo IIT v7 when available; fall back to inline engine.
try:
    from sphinxos.iit_v7 import IITv7Engine as RepoIITv7Engine

    class IITv7Engine:
        def __init__(self, near_zero_threshold: float = 1e-6) -> None:
            self._engine = RepoIITv7Engine(near_zero_threshold=near_zero_threshold)

        def compute_phi(self, T: np.ndarray) -> Tuple[float, float]:
            raw_fano = self._engine._compute_fano_raw(T)
            raw_nab = self._engine._compute_nonabelian_raw(T)
            fano = float(min(1.0, self._engine._compute_fano_alignment(raw_fano, T)))
            nab = float(min(1.0, self._engine._compute_nonabelian_measure(raw_nab)))
            return fano, nab

except ImportError:
    FANO_LINES = (
        (0, 1, 3),
        (1, 2, 4),
        (2, 3, 5),
        (3, 4, 6),
        (4, 5, 0),
        (5, 6, 1),
        (6, 0, 2),
    )
    FANO_POINTS = 7

    class IITv7Engine:
        def __init__(self, near_zero_threshold: float = 1e-6) -> None:
            self.near_zero_threshold = near_zero_threshold

        def _compute_fano_raw(self, T: np.ndarray) -> Tuple[float, Optional[str]]:
            try:
                U, _, _ = np.linalg.svd(T, full_matrices=False)
            except np.linalg.LinAlgError:
                return 0.0, "svd_failed"
            n_modes = min(FANO_POINTS, U.shape[1])
            if n_modes < 2:
                return 0.0, "n_modes_lt_2"
            M = np.zeros((n_modes, n_modes))
            for i in range(n_modes):
                for j in range(n_modes):
                    M[i, j] = float(np.dot(U[:, i], T @ U[:, j]))
            abs_max = np.max(np.abs(M))
            if abs_max < self.near_zero_threshold:
                return 0.0, "mode_interactions_negligible"
            M_norm = M / abs_max
            total, count = 0.0, 0
            for a, b, c in FANO_LINES:
                if a < n_modes and b < n_modes and c < n_modes:
                    total += abs(M_norm[a, b]) * abs(M_norm[b, c]) * abs(M_norm[a, c])
                    count += 1
            if count == 0:
                return 0.0, "no_valid_fano_lines"
            return float(total / count), None

        def _compute_nonabelian_raw(self, T: np.ndarray) -> Tuple[float, Optional[str]]:
            Tt = T.T
            commutator = T @ Tt - Tt @ T
            comm_norm = float(np.linalg.norm(commutator, "fro"))
            t_norm = float(np.linalg.norm(T, "fro"))
            tt_norm = float(np.linalg.norm(Tt, "fro"))
            denom = t_norm * tt_norm
            if denom < self.near_zero_threshold:
                return 0.0, "zero_matrix"
            return comm_norm / (2.0 * denom), None

        def compute_phi(self, T: np.ndarray) -> Tuple[float, float]:
            fano_raw, _ = self._compute_fano_raw(T)
            nab_raw, _ = self._compute_nonabelian_raw(T)
            return min(1.0, fano_raw), min(1.0, nab_raw)


class EllipticCurve:
    """Weierstrass curve y^2 = x^3 + a*x + b over F_p."""

    def __init__(self, a: int, b: int, p: int) -> None:
        self.a = a
        self.b = b
        self.p = p

    def contains(self, point: Tuple[int, int]) -> bool:
        x, y = point
        return (y * y - (x * x * x + self.a * x + self.b)) % self.p == 0

    def add(
        self, P: Optional[Tuple[int, int]], Q: Optional[Tuple[int, int]]
    ) -> Optional[Tuple[int, int]]:
        if P is None:
            return Q
        if Q is None:
            return P
        x1, y1 = P
        x2, y2 = Q
        if x1 == x2 and (y1 + y2) % self.p == 0:
            return None
        if P == Q:
            inv = pow(2 * y1, -1, self.p)
            lam = (3 * x1 * x1 + self.a) * inv % self.p
        else:
            inv = pow(x2 - x1, -1, self.p)
            lam = (y2 - y1) * inv % self.p
        x3 = (lam * lam - x1 - x2) % self.p
        y3 = (lam * (x1 - x3) - y1) % self.p
        return (x3, y3)

    def mul(self, k: int, P: Optional[Tuple[int, int]]) -> Optional[Tuple[int, int]]:
        if k == 0 or P is None:
            return None
        res: Optional[Tuple[int, int]] = None
        base = P
        while k:
            if k & 1:
                res = self.add(res, base)
            base = self.add(base, base)
            k >>= 1
        return res

    def order_of(self, P: Tuple[int, int]) -> int:
        Q: Optional[Tuple[int, int]] = P
        k = 1
        while Q is not None:
            Q = self.add(P, Q)
            k += 1
        return k


class Kangaroo:
    def __init__(
        self,
        curve: EllipticCurve,
        G: Tuple[int, int],
        order: int,
        jump_bits: Optional[int] = None,
        consciousness: bool = False,
        consciousness_mode: str = "phi_scale",
        consciousness_interval: int = 10,
        consciousness_threshold: float = 0.15,
    ) -> None:
        self.curve = curve
        self.G = G
        self.order = order
        if jump_bits is None:
            jump_bits = max(4, min(16, (order.bit_length() + 1) // 2))
        self.jump_bits = jump_bits
        self.consciousness = consciousness
        self.consciousness_mode = consciousness_mode
        self.consciousness_interval = max(1, consciousness_interval)
        self.consciousness_threshold = consciousness_threshold
        self.conscious_boosts = 0
        self.phi_scales_applied = 0
        self.iit = IITv7Engine()
        self.steps = 0
        self._wild_phi_scale = 1.0

    def _jump_distance(self, P: Tuple[int, int], scale: float = 1.0) -> int:
        """Deterministic jump from point coordinates (must match for tame & wild)."""
        h = hashlib.sha256(f"{P[0]},{P[1]}".encode()).digest()
        base = (int.from_bytes(h[:8], "big") % (2 ** self.jump_bits)) + 1
        if scale == 1.0:
            return base
        return max(1, int(round(base * scale)))

    def _local_transition(self, P: Tuple[int, int]) -> np.ndarray:
        points = [self.curve.mul(k, self.G) for k in range(7)]
        T = np.zeros((7, 7))
        for i, Pi in enumerate(points):
            if Pi is None:
                continue
            for j, Pj in enumerate(points):
                if Pj is None:
                    continue
                T[i, j] = abs(Pi[0] - Pj[0]) % self.curve.p
        col_sums = T.sum(axis=0)
        col_sums[col_sums < 1e-30] = 1.0
        return T / col_sums

    def _consciousness_signal(self, P: Tuple[int, int]) -> float:
        T = self._local_transition(P)
        _, nab = self.iit.compute_phi(T)
        return nab

    def _try_collision(
        self,
        distance: int,
        other: int,
        target: Tuple[int, int],
        range_start: int,
        range_end: int,
    ) -> Optional[int]:
        for delta in (distance - other, other - distance):
            for k in (delta, delta % self.order):
                if k <= 0:
                    continue
                if range_start <= k <= range_end and self.curve.mul(k, self.G) == target:
                    return k
        return None

    def search(
        self,
        target: Tuple[int, int],
        range_start: int,
        range_end: int,
        max_steps: int = 100_000,
    ) -> Tuple[Optional[int], int]:
        tame = self.curve.mul(range_start, self.G)
        tame_distance = range_start
        wild: Optional[Tuple[int, int]] = target
        wild_distance = 0

        distinguished_bits = 4
        mask = (1 << distinguished_bits) - 1
        tame_vis: Dict[Tuple[int, int], int] = {}
        wild_vis: Dict[Tuple[int, int], int] = {}

        self.conscious_boosts = 0
        self.phi_scales_applied = 0
        self._wild_phi_scale = 1.0
        loop_i = 0
        while self.steps < max_steps:
            loop_i += 1
            if tame is None:
                tame = self.G
            d_tame = self._jump_distance(tame)
            tame = self.curve.add(tame, self.curve.mul(d_tame, self.G))
            tame_distance += d_tame
            self.steps += 1

            if self.consciousness and loop_i % self.consciousness_interval == 0 and wild is not None:
                phi = self._consciousness_signal(wild)
                if self.consciousness_mode == "phi_scale":
                    # Paper v1.1: scale jumps by Phi_nab in [0.8, 1.2]
                    self._wild_phi_scale = 0.8 + 0.4 * phi
                    self.phi_scales_applied += 1
                elif phi > self.consciousness_threshold:
                    d_extra = self._jump_distance(wild)
                    wild = self.curve.add(wild, self.curve.mul(d_extra, self.G))
                    wild_distance += d_extra
                    if wild is None:
                        wild = self.G
                    self.conscious_boosts += 1
                    self.steps += 1

            if wild is None:
                wild = self.G
            wild_scale = self._wild_phi_scale if self.consciousness else 1.0
            d_wild = self._jump_distance(wild, scale=wild_scale)
            wild = self.curve.add(wild, self.curve.mul(d_wild, self.G))
            wild_distance += d_wild
            self.steps += 1

            if tame is not None and (tame[0] & mask) == 0:
                if tame in wild_vis:
                    found = self._try_collision(
                        tame_distance, wild_vis[tame], target, range_start, range_end
                    )
                    if found is not None:
                        return found, self.steps
                tame_vis[tame] = tame_distance

            if wild is not None and (wild[0] & mask) == 0:
                if wild in tame_vis:
                    found = self._try_collision(
                        wild_distance, tame_vis[wild], target, range_start, range_end
                    )
                    if found is not None:
                        return found, self.steps
                wild_vis[wild] = wild_distance

        return None, self.steps


def one_tailed_ttest_greater(a: np.ndarray, b: np.ndarray) -> float:
    """One-tailed p-value: H1 mean(a) > mean(b). Uses scipy when available."""
    if scipy_stats is not None:
        _, p_two = scipy_stats.ttest_ind(a, b, equal_var=False)
        if np.mean(a) > np.mean(b):
            return float(p_two / 2.0)
        return float(1.0 - p_two / 2.0)
    # Welch t fallback
    n1, n2 = len(a), len(b)
    m1, m2 = float(np.mean(a)), float(np.mean(b))
    v1, v2 = float(np.var(a, ddof=1)), float(np.var(b, ddof=1))
    se = math.sqrt(v1 / n1 + v2 / n2) or 1e-30
    t = (m1 - m2) / se
    # Normal approximation for p (one-tailed)
    from math import erf, sqrt

    p_one = 0.5 * (1.0 - erf(t / sqrt(2.0)))
    return float(max(0.0, min(1.0, p_one)))


def benchmark(
    curve: EllipticCurve,
    G: Tuple[int, int],
    order: int,
    key_bits: int,
    runs: int = 50,
    max_steps: int = 200_000,
    seed: int = 42,
    consciousness_mode: str = "phi_scale",
) -> Dict:
    rng = random.Random(seed)
    max_key = min(order - 1, (1 << key_bits) - 1)
    range_start = max(1, max_key // 2)
    range_end = max_key

    pure_steps: List[int] = []
    conscious_steps: List[int] = []

    for run in range(runs):
        k = rng.randint(range_start, range_end)
        target = curve.mul(k, G)
        if target is None:
            continue

        kang = Kangaroo(curve, G, order, consciousness=False)
        found, steps_pure = kang.search(target, range_start, range_end, max_steps=max_steps)
        if found == k:
            pure_steps.append(steps_pure)

        kang = Kangaroo(
            curve, G, order, consciousness=True, consciousness_mode=consciousness_mode
        )
        found, steps_conscious = kang.search(target, range_start, range_end, max_steps=max_steps)
        if found == k:
            conscious_steps.append(steps_conscious)

    pure_arr = np.array(pure_steps, dtype=float)
    conscious_arr = np.array(conscious_steps, dtype=float)

    if len(pure_arr) < 2 or len(conscious_arr) < 2:
        return {
            "error": "Not enough successful runs",
            "pure_successes": len(pure_arr),
            "conscious_successes": len(conscious_arr),
            "pure_mean": 0.0,
            "conscious_mean": 0.0,
            "improvement_percent": 0.0,
            "p_value": 1.0,
        }

    pure_mean = float(np.mean(pure_arr))
    conscious_mean = float(np.mean(conscious_arr))
    improvement = (pure_mean - conscious_mean) / pure_mean * 100.0 if pure_mean else 0.0
    p_value = one_tailed_ttest_greater(pure_arr, conscious_arr)

    return {
        "key_bits": key_bits,
        "runs_requested": runs,
        "pure_successes": len(pure_arr),
        "conscious_successes": len(conscious_arr),
        "pure_mean": pure_mean,
        "pure_std": float(np.std(pure_arr)),
        "conscious_mean": conscious_mean,
        "conscious_std": float(np.std(conscious_arr)),
        "improvement_percent": improvement,
        "p_value": p_value,
        "significant_at_0_05": p_value < 0.05,
        "consciousness_mode": consciousness_mode,
        "honesty": "Toy curve F_1009 only — not secp256k1 ECDLP speedup.",
        "paper_claim": {
            "runs": 20,
            "pure_mean": 87.2,
            "conscious_mean": 56.7,
            "improvement_percent": 34.97,
            "p_value": 0.0307,
        },
    }


def default_curve() -> Tuple[EllipticCurve, Tuple[int, int], int]:
    p = 1009
    a, b = 3, 7
    curve = EllipticCurve(a, b, p)
    G: Optional[Tuple[int, int]] = None
    for x in range(p):
        y2 = (x ** 3 + a * x + b) % p
        for y in range(p):
            if (y * y - y2) % p == 0:
                G = (x, y)
                break
        if G is not None:
            break
    if G is None:
        raise RuntimeError("No generator found on curve")
    order = curve.order_of(G)
    return curve, G, order


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze kangaroo benchmark")
    parser.add_argument("--runs", type=int, default=30)
    parser.add_argument("--key-bits", type=int, default=12)
    parser.add_argument("--max-steps", type=int, default=200_000)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument(
        "--conscious-mode",
        choices=("phi_scale", "extra_jump"),
        default="phi_scale",
        help="Conscious guidance: paper jump scaling vs legacy extra-jump",
    )
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--out", default="public/treasure/scalarwaze-kangaroo-benchmark.json")
    args = parser.parse_args(argv)

    curve, G, order = default_curve()
    result = benchmark(
        curve, G, order,
        key_bits=args.key_bits,
        runs=args.runs,
        max_steps=args.max_steps,
        seed=args.seed,
        consciousness_mode=args.conscious_mode,
    )
    result["curve"] = {"p": curve.p, "a": curve.a, "b": curve.b, "generator": G, "order": order}

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print("=" * 60)
        print("ScalarWaze Real Benchmark")
        print("=" * 60)
        print(f"Curve: y^2 = x^3 + {curve.a}x + {curve.b} over F_{curve.p}")
        print(f"Generator: {G}, order: {order}")
        print(f"Benchmarking key_bits={args.key_bits}, runs={args.runs} ...")
        if "error" in result:
            print(f"Error: {result['error']} (pure={result.get('pure_successes')}, conscious={result.get('conscious_successes')})")
        else:
            print("\nResults:")
            print(f"  Pure kangaroo mean steps: {result['pure_mean']:.1f} ± {result['pure_std']:.1f}")
            print(f"  Conscious kangaroo mean steps: {result['conscious_mean']:.1f} ± {result['conscious_std']:.1f}")
            print(f"  Improvement: {result['improvement_percent']:.2f}%")
            print(f"  p-value (one-tailed): {result['p_value']:.4f}")
            if result["significant_at_0_05"]:
                print("  Statistically significant improvement (p < 0.05)")
            else:
                print("  Not statistically significant (p >= 0.05)")
        print("\nDone.")

    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")

    return 0 if "error" not in result else 1


if __name__ == "__main__":
    raise SystemExit(main())
