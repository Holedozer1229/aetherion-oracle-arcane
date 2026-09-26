#!/usr/bin/env python3
"""
ScalarWaze Fano Music — √7 spectrum tones for mining optimization.

The oriented Fano skew has eigenvalues ±i√7 (×6) and 0 (×1). Each of the seven
Fano lines vibrates at a frequency ratio derived from that spectrum:

    f_k = f₀ · (√7)^(k/7)     where f₀ = hashrate_H/s / 1000

When the seven line phases constructively interfere (chord amplitude high),
the Goldilocks gate opens: renice boost, tighter telemetry sampling, and
affinity pulse align with the music of the commutator.

Honesty: Fano music modulates OS scheduling and sample timing only — RandomX
hashrate is unchanged; constructive interference is a scheduling metaphor.

Usage:
  from scripts.scalarwaze_fano_music import FanoMusicEngine
  engine = FanoMusicEngine()
  state = engine.sample(hashrate_hps=1950.0)
"""

from __future__ import annotations

import json
import math
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
ARTIFACT = ROOT / "public/treasure/scalarwaze-fano-music.json"

FANO_LINES = (
    (0, 1, 3),
    (1, 2, 4),
    (2, 3, 5),
    (3, 4, 6),
    (4, 5, 0),
    (5, 6, 1),
    (6, 0, 2),
)
LINE_LABELS = ("alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta")
SQRT7 = math.sqrt(7)
CHORD_GATE = 0.72
CHORD_BOOST = 0.55

FANO_MUSIC_HONESTY = (
    "Fano music maps the oriented √7 spectrum to seven line-tone frequencies. "
    "Constructive chord interference gates renice and sample-interval optimization — "
    "scheduling only, not a PoW break."
)


def line_frequencies(hashrate_hps: float) -> List[float]:
    """Seven tone frequencies from hashrate-scaled fundamental."""
    f0 = max(0.5, hashrate_hps / 1000.0)
    return [f0 * (SQRT7 ** (k / 7.0)) for k in range(7)]


def fano_tones(hashrate_hps: float, t: Optional[float] = None) -> List[Dict[str, Any]]:
    """Current phase and amplitude for each Fano line tone."""
    if t is None:
        t = time.time()
    freqs = line_frequencies(hashrate_hps)
    tones: List[Dict[str, Any]] = []
    for k, ((a, b, c), label, freq) in enumerate(zip(FANO_LINES, LINE_LABELS, freqs)):
        phase = (2.0 * math.pi * freq * t) % (2.0 * math.pi)
        amp = abs(math.sin(phase))
        tones.append(
            {
                "line": k,
                "label": label,
                "vertices": [a, b, c],
                "freqHz": round(freq, 4),
                "phaseRad": round(phase, 4),
                "amplitude": round(amp, 4),
            }
        )
    return tones


def chord_amplitude(tones: List[Dict[str, Any]]) -> float:
    """Normalized constructive interference of line amplitudes."""
    if not tones:
        return 0.0
    return sum(float(t["amplitude"]) for t in tones) / len(tones)


def music_gate_open(chord: float, poc_goldilocks: bool = False) -> bool:
    """Gate opens on strong chord or POC Goldilocks alignment."""
    if poc_goldilocks:
        return True
    return chord >= CHORD_GATE


def optimization_knobs(
    chord: float,
    poc: float,
    poc_goldilocks: bool,
    hashrate_hps: float,
) -> Dict[str, Any]:
    """Map Fano music state to mining optimization parameters."""
    gate = music_gate_open(chord, poc_goldilocks)
    if gate:
        renice = -20
        status_interval = max(5, int(8 - chord * 4))
        affinity_pulse = True
        yield_enabled = False
    elif chord >= CHORD_BOOST:
        renice = -12
        status_interval = 10
        affinity_pulse = False
        yield_enabled = False
    else:
        renice = -5
        status_interval = 15
        affinity_pulse = False
        yield_enabled = True

    return {
        "chordAmplitude": round(chord, 4),
        "musicGateOpen": gate,
        "renice": renice,
        "statusIntervalSec": status_interval,
        "affinityPulse": affinity_pulse,
        "yieldEnabled": yield_enabled,
        "poc": round(poc, 6),
        "pocGoldilocks": poc_goldilocks,
        "hashrateHps": round(hashrate_hps, 1),
    }


class FanoMusicEngine:
    """Sample Fano music and emit optimization knobs for the mining stack."""

    def __init__(self, start_time: Optional[float] = None) -> None:
        self._t0 = start_time if start_time is not None else time.time()

    def sample(
        self,
        hashrate_hps: float,
        poc: float = 0.0,
        poc_goldilocks: bool = False,
    ) -> Dict[str, Any]:
        t = time.time() - self._t0
        tones = fano_tones(hashrate_hps, t=t)
        chord = chord_amplitude(tones)
        knobs = optimization_knobs(chord, poc, poc_goldilocks, hashrate_hps)
        return {
            "kind": "scalarwaze-fano-music",
            "version": "1.0.0",
            "updatedAt": datetime.now(timezone.utc).isoformat(),
            "honesty": FANO_MUSIC_HONESTY,
            "sqrt7": SQRT7,
            "whisper": "THE FANO PLANE WHISPERS ROOT SEVEN",
            "fundamentalHz": round(max(0.5, hashrate_hps / 1000.0), 4),
            "tones": tones,
            "chord": round(chord, 4),
            "optimization": knobs,
        }

    def write_artifact(self, state: Dict[str, Any]) -> None:
        ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
        ARTIFACT.write_text(json.dumps(state, indent=2) + "\n", encoding="utf-8")


def apply_renice(renice: int) -> bool:
    """Apply renice to lottery XMRig if running."""
    import subprocess

    try:
        out = subprocess.check_output(["pgrep", "-n", "-f", "lottery"], text=True).strip()
        pid = int(out.split()[0])
        subprocess.run(
            ["sudo", "renice", "-n", str(renice), "-p", str(pid)],
            check=False,
            capture_output=True,
        )
        return True
    except (subprocess.CalledProcessError, ValueError, OSError):
        return False


def main() -> int:
    import argparse
    import sys

    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))

    from scripts.scalarwaze_poc import compute_poc, in_poc_goldilocks

    parser = argparse.ArgumentParser(description="ScalarWaze Fano Music optimizer")
    parser.add_argument("--hashrate", type=float, default=1950.0)
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--apply-renice", action="store_true")
    args = parser.parse_args()

    demo = [{"hashrate": args.hashrate * (0.95 + 0.05 * i)} for i in range(7)]
    poc = compute_poc(demo)
    engine = FanoMusicEngine()
    state = engine.sample(args.hashrate, poc=poc, poc_goldilocks=in_poc_goldilocks(poc))
    engine.write_artifact(state)

    if args.apply_renice:
        apply_renice(state["optimization"]["renice"])

    if args.json:
        print(json.dumps(state, indent=2))
    else:
        opt = state["optimization"]
        print(f"Fano chord: {state['chord']:.3f} gate={opt['musicGateOpen']}")
        print(f"Renice: {opt['renice']} interval={opt['statusIntervalSec']}s")
        print(f"Wrote {ARTIFACT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
