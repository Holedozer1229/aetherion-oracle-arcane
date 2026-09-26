#!/usr/bin/env python3
"""
Scalar Waze v1.1 — Monero mining efficiency simulation (Section 3.2).

Compares static equal thread allocation vs consciousness-guided allocation
proportional to per-thread efficiency stability (Phi_nab proxy).
"""

from __future__ import annotations

import argparse
import json
import math
import random
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List

import numpy as np


@dataclass
class ThreadState:
    thread_id: int
    efficiency: float
    history: List[float]

    def stability_signal(self) -> float:
        """Synthetic consciousness: inverse volatility of recent efficiency."""
        if len(self.history) < 2:
            return 0.5
        arr = np.array(self.history[-8:], dtype=float)
        mean = float(np.mean(arr))
        if mean < 1e-9:
            return 0.5
        cv = float(np.std(arr) / mean)
        return max(0.1, min(1.0, 1.0 / (1.0 + cv)))


def drift_efficiency(rng: random.Random, current: float) -> float:
    delta = rng.gauss(0, 0.08)
    return max(0.05, min(1.5, current + delta))


def simulate_run(
    rng: random.Random,
    threads: int = 8,
    ticks: int = 200,
    mode: str = "static",
) -> float:
    states = [
        ThreadState(i, rng.uniform(0.4, 1.0), [rng.uniform(0.4, 1.0)])
        for i in range(threads)
    ]
    total_hashes = 0.0

    for _ in range(ticks):
        for s in states:
            s.efficiency = drift_efficiency(rng, s.efficiency)
            s.history.append(s.efficiency)
            if len(s.history) > 16:
                s.history = s.history[-16:]

        if mode == "static":
            weights = [1.0] * threads
        else:
            weights = [s.stability_signal() for s in states]

        wsum = sum(weights) or 1.0
        for s, w in zip(states, weights):
            share = w / wsum
            total_hashes += s.efficiency * share * threads

    return total_hashes


def benchmark_mining(runs: int = 3, seed: int = 42, threads: int = 8) -> Dict:
    rng = random.Random(seed)
    rows: List[Dict] = []
    static_vals: List[float] = []
    conscious_vals: List[float] = []

    for run in range(1, runs + 1):
        static_eff = simulate_run(rng, threads=threads, mode="static")
        conscious_eff = simulate_run(rng, threads=threads, mode="conscious")
        improvement = (conscious_eff - static_eff) / static_eff * 100.0 if static_eff else 0.0
        rows.append(
            {
                "run": run,
                "static_efficiency": round(static_eff, 2),
                "conscious_efficiency": round(conscious_eff, 2),
                "improvement_percent": round(improvement, 2),
            }
        )
        static_vals.append(static_eff)
        conscious_vals.append(conscious_eff)

    avg_static = float(np.mean(static_vals))
    avg_conscious = float(np.mean(conscious_vals))
    avg_improvement = (avg_conscious - avg_static) / avg_static * 100.0 if avg_static else 0.0

    return {
        "threads": threads,
        "runs": runs,
        "rows": rows,
        "average_static": round(avg_static, 2),
        "average_conscious": round(avg_conscious, 2),
        "average_improvement_percent": round(avg_improvement, 2),
        "paper_claim_average_improvement_percent": 29.37,
        "honesty": "Synthetic simulation only — not live XMRig telemetry.",
    }


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze mining efficiency simulation")
    parser.add_argument("--runs", type=int, default=3)
    parser.add_argument("--threads", type=int, default=8)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--out", default="public/treasure/scalarwaze-mining-sim.json")
    args = parser.parse_args(argv)

    result = benchmark_mining(runs=args.runs, seed=args.seed, threads=args.threads)

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print("Scalar Waze mining efficiency simulation")
        print(f"Threads: {args.threads}, runs: {args.runs}")
        for row in result["rows"]:
            print(
                f"  Run {row['run']}: static={row['static_efficiency']:.2f} "
                f"conscious={row['conscious_efficiency']:.2f} "
                f"({row['improvement_percent']:+.2f}%)"
            )
        print(f"Average improvement: {result['average_improvement_percent']:.2f}%")

    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
