#!/usr/bin/env python3
"""
UNFAMILIAR QUATERNION-OCTONIONIC DUST COLLECTION

Explores non-associative octonion mixing as a symbolic dust metric.
Method 1 applies random unit perturbations; dust is the commutator residue norm.
Method 2 crosses three quaternion Fano triples via seed-sliced associators.

This does NOT create spendable BTC — dust here is a deterministic score in
satoshis derived from algebra residue norms, not on-chain balance.

Usage:
  python3 scripts/octonionic-dust-collect.py
  python3 scripts/octonionic-dust-collect.py --seed 94758b37c7910483ac9858d4511251db
  python3 scripts/octonionic-dust-collect.py --particles 15 --json
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import random
import sys
from typing import Dict, List, Sequence, Tuple

Octonion = List[float]

FANO_LINES: Tuple[Tuple[int, int, int], ...] = (
    (0, 1, 3),
    (1, 2, 4),
    (2, 3, 5),
    (3, 4, 6),
    (4, 5, 0),
    (5, 6, 1),
    (6, 0, 2),
)

# Basis indices 1..7 (e1..e7) — Fano triples for Method 2
TRIPLES: Tuple[Tuple[int, int, int], ...] = (
    (1, 2, 3),
    (1, 4, 5),
    (1, 6, 7),
    (2, 4, 6),
    (2, 5, 7),
    (3, 4, 7),
    (3, 6, 5),
)

DUST_SCALE = 100_000_000  # residue norm → symbolic sats


def build_octonion_tables() -> Tuple[List[List[int]], List[List[int]]]:
    mul = [[0] * 8 for _ in range(8)]
    sign = [[0] * 8 for _ in range(8)]
    for i in range(8):
        mul[0][i] = i
        sign[0][i] = 1
        mul[i][0] = i
        sign[i][0] = 1
    for i in range(1, 8):
        mul[i][i] = 0
        sign[i][i] = -1

    def set_ij(i: int, j: int, k: int, s: int) -> None:
        mul[i][j] = k
        sign[i][j] = s

    for a, b, c in FANO_LINES:
        ea, eb, ec = a + 1, b + 1, c + 1
        set_ij(ea, eb, ec, 1)
        set_ij(eb, ec, ea, 1)
        set_ij(ec, ea, eb, 1)
        set_ij(eb, ea, ec, -1)
        set_ij(ec, eb, ea, -1)
        set_ij(ea, ec, eb, -1)
    return mul, sign


MUL, SIGN = build_octonion_tables()


def octonion_mul(a: Octonion, b: Octonion) -> Octonion:
    out = [0.0] * 8
    for i in range(8):
        for j in range(8):
            k = MUL[i][j]
            s = SIGN[i][j]
            out[k] += s * a[i] * b[j]
    return out


def octonion_norm(a: Sequence[float]) -> float:
    return math.sqrt(sum(x * x for x in a))


def octonion_normalize(a: Octonion) -> Octonion:
    n = octonion_norm(a) or 1.0
    return [x / n for x in a]


def octonion_sub(a: Octonion, b: Octonion) -> Octonion:
    return [a[i] - b[i] for i in range(8)]


def basis(i: int) -> Octonion:
    o = [0.0] * 8
    o[i] = 1.0
    return o


def fano_third(a: int, b: int) -> int:
    """Complete two 1-indexed imaginary labels to the third on their Fano line."""
    p1, p2 = a - 1, b - 1
    for line in FANO_LINES:
        if p1 in line and p2 in line:
            return [x for x in line if x not in (p1, p2)][0] + 1
    raise ValueError(f"No Fano line for basis pair ({a}, {b})")


def fano_complete(triple: Tuple[int, int, int]) -> Tuple[int, int, int]:
    """Close a labeled triple to an associative quaternion subalgebra."""
    a, b, _ = triple
    return (a, b, fano_third(a, b))


def seed_to_octonion(seed: bytes) -> Octonion:
    digest = hashlib.sha256(seed).digest()
    o = [((digest[i] / 255.0) * 2.0 - 1.0) for i in range(8)]
    return octonion_normalize(o)


def state_hash(o: Octonion) -> str:
    packed = ",".join(f"{x:.12f}" for x in o)
    return hashlib.sha256(packed.encode()).hexdigest()[:16]


def associator_norm(a: Octonion, b: Octonion, c: Octonion) -> float:
    ab_c = octonion_mul(octonion_mul(a, b), c)
    a_bc = octonion_mul(a, octonion_mul(b, c))
    return octonion_norm(octonion_sub(ab_c, a_bc))


def commutator_norm(a: Octonion, b: Octonion) -> float:
    ab = octonion_mul(a, b)
    ba = octonion_mul(b, a)
    return octonion_norm(octonion_sub(ab, ba))


def triple_slice(state: Octonion, triple: Tuple[int, int, int]) -> Octonion:
    """Project seed state onto a triple's imaginary indices and renormalize."""
    v = [0.0] * 8
    for i in triple:
        v[i - 1] = state[i - 1]
    return octonion_normalize(v)


def triple_product_unit(triple: Tuple[int, int, int], complete: bool = True) -> Octonion:
    t = fano_complete(triple) if complete else triple
    a, b, c = basis(t[0]), basis(t[1]), basis(t[2])
    return octonion_normalize(octonion_mul(octonion_mul(a, b), c))


def random_unit_octonion(rng: random.Random) -> Octonion:
    o = [rng.uniform(-1, 1) for _ in range(8)]
    return octonion_normalize(o)


def dust_from_norm(norm: float) -> int:
    return int(norm * DUST_SCALE)


def method1_random_mixing(seed: bytes, particles: int) -> Dict:
    rng = random.Random(int.from_bytes(hashlib.sha256(seed + b":m1").digest()[:8], "big"))
    state = seed_to_octonion(seed)
    rows: List[Dict] = []
    assoc_norms: List[float] = []

    for i in range(particles):
        perturb = random_unit_octonion(rng)
        probe_b = random_unit_octonion(rng)
        probe_c = random_unit_octonion(rng)
        residue_norm = commutator_norm(state, perturb)
        mixed = octonion_mul(state, perturb)
        assoc_norms.append(associator_norm(perturb, probe_b, probe_c))
        new_state = octonion_normalize(mixed)
        rows.append({
            "particle": i,
            "dust_sats": dust_from_norm(residue_norm),
            "residue_norm": residue_norm,
            "state_hash": state_hash(new_state),
        })
        state = new_state

    total = sum(r["dust_sats"] for r in rows)
    return {
        "method": "random_octonion_mixing",
        "particles": rows,
        "total_dust_sats": total,
        "associator": {
            "max": max(assoc_norms) if assoc_norms else 0.0,
            "min": min(assoc_norms) if assoc_norms else 0.0,
            "mean": sum(assoc_norms) / len(assoc_norms) if assoc_norms else 0.0,
        },
        "final_state_norm": octonion_norm(state),
    }


def triple_crossing_norm(state: Octonion, t1: Tuple[int, int, int], t2: Tuple[int, int, int], t3: Tuple[int, int, int]) -> float:
    """Associator across three seed-sliced quaternion triple projections."""
    o1 = triple_slice(state, t1)
    o2 = triple_slice(state, t2)
    o3 = triple_slice(state, t3)
    return associator_norm(o1, o2, o3)


def method2_triple_crossing(seed: bytes, particles: int) -> Dict:
    seed_state = seed_to_octonion(seed)
    state = seed_state
    rows: List[Dict] = []
    assoc_norms: List[float] = []

    for i in range(particles):
        t1 = TRIPLES[i % len(TRIPLES)]
        t2 = TRIPLES[(i + 1) % len(TRIPLES)]
        t3 = TRIPLES[(i + 2) % len(TRIPLES)]
        assoc = triple_crossing_norm(seed_state, t1, t2, t3)
        assoc_norms.append(assoc)
        dust = dust_from_norm(assoc)
        state = octonion_normalize(octonion_mul(state, triple_slice(state, t3)))
        rows.append({
            "particle": i,
            "triples": f"{t1}-{t2}-{t3}",
            "dust_sats": dust,
            "associator_norm": assoc,
            "state_hash": state_hash(state),
        })

    total = sum(r["dust_sats"] for r in rows)
    return {
        "method": "mixed_quaternion_triple_crossing",
        "particles": rows,
        "total_dust_sats": total,
        "associator": {
            "max": max(assoc_norms) if assoc_norms else 0.0,
            "min": min(assoc_norms) if assoc_norms else 0.0,
            "mean": sum(assoc_norms) / len(assoc_norms) if assoc_norms else 0.0,
        },
    }


def verify_associativity(seed: bytes) -> Dict:
    state = seed_to_octonion(seed)
    t123 = (1, 2, 3)
    t145 = (1, 4, 5)
    t267 = (2, 6, 7)
    c123 = fano_complete(t123)
    a, b, c = basis(c123[0]), basis(c123[1]), basis(c123[2])
    p123 = triple_product_unit(t123)
    p145 = triple_product_unit(t145)
    return {
        "within_triple_123": associator_norm(a, b, c),
        "across_123_x_145": associator_norm(p123, p145, basis(1)),
        "three_way_123_x_145_x_267": triple_crossing_norm(state, t123, t145, t267),
    }


def print_report(seed: bytes, particles: int, m1: Dict, m2: Dict, verify: Dict) -> None:
    init = seed_to_octonion(seed)
    print("=" * 70)
    print("UNFAMILIAR QUATERNION-OCTONIONIC DUST COLLECTION")
    print("=" * 70)
    print(f"\nSeed: {seed.hex()[:32]}...")
    print(f"Initial state norm: {octonion_norm(init):.10f}")

    print("\n" + "=" * 70)
    print("METHOD 1: RANDOM OCTONION MIXING")
    print("=" * 70)
    print(f"\n{'Particle':>8} | {'Dust (sats)':>12} | {'Residue Norm':>14} | {'State Hash':>18}")
    print("-" * 60)
    for r in m1["particles"]:
        print(
            f"{r['particle']:>8} | {r['dust_sats']:>12} | {r['residue_norm']:>14.8f} | "
            f"{r['state_hash']:>18}"
        )
    a1 = m1["associator"]
    print(f"\nTotal dust: {m1['total_dust_sats']} sats")
    print(f"Max associator: {a1['max']:.8f}")
    print(f"Min associator: {a1['min']:.8f}")
    print(f"Mean associator: {a1['mean']:.8f}")

    print("\n" + "=" * 70)
    print("METHOD 2: MIXED QUATERNION TRIPLE CROSSING")
    print("=" * 70)
    print(f"\n{'Particle':>8} | {'Triples':>28} | {'Dust (sats)':>12} | {'Assoc. Norm':>12}")
    print("-" * 70)
    for r in m2["particles"]:
        print(
            f"{r['particle']:>8} | {r['triples']:>28} | {r['dust_sats']:>12} | "
            f"{r['associator_norm']:>12.8f}"
        )
    a2 = m2["associator"]
    print(f"\nTotal dust: {m2['total_dust_sats']} sats")
    print(f"Max associator: {a2['max']:.8f}")
    print(f"Min associator: {a2['min']:.8f}")
    print(f"Mean associator: {a2['mean']:.8f}")

    print("\n" + "=" * 70)
    print("VERIFICATION: ASSOCIATIVITY WITHIN vs ACROSS TRIPLES")
    print("=" * 70)
    print(f"Within triple (1,2,3): associator norm = {verify['within_triple_123']:.2e}")
    print(f"Across (1,2,3)x(1,4,5): associator norm = {verify['across_123_x_145']:.6f}")
    print(f"Three-way (1,2,3)x(1,4,5)x(2,6,7): associator norm = {verify['three_way_123_x_145_x_267']:.6f}")
    print()


def run_collection(seed: bytes, particles: int = 15) -> Dict:
    return {
        "kind": "octonionic-dust-collection",
        "version": "1.0.0",
        "seed_hex": seed.hex(),
        "particles": particles,
        "honesty": "Symbolic dust scores only — not spendable on-chain BTC.",
        "method1": method1_random_mixing(seed, particles),
        "method2": method2_triple_crossing(seed, particles),
        "verification": verify_associativity(seed),
    }


def main(argv: List[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Octonionic dust collection")
    parser.add_argument("--seed", default="94758b37c7910483ac9858d4511251db")
    parser.add_argument("--particles", type=int, default=15)
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--out", default="public/treasure/octonionic-dust-collection.json")
    args = parser.parse_args(argv)

    seed = bytes.fromhex(args.seed.replace("0x", ""))
    report = run_collection(seed, args.particles)

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print_report(seed, args.particles, report["method1"], report["method2"], report["verification"])

    if args.out:
        from pathlib import Path
        p = Path(args.out)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
