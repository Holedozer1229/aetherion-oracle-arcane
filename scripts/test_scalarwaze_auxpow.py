#!/usr/bin/env python3
"""Tests for AuxPoW lab header builder."""

import importlib.util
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


hdr = _load("scalarwaze_auxpow_header", "scripts/scalarwaze_auxpow_header.py")


class AuxPowHeaderTests(unittest.TestCase):
    def test_sha256d_length(self) -> None:
        d = hdr.sha256d(b"test")
        self.assertEqual(len(d), 32)

    def test_parent_header_80_bytes(self) -> None:
        p = hdr.build_parent_header("0" * 64, "f" * 64, 1700000000, 0x1d00ffff, 0)
        self.assertEqual(len(p.raw), 80)

    def test_aux_header_80_bytes(self) -> None:
        a = hdr.build_aux_header("0" * 64, "e" * 64, 1700000000, 0x1f00ffff, 0)
        self.assertEqual(len(a.raw), 80)

    def test_lab_block_has_commitment(self) -> None:
        b = hdr.build_auxpow_lab_block("a" * 64, "b" * 64, 0x1f00ffff, 0x1f00ffff, 100)
        self.assertTrue(b.aux_commitment_hex.startswith("617578706f77"))  # "auxpow"
        self.assertEqual(b.chain_name, hdr.AUX_CHAIN_NAME)

    def test_patch_nonce_changes_hash(self) -> None:
        b = hdr.build_auxpow_lab_block("c" * 64, "d" * 64, 0x1f00ffff, 0x1f00ffff, 1)
        b2 = hdr.patch_parent_nonce(b, 999)
        self.assertNotEqual(b.parent.hash_hex, b2.parent.hash_hex)

    def test_namecoin_merged_commitment(self) -> None:
        h = bytes([0xab] * 32)
        c = hdr.build_namecoin_merged_commitment(h)
        self.assertEqual(len(c), 4 + 4 + 32)
        self.assertEqual(c[:4], hdr.MERGED_MINING_MAGIC)


if __name__ == "__main__":
    unittest.main()
