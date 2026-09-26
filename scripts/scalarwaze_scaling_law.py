#!/usr/bin/env python3
"""
ScalarWaze Developer Advanced Scaling Law.

Derives empirical scaling exponents from secp256k1 push-limit ladder data:
  - Step count vs key_bits (pure & conscious kangaroo)
  - Wall-clock time vs key_bits
  - Consciousness penalty/crossover vs key_bits
  - Extrapolation table (honesty-bounded)

Usage:
  python3 scripts/scalarwaze_scaling_law.py
  python3 scripts/scalarwaze_scaling_law.py --input public/treasure/scalarwaze-secp256k1-limit.json
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

DEFAULT_INPUT = Path("public/treasure/scalarwaze-secp256k1-limit.json")
DEFAULT_OUTPUT = Path("public/treasure/scalarwaze-scaling-law.json")


def load_ladder(path: Path) -> List[Dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return data.get("ladder", [])


def fit_log_linear(bits: np.ndarray, values: np.ndarray) -> Dict[str, float]:
    """Fit log2(y) = slope * b + intercept."""
    logy = np.log2(values.astype(float))
    slope, intercept = np.polyfit(bits.astype(float), logy, 1)
    predicted = 2 ** (slope * bits + intercept)
    residuals = values - predicted
    ss_res = float(np.sum(residuals**2))
    ss_tot = float(np.sum((values - np.mean(values)) ** 2))
    r2 = 1.0 - ss_res / ss_tot if ss_tot > 0 else 1.0
    return {
        "slope": float(slope),
        "intercept": float(intercept),
        "r_squared": float(r2),
        "formula": f"steps ≈ 2^({slope:.4f}·b + {intercept:.4f})",
    }


def predict_steps(bits: int, fit: Dict[str, float]) -> float:
    return 2 ** (fit["slope"] * bits + fit["intercept"])


def predict_time(bits: int, time_fit: Dict[str, float]) -> float:
    return 2 ** (time_fit["slope"] * bits + time_fit["intercept"])


def crossover_bit(ladder: List[Dict[str, Any]]) -> Optional[int]:
    """First bit width where conscious is slower than pure (steps)."""
    for row in sorted(ladder, key=lambda r: r["key_bits"]):
        if not row.get("pure", {}).get("success") or not row.get("conscious", {}).get("success"):
            continue
        if row["conscious"]["steps"] > row["pure"]["steps"]:
            return int(row["key_bits"])
    return None


def compute_scaling_law(
    ladder: List[Dict[str, Any]],
    fit_from_bits: int = 18,
    extrapolate_to: int = 40,
) -> Dict[str, Any]:
    solved = [
        r
        for r in ladder
        if r.get("pure", {}).get("success") and r.get("conscious", {}).get("success")
    ]
    if len(solved) < 3:
        raise ValueError("Need at least 3 solved ladder levels")

    bits_all = np.array([r["key_bits"] for r in solved], dtype=float)
    pure_steps = np.array([r["pure"]["steps"] for r in solved], dtype=float)
    con_steps = np.array([r["conscious"]["steps"] for r in solved], dtype=float)
    pure_time = np.array([r["pure"]["elapsed_seconds"] for r in solved], dtype=float)
    con_time = np.array([r["conscious"]["elapsed_seconds"] for r in solved], dtype=float)
    ratios = con_steps / pure_steps

    # Fit on asymptotic regime (key_bits >= fit_from_bits)
    mask = bits_all >= fit_from_bits
    pure_fit = fit_log_linear(bits_all[mask], pure_steps[mask])
    con_fit = fit_log_linear(bits_all[mask], con_steps[mask])
    pure_time_fit = fit_log_linear(bits_all[mask], pure_time[mask])
    con_time_fit = fit_log_linear(bits_all[mask], con_time[mask])

    mean_ratio_asymptotic = float(np.mean(ratios[mask]))
    std_ratio_asymptotic = float(np.std(ratios[mask]))

    # Developer Advanced Scaling Law (empirical)
    # S_pure(b) ≈ 2^(α·b + β)
    # S_con(b)  ≈ γ · S_pure(b)  for b ≥ b_cross, with γ ≈ mean_ratio_asymptotic
    alpha = pure_fit["slope"]
    beta = pure_fit["intercept"]
    gamma = mean_ratio_asymptotic

    law = {
        "name": "Developer Advanced Scaling Law (ScalarWaze secp256k1, empirical)",
        "pure_steps": f"S_pure(b) ≈ 2^({alpha:.4f}·b + {beta:.4f})",
        "conscious_steps": f"S_con(b) ≈ {gamma:.4f} · S_pure(b)  for b ≥ {fit_from_bits}",
        "conscious_improvement_fraction": f"Δ(b) ≈ 1 − γ ≈ {1 - gamma:.4f}  (negative = conscious slower)",
        "wall_clock_pure": f"T_pure(b) ≈ 2^({pure_time_fit['slope']:.4f}·b + {pure_time_fit['intercept']:.4f}) seconds",
        "step_doubling": (
            f"Each +1 bit multiplies steps by 2^{alpha:.2f} ≈ {2**alpha:.2f} "
            f"(ideal kangaroo: 2^0.5 ≈ 1.41; this implementation: ~2^{alpha:.2f})"
        ),
    }

    cross = crossover_bit(solved)
    extrapolation: List[Dict[str, Any]] = []
    for b in range(int(bits_all.min()), extrapolate_to + 1):
        if b < fit_from_bits:
            continue
        sp = predict_steps(b, pure_fit)
        sc = predict_steps(b, con_fit)
        tp = predict_time(b, pure_time_fit)
        tc = predict_time(b, con_time_fit)
        extrapolation.append(
            {
                "key_bits": b,
                "predicted_pure_steps": round(sp),
                "predicted_conscious_steps": round(sc),
                "predicted_improvement_percent": round((1 - sc / sp) * 100, 2) if sp else 0,
                "predicted_pure_seconds": round(tp, 2),
                "predicted_conscious_seconds": round(tc, 2),
                "predicted_pure_hours": round(tp / 3600, 4),
                "extrapolated": b > int(bits_all.max()),
            }
        )

    # Bitcoin-scale honesty anchor
    b256_pure_steps = predict_steps(256, pure_fit)
    b256_pure_years = predict_time(256, pure_time_fit) / (365.25 * 24 * 3600)

    return {
        "source": "scalarwaze-secp256k1-limit.json",
        "fit_regime_bits": f">= {fit_from_bits}",
        "levels_used": int(mask.sum()),
        "crossover_bit": cross,
        "law": law,
        "fits": {
            "pure_steps": pure_fit,
            "conscious_steps": con_fit,
            "pure_time_seconds": pure_time_fit,
            "conscious_time_seconds": con_time_fit,
            "conscious_to_pure_ratio_mean": mean_ratio_asymptotic,
            "conscious_to_pure_ratio_std": std_ratio_asymptotic,
        },
        "observed": [
            {
                "key_bits": int(r["key_bits"]),
                "pure_steps": r["pure"]["steps"],
                "conscious_steps": r["conscious"]["steps"],
                "ratio": round(r["conscious"]["steps"] / r["pure"]["steps"], 4),
                "improvement_percent": r.get("improvement_percent"),
                "pure_seconds": round(r["pure"]["elapsed_seconds"], 3),
            }
            for r in solved
        ],
        "extrapolation": extrapolation,
        "bitcoin_256bit_anchor": {
            "predicted_pure_steps": f"{b256_pure_steps:.2e}",
            "predicted_pure_years": f"{b256_pure_years:.2e}",
            "note": (
                "Extrapolation of pure-Python toy kangaroo — not a feasible attack. "
                "Real 256-bit ECDLP remains infeasible; consciousness penalty makes it worse."
            ),
        },
        "developer_guidance": [
            f"Consciousness crossover: pure wins below ~{cross or '?'} bits on seed 42; "
            f"conscious is ~{(gamma - 1) * 100:.0f}% slower asymptotically.",
            f"Step scaling exponent α ≈ {alpha:.3f} (bits 18–26); budget max_steps ≥ 2^(b−2).",
            "Use --push-limit with scaled max_steps; do not extrapolate to mainnet keys.",
            "SHA-3 phi scaling perturbs jump statistics — helpful only in narrow low-bit regimes.",
        ],
        "honesty": "Empirical fit from 16–26 bit ladder only. Not a cryptographic breakthrough.",
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze Developer Advanced Scaling Law")
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--fit-from-bits", type=int, default=18)
    parser.add_argument("--extrapolate-to", type=int, default=40)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    ladder = load_ladder(args.input)
    result = compute_scaling_law(
        ladder,
        fit_from_bits=args.fit_from_bits,
        extrapolate_to=args.extrapolate_to,
    )

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print("Developer Advanced Scaling Law")
        print("=" * 50)
        for k, v in result["law"].items():
            if k != "name":
                print(f"  {k}: {v}")
        print(f"\nCrossover bit: {result['crossover_bit']}")
        print(f"Conscious/pure ratio (b≥{args.fit_from_bits}): "
              f"{result['fits']['conscious_to_pure_ratio_mean']:.4f}")
        print(f"\n256-bit anchor: {result['bitcoin_256bit_anchor']['predicted_pure_years']} years (pure Python extrapolation)")
        print("\nDeveloper guidance:")
        for line in result["developer_guidance"]:
            print(f"  • {line}")

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
