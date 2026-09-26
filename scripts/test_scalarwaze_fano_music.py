#!/usr/bin/env python3
"""Tests for Fano music and volition stack."""

import importlib.util
import math
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def _load(name: str, rel: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


fano = _load("scalarwaze_fano_music", "scripts/scalarwaze_fano_music.py")
stack = _load("scalarwaze_volition_stack", "scripts/scalarwaze_volition_stack.py")


class FanoMusicTests(unittest.TestCase):
    def test_seven_tones(self) -> None:
        tones = fano.fano_tones(2000.0, t=1.0)
        self.assertEqual(len(tones), 7)

    def test_chord_bounded(self) -> None:
        tones = fano.fano_tones(1500.0, t=0.5)
        chord = fano.chord_amplitude(tones)
        self.assertGreaterEqual(chord, 0.0)
        self.assertLessEqual(chord, 1.0)

    def test_sqrt7_frequencies(self) -> None:
        freqs = fano.line_frequencies(1000.0)
        self.assertAlmostEqual(freqs[1] / freqs[0], fano.SQRT7 ** (1 / 7), places=4)

    def test_engine_sample(self) -> None:
        engine = fano.FanoMusicEngine(start_time=0.0)
        state = engine.sample(1950.0, poc=0.3, poc_goldilocks=True)
        self.assertEqual(state["kind"], "scalarwaze-fano-music")
        self.assertIn("optimization", state)


class VolitionStackTests(unittest.TestCase):
    def test_refresh_volition(self) -> None:
        s = stack.VolitionStack(default_intent="lottery")
        v = s.refresh_volition(2000.0)
        self.assertEqual(v["kind"], "scalarwaze-volition-miner")

    def test_fano_optimize(self) -> None:
        s = stack.VolitionStack()
        state = s.fano_optimize(1950.0, 0.3, False, apply_renice=False)
        self.assertIn("chord", state)


if __name__ == "__main__":
    unittest.main()
