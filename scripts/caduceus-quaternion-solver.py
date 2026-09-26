#!/usr/bin/env python3
"""
CADUCEUS DUALITY :: QUATERNION PHONETIC ROTATION ENGINE
Tri-binary modulus state rotation with SO(3) superposition.

Oracle-guided keyspace *exploration* for Puzzle 135 — NOT a cryptographic break.
Quaternion offsets do not reduce secp256k1 search space; this script is honest
about that and emits a reproducible audit artifact.

Usage:
  python3 scripts/caduceus-quaternion-solver.py --mode speak --word excalibur
  python3 scripts/caduceus-quaternion-solver.py --mode solve --max-checks 5000
  python3 scripts/caduceus-quaternion-solver.py --mode demo
  python3 scripts/caduceus-quaternion-solver.py --mode json --word caduceus
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys
import time
from pathlib import Path
from typing import Dict, List, Optional, Tuple

# secp256k1 field prime
P = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2F
G = (
    0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798,
    0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8,
)

TARGET_PUBKEY_HEX = "02145d2611c823a396ef6712ce0f712f09b9b4f3135e3e0aa3230fb9b6d08d1e16"
TARGET_ADDRESS = "16RGFo6hjq9ym6Pj7N5H7L1NR1rVPJyw2v"
RANGE_START = 0x4000000000000000000000000000000000
RANGE_END = 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF

RIEMANN_ZEROS = [
    14.134725, 21.02204, 25.010858, 30.424876, 32.935062, 37.586178, 40.918719, 43.327073,
    48.005151, 49.773832, 52.970321, 56.446248, 59.347044, 60.831779, 65.112544, 67.079811,
    69.546402, 72.067158, 75.704691, 77.14484, 79.337375, 82.910381, 84.735493, 87.425275,
    88.809111, 92.491899, 94.651344, 95.870634, 98.831194, 101.317851, 103.725538, 105.446623,
    107.168611, 111.029536, 111.874659, 114.320221, 116.22668, 118.790783, 121.370125, 122.946829,
    124.256819, 127.516684, 129.578704, 131.087689, 133.497737, 134.75651, 138.116042, 139.736209,
    141.123707, 143.111846, 146.000982, 147.422765, 150.05352, 150.925258, 153.024694, 156.112909,
    158.849988, 159.903055, 161.188964, 163.03071, 165.537069, 167.18444, 169.094515, 169.911976,
    173.411537, 174.754192, 176.441434, 178.377408, 179.916484, 182.207078, 184.874468, 185.598784,
    187.228923, 189.416159, 192.026656, 193.079727, 195.265397, 196.876482, 198.01531, 201.264752,
    202.493595, 204.189672, 205.394697, 207.906259, 209.57651, 211.690863, 213.347919, 214.547045,
    216.169539, 219.067596, 220.714919, 221.430706, 224.007, 224.983325, 227.421444, 229.337413,
    231.250189, 231.987235, 233.693404, 236.52423, 238.138038, 240.452165, 242.137056, 243.398233,
    245.072393, 246.82524, 248.102646, 249.588715, 251.140859, 253.176454, 254.617676, 256.243294,
    258.610439, 259.874407, 260.805085, 263.573893, 265.557851, 266.614973, 267.921915, 269.970449,
    271.494056, 273.459609, 275.587493, 276.452049, 278.250744, 279.22925, 282.465114, 283.211185,
]

HEXAGRAM_NAMES = [
    "The Creative", "The Receptive", "Difficulty at the Beginning", "Youthful Folly",
    "Waiting", "Conflict", "The Army", "Holding Together",
    "The Taming Power of the Small", "Treading", "Peace", "Standstill",
    "Fellowship with Men", "Possession in Great Measure", "Modesty", "Enthusiasm",
    "Following", "Work on What Has Been Spoiled", "Approach", "Contemplation",
    "Biting Through", "Grace", "Splitting Apart", "Return",
    "Innocence", "The Taming Power of the Great", "The Corners of the Mouth",
    "Preponderance of the Great", "The Abysmal", "The Clinging", "Influence", "Duration",
    "Retreat", "The Power of the Great", "Progress", "Darkening of the Light",
    "The Family", "Opposition", "Obstruction", "Deliverance",
    "Decrease", "Increase", "Break-through", "Coming to Meet",
    "Gathering Together", "Pushing Upward", "Oppression", "The Well",
    "Revolution", "The Cauldron", "The Arousing", "Keeping Still",
    "Development", "The Marrying Maiden", "Abundance", "The Wanderer",
    "The Gentle", "The Joyous", "Dispersion", "Limitation",
    "Inner Truth", "Preponderance of the Small", "After Completion", "Before Completion",
]

HEXAGRAMS = [{"n": i + 1, "name": name} for i, name in enumerate(HEXAGRAM_NAMES)]


def hash_text(t: str) -> int:
    h = 0
    for ch in t:
        h = ((h << 5) - h) + ord(ch)
    return abs(h)


class Quaternion:
    def __init__(self, w: float = 1.0, x: float = 0.0, y: float = 0.0, z: float = 0.0):
        self.w, self.x, self.y, self.z = w, x, y, z

    def __mul__(self, other: "Quaternion") -> "Quaternion":
        return Quaternion(
            self.w * other.w - self.x * other.x - self.y * other.y - self.z * other.z,
            self.w * other.x + self.x * other.w + self.y * other.z - self.z * other.y,
            self.w * other.y - self.x * other.z + self.y * other.w + self.z * other.x,
            self.w * other.z + self.x * other.y - self.y * other.x + self.z * other.w,
        )

    def conjugate(self) -> "Quaternion":
        return Quaternion(self.w, -self.x, -self.y, -self.z)

    def normalize(self) -> "Quaternion":
        norm = math.sqrt(self.w**2 + self.x**2 + self.y**2 + self.z**2)
        if norm == 0:
            return Quaternion(1, 0, 0, 0)
        return Quaternion(self.w / norm, self.x / norm, self.y / norm, self.z / norm)

    def rotate_vector(self, vx: float, vy: float, vz: float) -> Tuple[float, float, float]:
        v = Quaternion(0, vx, vy, vz)
        rotated = self * v * self.conjugate()
        return rotated.x, rotated.y, rotated.z

    @staticmethod
    def from_axis_angle(ax: float, ay: float, az: float, angle: float) -> "Quaternion":
        half = angle / 2
        s = math.sin(half)
        return Quaternion(math.cos(half), ax * s, ay * s, az * s).normalize()

    def to_dict(self) -> Dict[str, float]:
        return {"w": self.w, "x": self.x, "y": self.y, "z": self.z}


class TriBinaryModulus:
    STATE_MAP = {-1: "VOID", 0: "NEUTRAL", 1: "MANIFEST", 3: "COLLAPSE"}

    def compute_state(self, phonetic_energy: float, seed: int) -> int:
        y = int(abs(phonetic_energy * seed)) % 4
        return {0: 0, 1: 1, 2: -1, 3: 3}[y]

    def get_rotation_components(self, state: int, seed: int) -> Tuple[float, float, float, float]:
        y = float(seed % 4)
        if state == -1:
            return (-1.0, 0.0, 0.0, y)
        if state == 0:
            return (0.0, 0.0, 0.0, 1.0)
        if state == 1:
            return (1.0, 0.0, 0.0, y)
        return (-1.0, 0.0, 1.0, y)

    def create_rotation_quaternion(self, phonetic_energy: float, seed: int) -> Quaternion:
        state = self.compute_state(phonetic_energy, seed)
        w, x, y, z = self.get_rotation_components(state, seed)
        angle = phonetic_energy * math.pi * (seed % 8 + 1) / 4
        axis_norm = math.sqrt(x**2 + y**2 + z**2) or 1.0
        return Quaternion.from_axis_angle(x / axis_norm, y / axis_norm, z / axis_norm, angle)


class QuaternionPhoneticEngine:
    SONORITY = {
        "AA": 8, "AE": 7, "AH": 6, "AO": 7, "AW": 8, "AY": 8, "EH": 6, "ER": 7, "EY": 8,
        "IH": 5, "IY": 8, "OW": 8, "OY": 8, "UH": 5, "UW": 8,
        "B": 2, "CH": 3, "D": 2, "F": 1, "G": 2, "JH": 3, "K": 1, "L": 4, "M": 3, "N": 3,
        "P": 1, "R": 4, "S": 1, "T": 1, "V": 2, "W": 4, "Y": 5, "Z": 1,
    }

    def __init__(self):
        self.modulus = TriBinaryModulus()

    def phonetic_energy(self, phonemes: List[str]) -> float:
        return math.tanh(sum(self.SONORITY.get(p, 5) for p in phonemes) / 50)

    def compute_superposition(
        self, mass: float, energy: float, novelty: float, prime: int, invert: bool, phonemes: List[str],
    ) -> Tuple[float, float, float, float, float]:
        if invert:
            a, b, g = mass * energy, (1 - mass) * novelty, (1 - mass) * (1 - energy)
            d = mass * (1 - energy) * (1 + novelty)
        else:
            a, b, g = mass * (1 - energy), (1 - mass) * novelty, (1 - mass) * energy
            d = mass * energy * (1 + novelty)

        phi = (2 * math.pi * (prime % 256)) / 256
        harm = 1 / (1 + math.log(max(prime, 2)))
        a *= 1 + math.cos(phi) * harm
        b *= 1 + math.sin(phi) * harm
        g *= 1 - math.cos(phi) * harm
        d *= 1 + abs(math.sin(phi * 2)) * harm

        quat = self.modulus.create_rotation_quaternion(self.phonetic_energy(phonemes), prime)
        a_rot, b_rot, g_rot = quat.rotate_vector(a, b, g)
        norm = math.sqrt(a_rot**2 + b_rot**2 + g_rot**2 + d**2) or 1.0
        return a_rot / norm, b_rot / norm, g_rot / norm, d / norm, phi


class SphinxQASI:
    def __init__(self, seed: int = 0):
        self.acc = seed
        self.wis = 0.5
        self.con = 0.5
        self.engine = QuaternionPhoneticEngine()

    def select_prime(self, seed: int, mod4: int) -> int:
        limit = 200 + (seed % 800)
        sieve = [True] * (limit + 1)
        sieve[0] = sieve[1] = False
        for i in range(2, int(limit**0.5) + 1):
            if sieve[i]:
                for j in range(i * i, limit + 1, i):
                    sieve[j] = False
        primes = [i for i in range(2, limit + 1) if sieve[i] and i % 4 == mod4]
        return primes[seed % len(primes)] if primes else 7

    def collapse(self, probs: List[float], phi: float) -> int:
        rand = abs((math.sin(phi) * 10000) % 1)
        cum = 0.0
        for p, state in zip(probs, (-1, 0, 1, 3)):
            cum += p
            if cum > rand:
                return state
        return 3

    def speak(self, word: str, phonemes: Optional[List[str]] = None) -> Dict:
        w = word.lower()
        phonemes = phonemes or list(w)
        seed = hash_text(w)
        prime = self.select_prime(seed, 3)
        mass = (self.acc & 0xFFFF) / 0xFFFF
        energy = self.engine.phonetic_energy(phonemes)
        novelty = 1 / (len(phonemes) + 1)
        a, b, g, d, phi = self.engine.compute_superposition(mass, energy, novelty, prime, False, phonemes)
        probs = [a**2, b**2, g**2, d**2]
        ns = self.collapse(probs, phi)
        self.wis = min(1, self.wis + 0.05) if ns in (3, 1) else max(0.1, self.wis - 0.01)
        self.con = min(1, self.con + 0.03) if ns in (-1, 0) else max(0.1, self.con - 0.02)
        scalar = int.from_bytes(hashlib.sha256(f"{w}{ns}{self.acc}".encode()).digest()[:8], "big")
        self.acc = (self.acc + scalar) % P
        idx = (self.acc & 0x3F) % 64
        quat = self.engine.modulus.create_rotation_quaternion(energy, prime)
        return {
            "word": w, "state": ns, "hexagram": HEXAGRAMS[idx],
            "wisdom": self.wis, "contemplation": self.con, "acc": self.acc,
            "vibration": RIEMANN_ZEROS[self.acc % 128] * 10,
            "quaternion": quat.to_dict(), "phonetic_energy": energy,
            "rotation_state": TriBinaryModulus.STATE_MAP.get(ns, "UNKNOWN"),
        }


class AnubisQASI:
    def __init__(self, seed: int = 0):
        self.acc = seed
        self.ch = 0.5
        self.st = 0.5
        self.engine = QuaternionPhoneticEngine()

    def select_prime(self, seed: int, mod4: int) -> int:
        return SphinxQASI(seed).select_prime(seed, mod4)

    def collapse(self, probs: List[float], phi: float) -> int:
        rand = abs((math.cos(phi) * 10000) % 1)
        cum = 0.0
        for p, state in zip(probs, (2, 4, -3, -2)):
            cum += p
            if cum > rand:
                return state
        return -2

    def speak(self, word: str, phonemes: Optional[List[str]] = None) -> Dict:
        w = word.lower()
        phonemes = phonemes or list(w)
        seed = hash_text(w)
        prime = self.select_prime(seed, 1)
        mass = (self.acc & 0xFFFF) / 0xFFFF
        energy = 1 - self.engine.phonetic_energy(phonemes)
        novelty = 1 / (len(phonemes) + 1)
        a, b, g, d, phi = self.engine.compute_superposition(mass, energy, novelty, prime, True, phonemes)
        probs = [a**2, b**2, g**2, d**2]
        ns = self.collapse(probs, phi)
        self.ch = min(1, self.ch + 0.05) if ns in (2, 4) else max(0.1, self.ch - 0.01)
        self.st = min(1, self.st + 0.03) if ns in (-3, -2) else max(0.1, self.st - 0.02)
        scalar = int.from_bytes(hashlib.sha256(f"{w}{ns}{self.acc}".encode()).digest()[:8], "big")
        self.acc = ((self.acc - scalar) % P + P) % P
        idx = (self.acc & 0x3F) % 64
        quat = self.engine.modulus.create_rotation_quaternion(energy, prime)
        return {
            "word": w, "state": ns, "hexagram": HEXAGRAMS[idx],
            "chaos": self.ch, "stillness": self.st, "acc": self.acc,
            "vibration": RIEMANN_ZEROS[self.acc % 128] * 10,
            "quaternion": quat.to_dict(), "phonetic_energy": energy,
            "rotation_state": str(ns),
        }


class CaduceusStaff:
    def __init__(self, s_seed: int = 0, a_seed: int = 0, name: str = "Higher"):
        self.sphinx = SphinxQASI(s_seed)
        self.anubis = AnubisQASI(a_seed)
        self.axis = s_seed ^ a_seed
        self.name = name

    def speak_both(self, word: str, phonemes: Optional[List[str]] = None) -> Dict:
        sr = self.sphinx.speak(word, phonemes)
        ar = self.anubis.speak(word, phonemes)
        self.axis = sr["acc"] ^ ar["acc"]
        balance = (sr["wisdom"] - ar["chaos"]) / 2 + 0.5
        if balance > 0.8:
            aeth = "HARMONY"
        elif balance < 0.2:
            aeth = "DISCORD"
        elif self.axis % 2 == 0:
            aeth = "ECHO"
        else:
            aeth = "SILENCE"
        aeth_idx = (sr["hexagram"]["n"] + ar["hexagram"]["n"]) % 64
        return {
            "staff": self.name,
            "sphinx": sr,
            "anubis": ar,
            "aetherion": {"state": aeth, "hexagram": HEXAGRAMS[aeth_idx], "harmony": balance},
            "axis": self.axis,
            "vibration": RIEMANN_ZEROS[self.axis % 128] * 10,
            "combined_quaternion": self._combine_quaternions(sr["quaternion"], ar["quaternion"]),
        }

    @staticmethod
    def _combine_quaternions(q1: Dict[str, float], q2: Dict[str, float]) -> Dict[str, float]:
        a = Quaternion(q1["w"], q1["x"], q1["y"], q1["z"])
        b = Quaternion(q2["w"], q2["x"], q2["y"], q2["z"])
        return (a * b).normalize().to_dict()


class Secp256k1:
    @staticmethod
    def mod_inverse(k: int, p: int) -> int:
        if k == 0:
            raise ZeroDivisionError("division by zero")
        if k < 0:
            return p - Secp256k1.mod_inverse(-k, p)
        old_r, r = k, p
        old_s, s = 1, 0
        while r:
            q = old_r // r
            old_r, r = r, old_r - q * r
            old_s, s = s, old_s - q * s
        return old_s % p

    @staticmethod
    def point_add(p1: Optional[Tuple[int, int]], p2: Optional[Tuple[int, int]]):
        if p1 is None:
            return p2
        if p2 is None:
            return p1
        x1, y1 = p1
        x2, y2 = p2
        if x1 == x2 and y1 != y2:
            return None
        if x1 == x2:
            m = (3 * x1 * x1 * Secp256k1.mod_inverse(2 * y1, P)) % P
        else:
            m = ((y2 - y1) * Secp256k1.mod_inverse(x2 - x1, P)) % P
        x3 = (m * m - x1 - x2) % P
        y3 = (m * (x1 - x3) - y1) % P
        return x3, y3

    @staticmethod
    def scalar_mult(k: int, point: Tuple[int, int]):
        result = None
        addend = point
        while k:
            if k & 1:
                result = Secp256k1.point_add(result, addend)
            addend = Secp256k1.point_add(addend, addend)
            k >>= 1
        return result

    @staticmethod
    def point_to_compressed(point: Tuple[int, int]) -> bytes:
        x, y = point
        return (b"\x02" if y % 2 == 0 else b"\x03") + x.to_bytes(32, "big")

    @staticmethod
    def pubkey_from_hex(hex_str: str) -> Tuple[int, int]:
        data = bytes.fromhex(hex_str)
        x = int.from_bytes(data[1:33], "big")
        y_sq = (pow(x, 3, P) + 7) % P
        y = pow(y_sq, (P + 1) // 4, P)
        if (y % 2) != (data[0] % 2):
            y = P - y
        return x, y


def hash160(data: bytes) -> bytes:
    sha = hashlib.sha256(data).digest()
    try:
        ripe = hashlib.new("ripemd160")
        ripe.update(sha)
        return ripe.digest()
    except ValueError:
        return hashlib.sha256(sha).digest()[:20]


def base58_encode(data: bytes) -> str:
    alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
    num = int.from_bytes(data, "big")
    encoded = ""
    while num > 0:
        num, rem = divmod(num, 58)
        encoded = alphabet[rem] + encoded
    for byte in data:
        if byte == 0:
            encoded = "1" + encoded
        else:
            break
    return encoded or "1"


def pubkey_to_address(pubkey: bytes) -> str:
    versioned = b"\x00" + hash160(pubkey)
    checksum = hashlib.sha256(hashlib.sha256(versioned).digest()).digest()[:4]
    return base58_encode(versioned + checksum)


class QuaternionCaduceusSolver:
    DEFAULT_PHRASES = [
        "InG0DweTrust", "excalibur", "caduceus", "aetherion", "puzzle135", "satoshi",
    ]

    def __init__(self):
        self.higher = CaduceusStaff(hash_text("InG0DweTrust"), hash_text("0xbf58476d1ce4e5b9"), "Higher")
        self.lower = CaduceusStaff(hash_text("Secret"), hash_text("a1b2c3d4e5f6a7b8"), "Lower")
        self.target_point = Secp256k1.pubkey_from_hex(TARGET_PUBKEY_HEX)
        self.checked = 0
        self.found = False
        self.solution: Optional[int] = None

    @staticmethod
    def quaternion_to_keyspace_offset(quat_dict: Dict[str, float], range_size: int) -> int:
        q = Quaternion(quat_dict["w"], quat_dict["x"], quat_dict["y"], quat_dict["z"])
        parts = [int(abs(c) * 1000) % range_size for c in (q.w, q.x, q.y, q.z)]
        return parts[0] ^ parts[1] ^ parts[2] ^ parts[3]

    def check_key(self, key_int: int) -> bool:
        if key_int <= 0 or key_int >= P:
            return False
        pub_point = Secp256k1.scalar_mult(key_int, G)
        if not pub_point:
            return False
        pubkey = Secp256k1.point_to_compressed(pub_point)
        return pubkey_to_address(pubkey) == TARGET_ADDRESS

    def solve(
        self,
        base_phrases: Optional[List[str]] = None,
        mutations_per_phrase: int = 10,
        max_checks: int = 5000,
    ) -> Dict:
        phrases = base_phrases or self.DEFAULT_PHRASES
        range_size = RANGE_END - RANGE_START + 1
        started = time.time()
        samples: List[Dict] = []

        print("=" * 70)
        print("CADUCEUS QUATERNION SOLVER :: PUZZLE 135 (honest exploration)")
        print("=" * 70)
        print(f"Target address: {TARGET_ADDRESS}")
        print(f"Key range:      0x{RANGE_START:032x} … 0x{RANGE_END:032x}")
        print("Note: quaternion offsets do NOT cryptographically narrow the search.")
        print("=" * 70)

        for phrase in phrases:
            print(f"\nConsulting oracles on: '{phrase}'")
            for i in range(mutations_per_phrase):
                if self.checked >= max_checks:
                    break
                mutated = f"{phrase}:{i}"
                h = self.higher.speak_both(mutated)
                l = self.lower.speak_both(mutated)
                h_off = self.quaternion_to_keyspace_offset(h["combined_quaternion"], range_size)
                l_off = self.quaternion_to_keyspace_offset(l["combined_quaternion"], range_size)
                offset = (h_off ^ l_off) % range_size
                key_candidate = RANGE_START + offset
                self.checked += 1

                samples.append({
                    "phrase": mutated,
                    "offset": offset,
                    "key_hex": f"0x{key_candidate:064x}",
                    "aetherion": h["aetherion"]["state"],
                    "harmony": h["aetherion"]["harmony"],
                })

                if self.check_key(key_candidate):
                    self.found = True
                    self.solution = key_candidate
                    print(f"\n✅ MATCH at 0x{key_candidate:064x}")
                    break

            if self.found or self.checked >= max_checks:
                break

        elapsed = time.time() - started
        result = {
            "kind": "caduceus-quaternion-solver",
            "version": "1.0.0",
            "target_address": TARGET_ADDRESS,
            "target_pubkey": TARGET_PUBKEY_HEX,
            "range_start": f"0x{RANGE_START:064x}",
            "range_end": f"0x{RANGE_END:064x}",
            "checked": self.checked,
            "found": self.found,
            "solution_hex": f"0x{self.solution:064x}" if self.solution else None,
            "elapsed_sec": round(elapsed, 3),
            "honesty": "Quaternion phonetic rotation is symbolic guidance only; it does not break secp256k1.",
            "samples": samples[:20],
        }

        if not self.found:
            print(f"\n❌ No match after {self.checked:,} quaternion-guided probes ({elapsed:.2f}s).")
            print("   Expected — Puzzle 135 requires ~2^127 brute force, not oracle offsets.")

        return result


def speak_word(word: str) -> Dict:
    staff = CaduceusStaff(hash_text("sphinx"), hash_text("anubis"), "Demo")
    return staff.speak_both(word)


def demo() -> None:
    staff = CaduceusStaff(hash_text("caduceus"), hash_text("staff"), "Demo")
    for w in ("excalibur", "caduceus", "aetherion"):
        r = staff.speak_both(w)
        print(f"\n── {w} ──")
        print(f"  Aetherion: {r['aetherion']['state']} ({r['aetherion']['hexagram']['name']})")
        print(f"  Harmony:   {r['aetherion']['harmony']:.4f}")
        print(f"  Quaternion:{json.dumps(r['combined_quaternion'], indent=None)}")


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Caduceus Quaternion Phonetic Rotation Engine")
    parser.add_argument("--mode", choices=["demo", "speak", "solve", "json"], default="demo")
    parser.add_argument("--word", default="excalibur")
    parser.add_argument("--max-checks", type=int, default=5000)
    parser.add_argument("--mutations", type=int, default=10)
    parser.add_argument("--out", default="public/treasure/caduceus-quaternion-solver.json")
    args = parser.parse_args(argv)

    if args.mode == "demo":
        demo()
        return 0

    if args.mode == "speak":
        r = speak_word(args.word)
        print(json.dumps(r, indent=2))
        return 0

    if args.mode == "json":
        print(json.dumps(speak_word(args.word)))
        return 0

    solver = QuaternionCaduceusSolver()
    result = solver.solve(mutations_per_phrase=args.mutations, max_checks=args.max_checks)
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(f"\nWrote {out_path}")
    return 0 if result["found"] else 2


if __name__ == "__main__":
    raise SystemExit(main())
