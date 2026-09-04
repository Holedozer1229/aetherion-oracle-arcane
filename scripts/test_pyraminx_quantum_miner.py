"""Unit tests for Pyraminx Quantum Miner."""
import importlib.util
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location(
    "pyraminx_quantum_miner",
    ROOT / "scripts" / "pyraminx-quantum-miner.py",
)
mod = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(mod)


class PyraminxMinerTest(unittest.TestCase):
    def test_peel_then_measure_is_deterministic(self):
        pyr = mod.PyraminxState(mode="classical")
        pyr.peel()
        a = pyr.measure(0x1234abcd)
        b = pyr.measure(0x1234abcd)
        self.assertEqual(a.faces, b.faces)

    def test_chunk_self_dual(self):
        gen = mod.TetrahedralChunkGenerator()
        chunk = gen.generate([10, 20, 30])
        self.assertTrue(gen.verify(chunk))
        self.assertEqual(chunk[0], chunk[3])

    def test_to_nonce_is_32_bit(self):
        gen = mod.TetrahedralChunkGenerator()
        nonce = gen.to_nonce([1, 2, 3, 1], salt=7)
        self.assertGreaterEqual(nonce, 0)
        self.assertLessEqual(nonce, 0xFFFFFFFF)

    def test_classical_solved_checksum_stable(self):
        pyr = mod.PyraminxState(mode="classical")
        cs = pyr.tetrahedral_checksum()
        self.assertEqual(cs["color_counts"]["R"], 6)
        self.assertEqual(cs["color_counts"]["B"], 6)

    def test_uruu_stability_bounded(self):
        uruu = mod.TetrahedralURUU()
        s = uruu.get_stability()
        self.assertGreaterEqual(s, 0.0)
        self.assertLessEqual(s, 1.0)


if __name__ == "__main__":
    unittest.main()
