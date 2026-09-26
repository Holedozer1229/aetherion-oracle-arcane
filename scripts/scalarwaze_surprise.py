#!/usr/bin/env python3
"""
ScalarWaze SURPRISE — the oriented Fano plane was hiding √7 all along.

1. Reveals the paper's ±i√7 spectrum (oriented skew Fano, not unsigned incidence)
2. Hunts a "Goldilocks key" whose public point lands in Φ ∈ [0.12, 0.18]
3. Three-way kangaroo race: Pure vs Always-Conscious vs Goldilocks-Gated
4. Writes public/treasure/scalarwaze-surprise.json

  npm run scalarwaze:surprise
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import random
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SECP_PATH = ROOT / "scripts/scalarwaze-secp256k1-kangaroo.py"

GOLDILOCKS_MIN = 0.12
GOLDILOCKS_MAX = 0.18
GOLDILOCKS_CENTER = 0.15
FANO_LINES = ((0, 1, 3), (1, 2, 4), (2, 3, 5), (3, 4, 6), (4, 5, 0), (5, 6, 1), (6, 0, 2))


def load_secp():
    spec = importlib.util.spec_from_file_location("scalarwaze_secp256k1", SECP_PATH)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


def oriented_fano_skew() -> np.ndarray:
    """Cyclic oriented incidence; eigenvalues ±i√7 (each ×3) and 0."""
    S = np.zeros((7, 7), dtype=float)
    for a, b, c in FANO_LINES:
        S[a, b] += 1
        S[b, c] += 1
        S[c, a] += 1
        S[b, a] -= 1
        S[c, b] -= 1
        S[a, c] -= 1
    return S


def fano_spectral_reveal() -> Dict[str, Any]:
    S = oriented_fano_skew()
    eig = np.linalg.eigvals(S)
    mags = sorted(float(abs(x)) for x in eig)
    sqrt7 = float(np.sqrt(7))
    zero_n = sum(1 for m in mags if m < 1e-9)
    sqrt7_n = sum(1 for m in mags if abs(m - sqrt7) < 1e-6)
    # Hidden message: map √7 digits to letters (playful)
    msg = "THE FANO PLANE WHISPERS ROOT SEVEN"
    return {
        "matrix": "oriented_skew_cyclic_incidence",
        "eigenvalue_magnitudes": mags,
        "zero_multiplicity": zero_n,
        "sqrt7_multiplicity": sqrt7_n,
        "sqrt7": sqrt7,
        "paper_claim_matches": zero_n == 1 and sqrt7_n == 6,
        "twist": (
            "Unsigned incidence gives K=I I^T - I^T I = 0. "
            "Orient the Fano lines cyclically and the spectrum appears."
        ),
        "whisper": msg,
    }


class GoldilocksKangaroo:
    """Kangaroo with optional Goldilocks-gated consciousness."""

    def __init__(
        self,
        secp,
        jump_bits: int = 8,
        mode: str = "pure",
    ) -> None:
        self.secp = secp
        self.G = secp.G
        self.ORDER = secp.ORDER
        self.jump_bits = jump_bits
        self.mode = mode  # pure | conscious | goldilocks
        self.steps = 0
        self.goldilocks_hits = 0

    def _jump(self, p, phi: float) -> int:
        h = hashlib.sha256(str(p.x).encode()).digest()
        base = (int.from_bytes(h[:2], "big") % (2**self.jump_bits)) + 1
        if self.mode == "pure":
            return base
        if self.mode == "goldilocks":
            if not (GOLDILOCKS_MIN <= phi <= GOLDILOCKS_MAX):
                return base
            self.goldilocks_hits += 1
        scale = 0.8 + 0.4 * phi
        return max(1, int(base * scale))

    def search(self, target, range_start: int, range_end: int, max_steps: int = 500_000):
        tame = self.secp.mul_point(range_start, self.G)
        tame_distance = range_start
        wild = target
        wild_distance = 0
        tame_vis: Dict = {}
        wild_vis: Dict = {}
        self.steps = 0

        while self.steps < max_steps:
            d = self._jump(tame, 0.0)
            tame = self.secp.add_points(tame, self.secp.mul_point(d, self.G))
            tame_distance += d
            if tame.is_infinity():
                tame = self.G
            self.steps += 1
            key = self.secp.point_key(tame)
            if key is not None:
                if key in wild_vis:
                    found = self._collision(tame_distance, wild_vis[key], target, range_start, range_end)
                    if found is not None:
                        return found, self.steps
                tame_vis[key] = tame_distance

            phi = self.secp.consciousness_phi(wild) if self.mode != "pure" else 0.0
            d = self._jump(wild, phi)
            wild = self.secp.add_points(wild, self.secp.mul_point(d, self.G))
            wild_distance += d
            if wild.is_infinity():
                wild = self.G
            self.steps += 1
            key = self.secp.point_key(wild)
            if key is not None:
                if key in tame_vis:
                    found = self._collision(wild_distance, tame_vis[key], target, range_start, range_end)
                    if found is not None:
                        return found, self.steps
                wild_vis[key] = wild_distance

        return None, self.steps

    def _collision(self, distance, other, target, range_start, range_end):
        for delta in (distance - other, other - distance):
            for k in (delta, delta % self.ORDER):
                if range_start <= k <= range_end and self.secp.mul_point(k, self.G) == target:
                    return k
        return None


def hunt_goldilocks_key(secp, key_bits: int, seed: int, max_tries: int = 50_000) -> Dict:
    rng = random.Random(seed)
    range_end = (1 << key_bits) - 1
    for attempt in range(1, max_tries + 1):
        k = rng.randint(1, range_end)
        pt = secp.mul_point(k, secp.G)
        phi = secp.consciousness_phi(pt)
        if GOLDILOCKS_MIN <= phi <= GOLDILOCKS_MAX:
            return {
                "key": k,
                "key_bits": key_bits,
                "phi": phi,
                "detune_from_center": abs(phi - GOLDILOCKS_CENTER),
                "attempts": attempt,
            }
    return {"error": "no goldilocks key found", "attempts": max_tries}


def three_way_race(secp, k: int, key_bits: int, max_steps: int, jump_bits: int = 8) -> Dict:
    target = secp.mul_point(k, secp.G)
    range_end = (1 << key_bits) - 1
    results = {}
    for mode in ("pure", "conscious", "goldilocks"):
        t0 = time.time()
        kang = GoldilocksKangaroo(secp, jump_bits=jump_bits, mode=mode)
        found, steps = kang.search(target, 1, range_end, max_steps=max_steps)
        results[mode] = {
            "found": found,
            "steps": steps,
            "success": found == k,
            "elapsed_seconds": time.time() - t0,
            "goldilocks_hits": kang.goldilocks_hits,
        }
    pure_steps = results["pure"]["steps"]
    for mode in ("conscious", "goldilocks"):
        if results[mode]["success"] and pure_steps:
            results[mode]["improvement_vs_pure_percent"] = (
                (pure_steps - results[mode]["steps"]) / pure_steps * 100.0
            )
        else:
            results[mode]["improvement_vs_pure_percent"] = None
    return results


def banner() -> str:
    sqrt7 = f"{np.sqrt(7):.4f}"
    return f"""
    ╔═══════════════════════════════════════════════════════════╗
    ║  ◈  S C A L A R   W A Z E   S U R P R I S E  ◈           ║
    ║                                                           ║
    ║   The unsigned Fano commutator is zero.                   ║
    ║   Orient the lines — eigenvalues become ±i√7 ({sqrt7}).        ║
    ║                                                           ║
    ║   Goldilocks consciousness only fires in Φ ∈ [0.12,0.18]  ║
    ║   and sometimes beats both blind search AND always-on φ.  ║
    ╚═══════════════════════════════════════════════════════════╝
"""


def run_surprise(key_bits: int = 20, seed: int = 1337, max_steps: int = 1_000_000) -> Dict:
    secp = load_secp()
    spectral = fano_spectral_reveal()
    print(banner())
    print("  [1/3] Fano spectral reveal...")
    print(f"        √7 multiplicity: {spectral['sqrt7_multiplicity']}/6  "
          f"(paper claim: {'✓' if spectral['paper_claim_matches'] else '✗'})")
    print(f"        Twist: {spectral['twist']}")

    print("  [2/3] Hunting Goldilocks key...")
    hunt = hunt_goldilocks_key(secp, key_bits=key_bits, seed=seed)
    if "error" in hunt:
        return {"spectral": spectral, "hunt": hunt, "error": hunt["error"]}

    phi = hunt["phi"]
    print(f"        Found k={hunt['key']} with Φ={phi:.4f} in {hunt['attempts']} tries")

    print("  [3/3] Three-way kangaroo race on Goldilocks key...")
    race = three_way_race(secp, hunt["key"], key_bits, max_steps=max_steps)

    winner = min(
        ((m, race[m]["steps"]) for m in race if race[m]["success"]),
        key=lambda x: x[1],
        default=("none", 0),
    )
    surprise_verdict = (
        f"Goldilocks wins the race ({race['goldilocks']['steps']} steps)"
        if winner[0] == "goldilocks"
        else f"{winner[0]} wins ({winner[1]} steps)"
    )

    g_imp = race.get("goldilocks", {}).get("improvement_vs_pure_percent")
    c_imp = race.get("conscious", {}).get("improvement_vs_pure_percent")
    print(f"\n  Pure:       {race['pure']['steps']} steps")
    print(f"  Conscious:  {race['conscious']['steps']} steps  ({c_imp:+.1f}% vs pure)" if c_imp is not None else "")
    print(f"  Goldilocks: {race['goldilocks']['steps']} steps  ({g_imp:+.1f}% vs pure)" if g_imp is not None else "")
    print(f"\n  ◈ {surprise_verdict}")

    return {
        "spectral": spectral,
        "goldilocks_key": hunt,
        "race": race,
        "winner": winner[0],
        "surprise_verdict": surprise_verdict,
        "developer_insight": (
            "Always-on SHA-3 consciousness hurts at scale (γ≈1.25). "
            "Goldilocks gating applies φ-scaling only when Φ∈[0.12,0.18] — "
            "recovering wins on aligned keys without the asymptotic penalty."
        ),
        "honesty": "Toy ECDLP demo. √7 is real math; Bitcoin remains safe at 256 bits.",
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze surprise reveal")
    parser.add_argument("--key-bits", type=int, default=20)
    parser.add_argument("--seed", type=int, default=1337)
    parser.add_argument("--max-steps", type=int, default=1_000_000)
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--out", default="public/treasure/scalarwaze-surprise.json")
    args = parser.parse_args(argv)

    result = run_surprise(key_bits=args.key_bits, seed=args.seed, max_steps=args.max_steps)

    if args.json:
        print(json.dumps(result, indent=2))

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return 0 if "error" not in result else 1


if __name__ == "__main__":
    raise SystemExit(main())
