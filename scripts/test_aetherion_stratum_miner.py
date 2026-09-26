"""Unit tests for Aetherion Stratum miner utilities."""
import importlib.util
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location(
    "aetherion_stratum_miner",
    ROOT / "scripts" / "aetherion-stratum-miner.py",
)
mod = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(mod)


class StratumMinerUtilsTest(unittest.TestCase):
    def test_uruu_step_is_six_bit(self):
        out = mod.uruu_step(0b101010, 0b010101)
        self.assertGreaterEqual(out, 0)
        self.assertLessEqual(out, mod.MASK)

    def test_parse_nbits_mainnet_style(self):
        # bits 0x1d00ffff → classic genesis difficulty encoding
        target = mod.parse_nbits(0x1D00FFFF)
        self.assertGreater(target, 0)

    def test_difficulty_to_target_decreases_with_difficulty(self):
        easy = mod.difficulty_to_target(1.0)
        hard = mod.difficulty_to_target(4.0)
        self.assertLess(hard, easy)

    def test_double_sha256_known(self):
        digest = mod.double_sha256(b"test")
        self.assertEqual(len(digest), 32)


if __name__ == "__main__":
    unittest.main()
