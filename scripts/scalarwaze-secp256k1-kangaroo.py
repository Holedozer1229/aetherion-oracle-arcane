#!/usr/bin/env python3
"""
ScalarWaze — secp256k1 kangaroo with dynamic hash-based consciousness (Keccak/SHA-3).

Demonstrates Pollard kangaroo on Bitcoin's curve with a SHA-3-derived phi signal
that scales wild-kangaroo jump distances in [0.8, 1.2].

Honesty: searches only tiny key intervals for methodology demo (push-limit mode
tests up to ~26-bit in pure Python). This does not break secp256k1 or enable
practical ECDLP on real Bitcoin keys.

Usage:
  python3 scripts/scalarwaze-secp256k1-kangaroo.py
  python3 scripts/scalarwaze-secp256k1-kangaroo.py --key-bits 14 --runs 5 --json
  python3 scripts/scalarwaze-secp256k1-kangaroo.py --push-limit --max-bits 26
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Tuple

P = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2F
A = 0
B = 7
Gx = 0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798
Gy = 0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8
ORDER = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141


@dataclass(frozen=True)
class Point:
    x: int
    y: int
    infinity: bool = False

    def is_infinity(self) -> bool:
        return self.infinity

    def __eq__(self, other: object) -> bool:
        if not isinstance(other, Point):
            return NotImplemented
        if self.infinity and other.infinity:
            return True
        if self.infinity or other.infinity:
            return False
        return self.x == other.x and self.y == other.y

    def __hash__(self) -> int:
        if self.infinity:
            return 0
        return hash((self.x, self.y))


G = Point(Gx, Gy)


def inv_mod(a: int, p: int = P) -> int:
    return pow(a, -1, p)


def add_points(p1: Point, p2: Point) -> Point:
    if p1.infinity:
        return Point(p2.x, p2.y, p2.infinity)
    if p2.infinity:
        return Point(p1.x, p1.y, p1.infinity)
    if p1.x == p2.x and (p1.y + p2.y) % P == 0:
        return Point(0, 0, True)
    if p1.x == p2.x and p1.y == p2.y:
        m = (3 * p1.x * p1.x + A) * inv_mod(2 * p1.y) % P
    else:
        m = (p2.y - p1.y) * inv_mod(p2.x - p1.x) % P
    x3 = (m * m - p1.x - p2.x) % P
    y3 = (m * (p1.x - x3) - p1.y) % P
    return Point(x3, y3)


def mul_point(k: int, p: Point) -> Point:
    res = Point(0, 0, True)
    base = Point(p.x, p.y, p.infinity)
    while k:
        if k & 1:
            res = add_points(res, base)
        base = add_points(base, base)
        k >>= 1
    return res


def point_key(p: Point) -> Optional[Tuple[int, int]]:
    if p.is_infinity():
        return None
    return (p.x, p.y)


def consciousness_phi(p: Point) -> float:
    """Deterministic SHA-3 (Keccak) signal in [0, 1) from point x-coordinate."""
    h = hashlib.sha3_256(str(p.x).encode()).digest()
    return int.from_bytes(h, "big") / float(2**256)


class Kangaroo:
    def __init__(self, generator: Point, order: int, jump_bits: int = 8, conscious: bool = False) -> None:
        self.G = generator
        self.order = order
        self.jump_bits = jump_bits
        self.conscious = conscious
        self.steps = 0

    def _jump_distance(self, p: Point, phi: float = 0.0) -> int:
        h = hashlib.sha256(str(p.x).encode()).digest()
        base = (int.from_bytes(h[:2], "big") % (2**self.jump_bits)) + 1
        if self.conscious:
            scale = 0.8 + 0.4 * phi
            return max(1, int(base * scale))
        return base

    def _try_collision(
        self,
        distance: int,
        other: int,
        target: Point,
        range_start: int,
        range_end: int,
    ) -> Optional[int]:
        for delta in (distance - other, other - distance):
            for k in (delta, delta % self.order):
                if range_start <= k <= range_end and mul_point(k, self.G) == target:
                    return k
        return None

    def search(
        self,
        target: Point,
        range_start: int,
        range_end: int,
        max_steps: int = 50_000,
        progress_interval: int = 0,
    ) -> Tuple[Optional[int], int]:
        tame = mul_point(range_start, self.G)
        tame_distance = range_start
        wild = target
        wild_distance = 0

        tame_visited: Dict[Tuple[int, int], int] = {}
        wild_visited: Dict[Tuple[int, int], int] = {}
        self.steps = 0
        last_phi = 0.0

        while self.steps < max_steps:
            d = self._jump_distance(tame, 0.0)
            tame = add_points(tame, mul_point(d, self.G))
            tame_distance += d
            if tame.is_infinity():
                tame = self.G
            self.steps += 1

            key = point_key(tame)
            if key is not None:
                if key in wild_visited:
                    found = self._try_collision(
                        tame_distance, wild_visited[key], target, range_start, range_end
                    )
                    if found is not None:
                        return found, self.steps
                tame_visited[key] = tame_distance

            phi = consciousness_phi(wild) if self.conscious else 0.0
            last_phi = phi
            d = self._jump_distance(wild, phi)
            wild = add_points(wild, mul_point(d, self.G))
            wild_distance += d
            if wild.is_infinity():
                wild = self.G
            self.steps += 1

            key = point_key(wild)
            if key is not None:
                if key in tame_visited:
                    found = self._try_collision(
                        wild_distance, tame_visited[key], target, range_start, range_end
                    )
                    if found is not None:
                        return found, self.steps
                wild_visited[key] = wild_distance

            if progress_interval and self.steps % progress_interval == 0:
                print(f"  steps={self.steps}, phi={last_phi:.4f}")

        return None, self.steps


def quick_test(
    key_bits: int = 16,
    max_steps: int = 50_000,
    seed: Optional[int] = None,
    jump_bits: int = 8,
) -> Dict:
    rng = random.Random(seed)
    range_end = (1 << key_bits) - 1
    k = rng.randint(1, range_end)
    target = mul_point(k, G)

    results: Dict[str, Dict] = {}
    for conscious in (False, True):
        label = "conscious" if conscious else "pure"
        t0 = time.time()
        kang = Kangaroo(G, ORDER, jump_bits=jump_bits, conscious=conscious)
        found, steps = kang.search(target, 1, range_end, max_steps=max_steps)
        elapsed = time.time() - t0
        results[label] = {
            "found": found,
            "steps": steps,
            "elapsed_seconds": elapsed,
            "success": found == k,
        }

    improvement_percent = 0.0
    if results["pure"]["success"] and results["conscious"]["success"]:
        base = results["pure"]["steps"]
        conscious_steps = results["conscious"]["steps"]
        improvement_percent = (base - conscious_steps) / base * 100.0 if base else 0.0

    return {
        "curve": "secp256k1",
        "key_bits": key_bits,
        "target_key": k,
        "max_steps": max_steps,
        "jump_bits": jump_bits,
        "pure": results["pure"],
        "conscious": results["conscious"],
        "improvement_percent": improvement_percent,
        "honesty": "Tiny key interval only — not a break of Bitcoin ECDLP.",
    }


def benchmark(
    key_bits: int = 14,
    runs: int = 3,
    max_steps: int = 100_000,
    seed: int = 42,
    jump_bits: int = 8,
) -> Dict:
    rng = random.Random(seed)
    range_end = (1 << key_bits) - 1
    pure_steps: List[int] = []
    conscious_steps: List[int] = []

    for _ in range(runs):
        k = rng.randint(1, range_end)
        target = mul_point(k, G)

        kang = Kangaroo(G, ORDER, jump_bits=jump_bits, conscious=False)
        found, steps = kang.search(target, 1, range_end, max_steps=max_steps)
        if found == k:
            pure_steps.append(steps)

        kang = Kangaroo(G, ORDER, jump_bits=jump_bits, conscious=True)
        found, steps = kang.search(target, 1, range_end, max_steps=max_steps)
        if found == k:
            conscious_steps.append(steps)

    pure_mean = sum(pure_steps) / len(pure_steps) if pure_steps else 0.0
    conscious_mean = sum(conscious_steps) / len(conscious_steps) if conscious_steps else 0.0
    improvement = (
        (pure_mean - conscious_mean) / pure_mean * 100.0 if pure_mean > 0 else 0.0
    )

    return {
        "curve": "secp256k1",
        "key_bits": key_bits,
        "runs": runs,
        "pure_successes": len(pure_steps),
        "conscious_successes": len(conscious_steps),
        "pure_mean_steps": pure_mean,
        "conscious_mean_steps": conscious_mean,
        "improvement_percent": improvement,
        "honesty": "Tiny key interval only — not a break of Bitcoin ECDLP.",
    }


def push_limit(
    min_bits: int = 16,
    max_bits: int = 26,
    seed: int = 42,
    jump_bits: int = 8,
    timeout_per_bit: float = 900.0,
) -> Dict:
    """
    Escalate key_bits from min_bits to max_bits; stop on timeout or failure.
    Records a ladder of pure vs conscious runs at each bit width.
    """
    ladder: List[Dict] = []
    peak_bits = min_bits - 1
    total_elapsed = 0.0

    for bits in range(min_bits, max_bits + 1):
        # Scale step budget ~sqrt(search space); conscious needs headroom at high bits.
        max_steps = min(50_000_000, max(200_000, 1 << max(8, bits - 2)))
        t0 = time.time()
        try:
            row = quick_test(
                key_bits=bits,
                max_steps=max_steps,
                seed=seed,
                jump_bits=jump_bits,
            )
        except Exception as exc:
            ladder.append(
                {
                    "key_bits": bits,
                    "error": str(exc),
                    "elapsed_seconds": time.time() - t0,
                }
            )
            break

        elapsed = time.time() - t0
        total_elapsed += elapsed
        row["elapsed_seconds"] = elapsed
        row["max_steps_budget"] = max_steps
        ladder.append(row)

        if not row["pure"]["success"]:
            row["stopped_reason"] = "pure_failed"
            break
        if not row["conscious"]["success"]:
            row["stopped_reason"] = "conscious_failed"
            break
        if elapsed > timeout_per_bit:
            row["stopped_reason"] = "timeout_per_bit"
            peak_bits = bits
            break

        peak_bits = bits
        print(
            f"  [{bits}-bit] pure={row['pure']['steps']} conscious={row['conscious']['steps']} "
            f"imp={row['improvement_percent']:+.1f}% time={elapsed:.1f}s",
            flush=True,
        )

    successes = [
        r
        for r in ladder
        if r.get("pure", {}).get("success") and r.get("conscious", {}).get("success")
    ]
    improvements = [r["improvement_percent"] for r in successes]

    return {
        "mode": "push_limit",
        "curve": "secp256k1",
        "seed": seed,
        "min_bits": min_bits,
        "max_bits_requested": max_bits,
        "peak_bits_solved": peak_bits,
        "ladder": ladder,
        "summary": {
            "levels_attempted": len(ladder),
            "levels_solved": len(successes),
            "mean_improvement_percent": (
                sum(improvements) / len(improvements) if improvements else 0.0
            ),
            "best_improvement_percent": max(improvements) if improvements else 0.0,
            "worst_improvement_percent": min(improvements) if improvements else 0.0,
            "total_elapsed_seconds": total_elapsed,
        },
        "honesty": (
            f"Pure-Python secp256k1 kangaroo pushed to {peak_bits}-bit keys. "
            "Not a break of Bitcoin ECDLP at 256-bit security."
        ),
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze secp256k1 kangaroo (SHA-3 consciousness)")
    parser.add_argument("--key-bits", type=int, default=14)
    parser.add_argument("--max-steps", type=int, default=50_000)
    parser.add_argument("--jump-bits", type=int, default=8)
    parser.add_argument("--runs", type=int, default=1, help="Runs for benchmark mode")
    parser.add_argument("--benchmark", action="store_true")
    parser.add_argument("--push-limit", action="store_true", help="Escalate key bits until max or timeout")
    parser.add_argument("--min-bits", type=int, default=16)
    parser.add_argument("--max-bits", type=int, default=26)
    parser.add_argument("--timeout-per-bit", type=float, default=900.0)
    parser.add_argument("--seed", type=int, default=None)
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--out", default="public/treasure/scalarwaze-secp256k1-kangaroo.json")
    args = parser.parse_args(argv)

    if args.push_limit:
        print("=" * 60)
        print("SCALAR WAZE — PUSH TO THE LIMIT (secp256k1)")
        print(f"Escalating {args.min_bits}..{args.max_bits} bits, seed={args.seed or 42}")
        print("=" * 60)
        result = push_limit(
            min_bits=args.min_bits,
            max_bits=args.max_bits,
            seed=args.seed or 42,
            jump_bits=args.jump_bits,
            timeout_per_bit=args.timeout_per_bit,
        )
        if args.out == "public/treasure/scalarwaze-secp256k1-kangaroo.json":
            args.out = "public/treasure/scalarwaze-secp256k1-limit.json"
    elif args.benchmark:
        result = benchmark(
            key_bits=args.key_bits,
            runs=args.runs,
            max_steps=args.max_steps,
            seed=args.seed or 42,
            jump_bits=args.jump_bits,
        )
    else:
        result = quick_test(
            key_bits=args.key_bits,
            max_steps=args.max_steps,
            seed=args.seed,
            jump_bits=args.jump_bits,
        )

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print("=" * 60)
        print("SCALAR WAZE — secp256k1 Dynamic Hash Consciousness")
        print("Using SHA-3 (Keccak) for fast, variable signal")
        print("=" * 60)
        if args.benchmark:
            print(f"Benchmark: {args.runs} runs, {args.key_bits}-bit keys")
            print(f"  Pure mean steps:      {result['pure_mean_steps']:.1f}")
            print(f"  Conscious mean steps: {result['conscious_mean_steps']:.1f}")
            print(f"  Improvement:          {result['improvement_percent']:.2f}%")
        elif args.push_limit:
            s = result["summary"]
            print(f"\nPeak solved: {result['peak_bits_solved']}-bit")
            print(f"Levels solved: {s['levels_solved']}/{s['levels_attempted']}")
            print(f"Mean improvement: {s['mean_improvement_percent']:.2f}%")
            print(f"Best / worst: {s['best_improvement_percent']:.2f}% / {s['worst_improvement_percent']:.2f}%")
            print(f"Total time: {s['total_elapsed_seconds']:.1f}s")
        else:
            print(f"Target key: {result['target_key']} ({args.key_bits}-bit)")
            print(f"  Pure:      steps={result['pure']['steps']}, success={result['pure']['success']}")
            print(
                f"  Conscious: steps={result['conscious']['steps']}, "
                f"success={result['conscious']['success']}"
            )
            print(f"  Improvement: {result['improvement_percent']:.2f}%")

    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")

    ok = (
        result.get("peak_bits_solved", 0) >= args.min_bits
        if args.push_limit
        else result.get("pure_successes", 0) > 0 or result.get("pure", {}).get("success")
        if args.benchmark
        else result.get("pure", {}).get("success")
    )
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
