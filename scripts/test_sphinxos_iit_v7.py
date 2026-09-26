#!/usr/bin/env python3
"""Tests for SphinxOS IIT v7.0 engine."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import numpy as np

from sphinxos.iit_v7 import (
    ASISphinxOSIITv7,
    IITv7Engine,
    RiemannZeroProbe,
    FANO_LINES,
)


CANONICAL_SEED = bytes.fromhex("94758b37c7910483ac9858d4511251db")


class IITv7Tests(unittest.TestCase):
    def test_fano_lines_count(self) -> None:
        self.assertEqual(len(FANO_LINES), 7)

    def test_compute_phi_structure_v7_shape(self) -> None:
        engine = IITv7Engine()
        dist = np.ones(8) / 8.0
        structure = engine.compute_phi_structure_v7(dist, n_nodes=3)
        self.assertEqual(structure.n_nodes, 3)
        self.assertGreaterEqual(structure.fano_score, 0.0)
        self.assertLessEqual(structure.fano_score, 1.0)
        self.assertGreaterEqual(structure.nonabelian_score, 0.0)
        self.assertLessEqual(structure.nonabelian_score, 1.0)

    def test_consciousness_consensus_threshold(self) -> None:
        engine = IITv7Engine(delta=0.15)
        fano = 0.5
        n = 3
        threshold = np.log2(n) + 0.15 * fano
        self.assertFalse(engine.validate_consciousness_consensus_v7(threshold, fano, n))
        self.assertTrue(
            engine.validate_consciousness_consensus_v7(threshold + 0.01, fano, n)
        )

    def test_calculate_phi_from_bytes(self) -> None:
        engine = ASISphinxOSIITv7(n_nodes=3)
        result = engine.calculate_phi(CANONICAL_SEED)
        self.assertEqual(result["version"], "IIT v7.0")
        self.assertIn("fano_score", result)
        self.assertIn("nonabelian_score", result)
        self.assertIn("phi_total", result)

    def test_calculate_phi_deterministic(self) -> None:
        engine = ASISphinxOSIITv7(n_nodes=3)
        a = engine.calculate_phi(CANONICAL_SEED)
        b = engine.calculate_phi(CANONICAL_SEED)
        self.assertEqual(a["phi_total"], b["phi_total"])
        self.assertEqual(a["fano_score"], b["fano_score"])

    def test_riemann_probe_requires_mpmath(self) -> None:
        probe = RiemannZeroProbe()
        try:
            ev = probe.probe_zero(14.134725141734693)
        except ImportError:
            self.skipTest("mpmath not installed")
        self.assertLess(ev.zeta_abs, 1.0)
        self.assertIsNotNone(ev.refined_t)


if __name__ == "__main__":
    unittest.main()
