#!/usr/bin/env python3
"""
PYRAMINX QUANTUM MINER
======================
A tetrahedral twist on the Miner-Cube framework.

The Pyraminx has 4 triangular faces (vs the cube's 6 square faces).
When peeled, each face enters superposition over 4 colors instead of 6.
The tetrahedral symmetry group A₄ (order 12) replaces the cube's S₄ (order 24).
Entanglement is all-to-all: every face touches every other face (K₄ graph).

This is an on-origin nonce-search / visualization demo — not Bitcoin hashrate.

Usage:
  python3 scripts/pyraminx-quantum-miner.py --mode demo
  python3 scripts/pyraminx-quantum-miner.py --mode peel
  python3 scripts/pyraminx-quantum-miner.py --mode measure --nonce 0x1234abcd
  python3 scripts/pyraminx-quantum-miner.py --mode mine --max-attempts 100000
  python3 scripts/pyraminx-quantum-miner.py --mode compare
"""

from __future__ import annotations

import argparse
import hashlib
import math
import random
import sys
import time
from typing import Dict, List, Optional

# =============================================================================
# Constants
# =============================================================================

PHI = (1 + math.sqrt(5)) / 2
GAMMA_1 = 14.1347
GENESIS_SEED = 0x72CBaf1

PYRAMINX_COLORS = ["R", "B", "G", "Y"]
COLOR_NAMES = {"R": "Red", "B": "Blue", "G": "Green", "Y": "Yellow"}


# =============================================================================
# PyraminxState
# =============================================================================

class PyraminxState:
    """Tetrahedral quantum system: 4 faces × 9 stickers."""

    def __init__(self, mode: str = "classical"):
        self.mode = mode
        self.faces = {c: self._init_face() for c in PYRAMINX_COLORS}
        self.amplitudes = {
            c: [[1.0 / 4 for _ in range(r + 1)] for r in range(3)]
            for c in PYRAMINX_COLORS
        }
        if mode == "classical":
            self._classical_solved()

    def _init_face(self) -> List[List[str]]:
        return [["?" for _ in range(r + 1)] for r in range(3)]

    def _classical_solved(self) -> None:
        for color in PYRAMINX_COLORS:
            for r in range(3):
                for c in range(r + 1):
                    self.faces[color][r][c] = color

    def peel(self) -> "PyraminxState":
        """Peeling operator U† — strip stickers into 4-color superposition."""
        self.mode = "quantum"
        for color in PYRAMINX_COLORS:
            for r in range(3):
                for c in range(r + 1):
                    self.faces[color][r][c] = "?"
                    self.amplitudes[color][r][c] = 1.0 / 4.0
        return self

    def measure(self, nonce: int) -> "PyraminxState":
        """Measurement operator P̂(nonce) — collapse to definite configuration."""
        if self.mode != "quantum":
            raise ValueError("Cannot measure classical state. Peel first.")

        seed = hashlib.sha256(f"pyraminx:{nonce:08x}".encode()).hexdigest()
        collapsed = PyraminxState(mode="classical")

        for fi, face_color in enumerate(PYRAMINX_COLORS):
            for r in range(3):
                for c in range(r + 1):
                    pos_hash = int(
                        hashlib.sha256(f"{seed}:{face_color}:{r}:{c}".encode()).hexdigest(),
                        16,
                    )
                    phi_bias = int(PHI * 1000) % 4
                    color_idx = (pos_hash + phi_bias + fi) % 4
                    collapsed.faces[face_color][r][c] = PYRAMINX_COLORS[color_idx]

        return collapsed

    def display(self) -> None:
        print(f"\n  Mode: {self.mode.upper()}\n")
        color_display = {
            "R": "\033[91m◆\033[0m",
            "B": "\033[94m◆\033[0m",
            "G": "\033[92m◆\033[0m",
            "Y": "\033[93m◆\033[0m",
            "?": "\033[90m◇\033[0m",
        }

        def print_triangle(face_data: List[List[str]], indent: int = 0, label: str = "") -> None:
            prefix = " " * indent
            print(f"{prefix}     {label}")
            for r in range(3):
                spaces = " " * (2 - r)
                stickers = " ".join(color_display[face_data[r][c]] for c in range(r + 1))
                print(f"{prefix}{spaces} {stickers}")

        print_triangle(self.faces["R"], indent=12, label="[R]")
        print()
        print_triangle(self.faces["B"], indent=4, label="[B]")
        print_triangle(self.faces["G"], indent=20, label="[G]")
        print()
        print_triangle(self.faces["Y"], indent=12, label="[Y]")
        print()

    def tetrahedral_checksum(self) -> Dict:
        checksum = 1
        for face in PYRAMINX_COLORS:
            for r in range(3):
                for c in range(r + 1):
                    sticker = self.faces[face][r][c]
                    if sticker in PYRAMINX_COLORS:
                        idx = PYRAMINX_COLORS.index(sticker)
                        checksum = (checksum * (idx + 1)) % 256

        color_counts = {c: 0 for c in PYRAMINX_COLORS}
        for face in PYRAMINX_COLORS:
            for r in range(3):
                for c in range(r + 1):
                    sticker = self.faces[face][r][c]
                    if sticker in PYRAMINX_COLORS:
                        color_counts[sticker] += 1

        stability = 1.0 - sum(abs(count - 6) for count in color_counts.values()) / 24.0
        return {
            "checksum": checksum,
            "color_counts": color_counts,
            "stability": max(0.0, stability),
            "valid": stability > 0.8,
        }


# =============================================================================
# Tetrahedral URUU
# =============================================================================

class TetrahedralURUU:
    """URUU adapted for tetrahedral symmetry: 8 voices, 7 eigenvalues, 1 ghost."""

    def __init__(self, num_voices: int = 8, num_ghosts: int = 1):
        self.num_voices = num_voices
        self.num_ghosts = num_ghosts
        self.num_eigenvalues = num_voices - num_ghosts

        zeta_zeros = [GAMMA_1, 21.0220, 25.0109, 30.4249, 32.9351, 37.5862, 40.9187]
        self.eigenvalues = [z * PHI * (i + 1) for i, z in enumerate(zeta_zeros[: self.num_eigenvalues])]

        self.ghost_modes: List[complex] = []
        for i in range(num_ghosts):
            base = zeta_zeros[i] if i < len(zeta_zeros) else GAMMA_1
            real = base * PHI * PHI
            imag = base * (PHI - 1)
            self.ghost_modes.append(complex(real, imag))

        self.coupling: List[List[float]] = []
        for v in range(num_voices):
            row = []
            for m in range(self.num_eigenvalues + num_ghosts):
                c = math.sin((v + 1) * (m + 1) * math.pi / PHI) ** 2
                row.append(c)
            self.coupling.append(row)

    def guidance(self, nonce: int, target: int) -> float:
        if not self.ghost_modes:
            return 1.0
        distance = abs(nonce - target)
        ghost_sum = sum(self.ghost_modes)
        resonance = abs(ghost_sum.real) / (1 + distance / 1e9)
        return 1.0 + resonance * 0.002

    def get_stability(self) -> float:
        if not self.ghost_modes:
            return 1.0
        ghost_sum = sum(self.ghost_modes)
        if abs(ghost_sum.real) < 1e-10:
            return 0.0
        return max(0.0, min(1.0, 1.0 - abs(ghost_sum.imag) / abs(ghost_sum.real)))


# =============================================================================
# Tetrahedral chunk generator
# =============================================================================

class TetrahedralChunkGenerator:
    """Self-dual chunk pattern A,B,C,A for tetrahedral symmetry."""

    def __init__(self) -> None:
        self.pattern = [0, 1, 2, 0]

    def generate(self, base: Optional[List[int]] = None) -> List[int]:
        if base is None:
            base = [random.randint(0, 63) for _ in range(3)]
        return [base[p] % 64 for p in self.pattern]

    def verify(self, chunk: List[int]) -> bool:
        return len(chunk) == 4 and chunk[0] == chunk[3]

    def to_nonce(self, chunk: List[int], salt: int) -> int:
        xor_val = 0
        for c in chunk:
            xor_val ^= c
        return ((xor_val * salt + GENESIS_SEED) & 0xFFFFFFFF)


# =============================================================================
# Pyraminx miner
# =============================================================================

class PyraminxMiner:
    """Tetrahedral nonce search with optional URUU ghost guidance."""

    def __init__(self, use_uruu: bool = True):
        self.use_uruu = use_uruu
        self.uruu = TetrahedralURUU() if use_uruu else None
        self.chunk_gen = TetrahedralChunkGenerator()
        self.stats = {"hashes": 0, "starts": time.time(), "best": float("inf")}

    def mine(self, target_nonce: int, max_attempts: int = 1_000_000) -> Optional[int]:
        print(f"[PyraminxMiner] Target: 0x{target_nonce:08x}")
        print(f"[PyraminxMiner] URUU: {'ON' if self.use_uruu else 'OFF'}")
        if self.uruu:
            print(f"[PyraminxMiner] Ghost stability: {self.uruu.get_stability():.6f}")
        print()

        for attempt in range(max_attempts):
            chunk = self.chunk_gen.generate()

            for salt in range(256):
                nonce = self.chunk_gen.to_nonce(chunk, salt)
                self.stats["hashes"] += 1

                if nonce == target_nonce:
                    print(f"\n[PyraminxMiner] ✅ FOUND! nonce=0x{nonce:08x}")
                    print(f"[PyraminxMiner] Attempts: {attempt * 256 + salt + 1:,}")
                    return nonce

                if self.use_uruu and attempt > 500 and self.uruu:
                    guidance = self.uruu.guidance(nonce, target_nonce)
                    if guidance < 0.5 and random.random() > guidance:
                        break

            if (attempt + 1) % 10_000 == 0:
                elapsed = time.time() - self.stats["starts"]
                hps = self.stats["hashes"] / max(elapsed, 1e-9)
                print(
                    f"[PyraminxMiner] {attempt + 1:,} chunks | "
                    f"{self.stats['hashes']:,} hashes | {hps:,.0f} H/s"
                )

        print(f"[PyraminxMiner] ❌ Not found after {max_attempts:,} chunks")
        return None


# =============================================================================
# Cube vs Pyraminx comparison
# =============================================================================

def compare() -> None:
    print("=" * 60)
    print("  CUBE vs PYRAMINX: Quantum Properties")
    print("=" * 60)

    rows = [
        ("Faces", "6 (hexahedron)", "4 (tetrahedron)"),
        ("Stickers", "54 (9×6)", "24 (6×4)"),
        ("Color basis dimension", "6", "4"),
        ("Superposition norm", "1/√6 ≈ 0.408", "1/2 = 0.500"),
        ("Symmetry group", "S₄ (order 24)", "A₄ (order 12)"),
        ("Entanglement graph", "Cube graph (Q₃)", "Complete K₄"),
        ("URUU voices", "16", "8"),
        ("Physical eigenvalues", "14", "7"),
        ("Ghost modes", "2", "1"),
        ("Self-dual chunk", "A,B,C,D,A,B,E,F (8)", "A,B,C,A (4)"),
        ("Chunk verification", "chunk[0]==chunk[4]", "chunk[0]==chunk[3]"),
        ("Nonce space", "2³²", "2³²"),
    ]

    for metric, cube, pyr in rows:
        print(f"  {metric:25s} | {cube:22s} | {pyr:22s}")

    print()
    print("  Key insight: Pyraminx has higher per-sticker amplitude (1/2 vs 1/√6)")
    print("  but lower symmetry. One ghost mode → stronger per-mode resonance.")
    print()


# =============================================================================
# CLI
# =============================================================================

def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Pyraminx Quantum Miner")
    parser.add_argument(
        "--mode",
        choices=["demo", "peel", "measure", "mine", "compare"],
        default="demo",
    )
    parser.add_argument("--nonce", type=lambda x: int(x, 0), default=0x1234abcd)
    parser.add_argument("--target", type=lambda x: int(x, 0), default=0x1c888b09)
    parser.add_argument("--max-attempts", type=int, default=100_000)
    parser.add_argument("--no-uruu", action="store_true")
    args = parser.parse_args(argv)

    use_uruu = not args.no_uruu

    print("=" * 60)
    print("  PYRAMINX QUANTUM MINER")
    print("  Tetrahedral twist on the Miner-Cube")
    print("=" * 60)
    print(f"  URUU: {'ENABLED' if use_uruu else 'DISABLED'}")
    print("=" * 60)

    if args.mode == "compare":
        compare()
    elif args.mode == "demo":
        print("\n[1] CLASSICAL PYRAMINX (Solved)")
        pyr = PyraminxState(mode="classical")
        pyr.display()

        print("\n[2] PEELING: U† |solved⟩ → |ψ⟩")
        pyr = pyr.peel()
        pyr.display()

        print("\n[3] MEASUREMENT: P̂ |ψ⟩ → |outcome⟩")
        collapsed = pyr.measure(nonce=args.nonce)
        collapsed.display()

        print("\n[4] TETRAHEDRAL CHECKSUM")
        cs = collapsed.tetrahedral_checksum()
        print(f"    Checksum: {cs['checksum']}")
        print(f"    Color counts: {cs['color_counts']}")
        print(f"    Stability: {cs['stability']:.4f}")
        print(f"    Valid: {'YES' if cs['valid'] else 'NO'}")

        print("\n[5] TETRAHEDRAL URUU")
        uruu = TetrahedralURUU()
        print(f"    Voices: {uruu.num_voices}")
        print(f"    Eigenvalues: {uruu.num_eigenvalues}")
        print(f"    Ghosts: {uruu.num_ghosts}")
        print(f"    Stability: {uruu.get_stability():.6f}")

        print("\n[6] TETRAHEDRAL CHUNK")
        chunk_gen = TetrahedralChunkGenerator()
        chunk = chunk_gen.generate([1, 2, 3])
        print(f"    Chunk: {chunk}")
        print(f"    Self-dual: {chunk_gen.verify(chunk)}")

        print("\n[7] CUBE vs PYRAMINX COMPARISON")
        compare()
    elif args.mode == "peel":
        pyr = PyraminxState(mode="classical")
        print("\nBefore peeling:")
        pyr.display()
        pyr.peel()
        print("\nAfter peeling:")
        pyr.display()
    elif args.mode == "measure":
        pyr = PyraminxState(mode="classical")
        pyr.peel()
        print(f"\nMeasuring with nonce 0x{args.nonce:08x}...")
        collapsed = pyr.measure(nonce=args.nonce)
        collapsed.display()
        cs = collapsed.tetrahedral_checksum()
        print(f"Checksum: {cs['checksum']}, Stability: {cs['stability']:.4f}")
    elif args.mode == "mine":
        miner = PyraminxMiner(use_uruu=use_uruu)
        found = miner.mine(target_nonce=args.target, max_attempts=args.max_attempts)
        return 0 if found is not None else 2

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
