#!/usr/bin/env python3
"""
Isomorphic Fano Scaling Law — maps kangaroo step scaling onto PoW hash budgets.

Kangaroo (empirical):  S(b) ≈ 2^(α·b + β)     α≈0.989, β≈−6.37
PoW isomorphism:       H_k(d) = S(d) · (√7)^(k/7) · (1 + chord) / γ

  b — kangaroo key bits  ↔  d — effective PoW difficulty bits
  S — kangaroo steps     ↔  H — SHA256d hash burst per Fano line k

Fano plane distributes the isomorphic budget across seven search lanes.
Honesty: reordering and burst sizing only — PoW odds per hash unchanged.

Usage:
  from scripts.scalarwaze_fano_scaling_law import IsomorphicFanoScaler
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
SCALING_ARTIFACT = ROOT / "public/treasure/scalarwaze-scaling-law.json"
FANO_ARTIFACT = ROOT / "public/treasure/scalarwaze-fano-music.json"

SQRT7 = math.sqrt(7)
DEFAULT_ALPHA = 0.9885924306818475
DEFAULT_BETA = -6.373549393939949
ISO_DIVISOR = 4.0  # maps kangaroo-step magnitude → practical hash bursts

FANO_SCALING_HONESTY = (
    "Isomorphic Fano scaling preserves the exponential structure of the Developer "
    "Advanced Scaling Law (α≈0.99 per bit) while distributing hash budgets across "
    "seven Fano lines via (√7)^(k/7). Chord amplitude modulates burst size — "
    "orchestration only, not a PoW break."
)


@dataclass(frozen=True)
class ScalingFit:
    alpha: float
    beta: float
    gamma: float

    @classmethod
    def from_artifact(cls, path: Path = SCALING_ARTIFACT) -> "ScalingFit":
        if not path.exists():
            return cls(alpha=DEFAULT_ALPHA, beta=DEFAULT_BETA, gamma=1.25)
        data = json.loads(path.read_text(encoding="utf-8"))
        pure = data.get("fits", {}).get("pure_steps", {})
        ratio = data.get("fits", {}).get("conscious_to_pure_ratio_mean", 1.25)
        return cls(
            alpha=float(pure.get("slope", DEFAULT_ALPHA)),
            beta=float(pure.get("intercept", DEFAULT_BETA)),
            gamma=float(ratio),
        )


def effective_difficulty_bits(share_target: int, block_target: int, mode: str = "share") -> float:
    """Map pool/block target to scalar difficulty dimension d."""
    if mode == "block" and block_target > 0:
        # leading zero bits proxy from compact target
        bits = 0
        t = block_target
        while t > 0 and bits < 256:
            if t & (1 << 255):
                break
            bits += 1
            t <<= 1
        return max(32.0, float(bits))
    if share_target > 0:
        return max(1.0, math.log2(float(share_target)))
    return 9.0


def kangaroo_steps(bits: float, fit: ScalingFit) -> float:
    return 2 ** (fit.alpha * bits + fit.beta)


def isomorphic_burst(
    d_bits: float,
    line_k: int,
    chord: float = 0.0,
    fit: Optional[ScalingFit] = None,
    cap: int = 2_000_000,
    floor: int = 25_000,
) -> int:
    """Hash burst for Fano line k under isomorphic scaling."""
    fit = fit or ScalingFit.from_artifact()
    base = kangaroo_steps(d_bits, fit)
    fano_weight = SQRT7 ** (line_k / 7.0)
    chord_amp = 1.0 + max(0.0, min(1.0, chord))
    raw = base * fano_weight * chord_amp / ISO_DIVISOR
    return max(floor, min(int(raw), cap))


def fano_line_budgets(
    d_bits: float,
    chord: float = 0.0,
    fit: Optional[ScalingFit] = None,
    cap: int = 2_000_000,
) -> List[Dict[str, Any]]:
    """Seven Fano line bursts summing to isomorphic search volume."""
    fit = fit or ScalingFit.from_artifact()
    lines = []
    total = 0
    for k in range(7):
        burst = isomorphic_burst(d_bits, k, chord, fit=fit, cap=cap)
        lines.append({
            "line": k,
            "label": ("alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta")[k],
            "burstHashes": burst,
            "fanoWeight": round(SQRT7 ** (k / 7.0), 4),
        })
        total += burst
    return lines


class IsomorphicFanoScaler:
    """Live scaler combining scaling law + Fano music chord."""

    def __init__(self, fit: Optional[ScalingFit] = None) -> None:
        self.fit = fit or ScalingFit.from_artifact()
        self.cycle = 0

    def sample(
        self,
        share_target: int,
        block_target: int,
        hashrate_hps: float = 0.0,
        poc: float = 0.0,
        poc_goldilocks: bool = False,
    ) -> Dict[str, Any]:
        from scripts.scalarwaze_fano_music import FanoMusicEngine

        engine = FanoMusicEngine()
        music = engine.sample(hashrate_hps, poc=poc, poc_goldilocks=poc_goldilocks)
        chord = float(music.get("chord", 0.0))
        gate = bool(music.get("optimization", {}).get("musicGateOpen"))

        d_share = effective_difficulty_bits(share_target, block_target, "share")
        d_block = effective_difficulty_bits(share_target, block_target, "block")

        share_lines = fano_line_budgets(d_share, chord, self.fit)
        block_lines = fano_line_budgets(min(d_block, 48), chord, self.fit, cap=500_000)

        total_share = sum(l["burstHashes"] for l in share_lines)
        total_block = sum(l["burstHashes"] for l in block_lines)

        # Cycle escalation: isomorphic time scaling T(d) ≈ 2^(α·d)
        self.cycle += 1
        cycle_scale = 2 ** (self.fit.alpha * min(self.cycle / 20.0, 2.0) / 10.0)
        primary_burst = int(share_lines[0]["burstHashes"] * cycle_scale)
        primary_burst = min(primary_burst, 2_000_000)

        return {
            "kind": "scalarwaze-fano-scaling-law",
            "version": "1.0.0",
            "honesty": FANO_SCALING_HONESTY,
            "isomorphism": {
                "kangaroo": f"S(b) ≈ 2^({self.fit.alpha:.4f}·b + {self.fit.beta:.4f})",
                "pow": f"H_k(d) = S(d)·(√7)^(k/7)·(1+chord)/{ISO_DIVISOR}",
                "alpha": self.fit.alpha,
                "beta": self.fit.beta,
                "sqrt7": SQRT7,
            },
            "difficultyBits": {"share": round(d_share, 3), "block": round(d_block, 3)},
            "fanoMusic": {"chord": chord, "gateOpen": gate},
            "shareLines": share_lines,
            "blockLines": block_lines,
            "totalShareBurst": total_share,
            "totalBlockBurst": total_block,
            "primaryBurst": primary_burst,
            "cycle": self.cycle,
            "cycleScale": round(cycle_scale, 4),
        }

    def write_artifact(self, state: Dict[str, Any], path: Path | None = None) -> Path:
        out = path or ROOT / "public/treasure/scalarwaze-fano-scaling-law.json"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(state, indent=2) + "\n", encoding="utf-8")
        return out


def main() -> int:
    import argparse
    import sys

    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))

    parser = argparse.ArgumentParser(description="Isomorphic Fano scaling law")
    parser.add_argument("--share-target", type=int, default=512)
    parser.add_argument("--block-target", type=int, default=2**240)
    parser.add_argument("--hashrate", type=float, default=1500.0)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    scaler = IsomorphicFanoScaler()
    state = scaler.sample(args.share_target, args.block_target, hashrate_hps=args.hashrate)
    scaler.write_artifact(state)

    if args.json:
        import json as _json

        print(_json.dumps(state, indent=2))
    else:
        print(f"Share d={state['difficultyBits']['share']:.1f} burst={state['primaryBurst']:,}")
        print(f"Fano chord={state['fanoMusic']['chord']:.3f} gate={state['fanoMusic']['gateOpen']}")
        print(f"7-line total share burst={state['totalShareBurst']:,}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
