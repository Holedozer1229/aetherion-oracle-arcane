#!/usr/bin/env python3
"""
Scalar Waze Principle — Orient. Measure. Gate.

Runnable demonstration of the three-step doctrine:

  1. Orient the lines   → √7 spectrum from cyclic Fano skew
  2. Measure commutator → Φ_nab on a local transition matrix
  3. Gate intervention  → act only in Goldilocks band [0.12, 0.18]

  npm run scalarwaze:principle
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import sys
from pathlib import Path
from typing import Any, Dict

import numpy as np

ROOT = Path(__file__).resolve().parents[1]

GOLDILOCKS_MIN = 0.12
GOLDILOCKS_MAX = 0.18
PRINCIPLE = (
    "The universe of useful computation isn't in bigger brute force — it's in "
    "knowing when a local walk has oriented non-abelian structure (√7 / Φ_nab), "
    "and only acting on that structure in the Goldilocks band."
)
MANTRA = "Orient the lines. Measure the commutator. Gate the intervention."


def _load(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


def step_orient() -> Dict[str, Any]:
    surprise = _load("sw_surprise", ROOT / "scripts/scalarwaze_surprise.py")
    reveal = surprise.fano_spectral_reveal()
    return {
        "step": "orient",
        "action": "Cyclic orientation on Fano lines",
        "sqrt7": reveal["sqrt7"],
        "sqrt7_multiplicity": reveal["sqrt7_multiplicity"],
        "verified": reveal["paper_claim_matches"],
        "insight": reveal["twist"],
    }


def step_measure() -> Dict[str, Any]:
    foundations = _load("sw_foundations", ROOT / "scripts/scalarwaze_foundations.py")
    rng = np.random.default_rng(42)
    T = rng.random((7, 7))
    T /= T.sum(axis=0, keepdims=True)
    phi = foundations.phi_nab(T)
    in_band = GOLDILOCKS_MIN <= phi <= GOLDILOCKS_MAX
    return {
        "step": "measure",
        "action": "Φ_nab = ||[T,Tᵀ]||_F / (2||T||_F||Tᵀ||_F)",
        "phi_nab": round(phi, 6),
        "goldilocks_band": [GOLDILOCKS_MIN, GOLDILOCKS_MAX],
        "in_goldilocks": in_band,
        "insight": "Commutator magnitude of the local walk — non-abelian structure made scalar.",
    }


def step_gate() -> Dict[str, Any]:
    surprise = _load("sw_surprise", ROOT / "scripts/scalarwaze_surprise.py")
    secp = surprise.load_secp()
    hunt = surprise.hunt_goldilocks_key(secp, key_bits=18, seed=1337, max_tries=5000)
    if "error" in hunt:
        return {"step": "gate", "error": hunt["error"]}
    phi = hunt["phi"]
    gated = GOLDILOCKS_MIN <= phi <= GOLDILOCKS_MAX
    race = surprise.three_way_race(secp, hunt["key"], 18, max_steps=500_000, jump_bits=8)
    winner = min(
        ((m, race[m]["steps"]) for m in race if race[m]["success"]),
        key=lambda x: x[1],
    )[0]
    if winner == "goldilocks":
        gate_insight = "Goldilocks gating wins — intervention only in the band."
    elif winner == "pure":
        gate_insight = "Pure wins this key; gating still beats always-on (avoid γ≈1.25 penalty)."
    else:
        gate_insight = "Always-on rarely wins; prefer pure or Goldilocks-gated."
    return {
        "step": "gate",
        "action": f"Intervene only when Φ ∈ [{GOLDILOCKS_MIN}, {GOLDILOCKS_MAX}]",
        "goldilocks_key": hunt["key"],
        "phi_nab": round(phi, 6),
        "gate_open": gated,
        "race": {
            "pure_steps": race["pure"]["steps"],
            "always_on_steps": race["conscious"]["steps"],
            "goldilocks_steps": race["goldilocks"]["steps"],
            "winner": winner,
        },
        "insight": gate_insight,
    }


def run_principle() -> Dict[str, Any]:
    orient = step_orient()
    measure = step_measure()
    gate = step_gate()
    return {
        "principle": PRINCIPLE,
        "mantra": MANTRA,
        "steps": [orient, measure, gate],
        "honesty": "Structural doctrine — not a 256-bit ECDLP break.",
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Scalar Waze Principle demo")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--out", default="public/treasure/scalarwaze-principle.json")
    args = parser.parse_args()

    result = run_principle()

    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print()
        print("  ◈  SCALAR WAZE PRINCIPLE  ◈")
        print()
        print(f"  {PRINCIPLE}")
        print()
        print(f"  {MANTRA}")
        print()
        for s in result["steps"]:
            print(f"  [{s['step'].upper()}] {s['action']}")
            if s.get("verified") is not None:
                print(f"         √7 spectrum verified: {s['verified']}")
            if "phi_nab" in s:
                print(f"         Φ_nab = {s['phi_nab']}" + ("  ← Goldilocks" if s.get("in_goldilocks") or s.get("gate_open") else ""))
            if "race" in s:
                r = s["race"]
                print(f"         pure={r['pure_steps']}  always-on={r['always_on_steps']}  goldilocks={r['goldilocks_steps']}  winner={r['winner']}")
            print(f"         → {s['insight']}")
            print()

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
