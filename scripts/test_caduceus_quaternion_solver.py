"""Tests for Caduceus Quaternion solver."""
import importlib.util
import json
import math
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location(
    "caduceus_quaternion_solver",
    ROOT / "scripts" / "caduceus-quaternion-solver.py",
)
mod = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(mod)


class QuaternionSolverTest(unittest.TestCase):
    def test_quaternion_hamilton_identity(self):
        i = mod.Quaternion(0, 1, 0, 0)
        one = mod.Quaternion(1, 0, 0, 0)
        prod = i * i
        self.assertAlmostEqual(prod.w, -1.0, places=6)
        self.assertAlmostEqual(prod.x, 0.0, places=6)

    def test_speak_both_deterministic_for_seed(self):
        a = mod.CaduceusStaff(42, 137, "A")
        b = mod.CaduceusStaff(42, 137, "B")
        ra = a.speak_both("caduceus")
        rb = b.speak_both("caduceus")
        self.assertEqual(ra["aetherion"]["state"], rb["aetherion"]["state"])
        self.assertEqual(ra["combined_quaternion"], rb["combined_quaternion"])

    def test_tri_binary_states(self):
        tb = mod.TriBinaryModulus()
        self.assertIn(tb.compute_state(0.5, 7), (-1, 0, 1, 3))

    def test_target_address_encoding_roundtrip_shape(self):
        point = mod.Secp256k1.pubkey_from_hex(mod.TARGET_PUBKEY_HEX)
        pub = mod.Secp256k1.point_to_compressed(point)
        addr = mod.pubkey_to_address(pub)
        self.assertEqual(addr, mod.TARGET_ADDRESS)

    def test_solve_returns_honest_not_found_small_budget(self):
        solver = mod.QuaternionCaduceusSolver()
        result = solver.solve(base_phrases=["test"], mutations_per_phrase=2, max_checks=4)
        self.assertFalse(result["found"])
        self.assertEqual(result["checked"], 2)
        self.assertIn("honesty", result)


if __name__ == "__main__":
    unittest.main()
