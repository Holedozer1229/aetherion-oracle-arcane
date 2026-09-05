#!/usr/bin/env python3
"""
I Ching hexagram orchestra — 8-hex vortex for merge-miner orchestration.

Vortex cycle (octonion-closed):
  1 Creative → 2 Receptive → 17 Following → 35 Progress → 46 Pushing Upward
  → 53 Development → 62 Preponderance of the Small → 63 After Completion → …

Spine: original merge-mining arc (17·35·46·53·62).
Closure: 1·2 (乾坤 parent/aux poles) + 63 (既济 cycle seal before 64).

Hash unchanged — nonce search order only.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, Iterator, List, Tuple

# 8-hex vortex — ordered spiral (not sorted by number)
VORTEX_HEXAGRAM_NUMBERS: Tuple[int, ...] = (1, 2, 17, 35, 46, 53, 62, 63)
VORTEX_SIZE = 8

# Backward-compat alias
MERGE_HEXAGRAM_NUMBERS = VORTEX_HEXAGRAM_NUMBERS

VORTEX_DESIGN = (
    "8-hex orchestral vortex: 乾坤 open the cycle (parent/aux), "
    "17→62 carry merge-mining ascent, 63 After Completion seals before hex 64. "
    "Aligns with octonion-lane (8D) and 8-fold CPU parallelism."
)


@dataclass(frozen=True)
class HexagramSpec:
    number: int
    name: str
    chinese: str
    symbol: str
    meaning: str
    lines_bottom_up: Tuple[int, ...]
    vortex_role: str = ""

    @property
    def line_pattern_int(self) -> int:
        return sum(b << i for i, b in enumerate(self.lines_bottom_up))

    @property
    def gradual_step(self) -> int:
        return self.number * (1 + self.line_pattern_int % 7)

    @property
    def poc_weight(self) -> float:
        return self.number / 100.0

    def seed_offset(self, seed: int = 0) -> int:
        return (self.number * (seed + 1) + self.line_pattern_int) % (2**32)

    def gradual_nonce_step(self, index: int, base: int = 0) -> int:
        return (base + index * self.gradual_step) % (2**32)

    def to_dict(self) -> Dict:
        return {
            "number": self.number,
            "name": self.name,
            "chinese": self.chinese,
            "symbol": self.symbol,
            "meaning": self.meaning,
            "vortexRole": self.vortex_role,
            "linePatternBottomUp": list(self.lines_bottom_up),
            "linePatternInt": self.line_pattern_int,
            "gradualStep": self.gradual_step,
            "pocWeight": self.poc_weight,
        }


HEXAGRAM_1 = HexagramSpec(
    number=1,
    name="The Creative",
    chinese="乾",
    symbol="䷀",
    meaning="Heaven over Heaven — parent chain origin",
    lines_bottom_up=(1, 1, 1, 1, 1, 1),
    vortex_role="vortex-origin",
)

HEXAGRAM_2 = HexagramSpec(
    number=2,
    name="The Receptive",
    chinese="坤",
    symbol="䷁",
    meaning="Earth over Earth — aux chain ground",
    lines_bottom_up=(0, 0, 0, 0, 0, 0),
    vortex_role="vortex-ground",
)

HEXAGRAM_17 = HexagramSpec(
    number=17,
    name="Following",
    chinese="随",
    symbol="䷐",
    meaning="Lake over Thunder — adaptive follow",
    lines_bottom_up=(0, 1, 1, 0, 0, 1),
    vortex_role="merge-follow",
)

HEXAGRAM_35 = HexagramSpec(
    number=35,
    name="Progress",
    chinese="晉",
    symbol="䷢",
    meaning="Fire over Earth — radiant advance",
    lines_bottom_up=(1, 0, 1, 0, 0, 0),
    vortex_role="merge-progress",
)

HEXAGRAM_46 = HexagramSpec(
    number=46,
    name="Pushing Upward",
    chinese="升",
    symbol="䷭",
    meaning="Earth over Wind — steady ascent",
    lines_bottom_up=(0, 0, 0, 1, 1, 0),
    vortex_role="merge-ascent",
)

HEXAGRAM_53 = HexagramSpec(
    number=53,
    name="Development",
    chinese="漸",
    symbol="䷴",
    meaning="Wind over Mountain — gradual progress",
    lines_bottom_up=(1, 1, 0, 1, 0, 1),
    vortex_role="merge-develop",
)

HEXAGRAM_62 = HexagramSpec(
    number=62,
    name="Preponderance of the Small",
    chinese="小过",
    symbol="䷽",
    meaning="Thunder over Mountain — careful small steps",
    lines_bottom_up=(0, 0, 1, 1, 0, 0),
    vortex_role="merge-refine",
)

HEXAGRAM_63 = HexagramSpec(
    number=63,
    name="After Completion",
    chinese="既济",
    symbol="䷾",
    meaning="Water over Fire — cycle seal before 64",
    lines_bottom_up=(1, 0, 1, 0, 1, 0),
    vortex_role="vortex-seal",
)

MERGE_HEXAGRAMS: Tuple[HexagramSpec, ...] = (
    HEXAGRAM_1,
    HEXAGRAM_2,
    HEXAGRAM_17,
    HEXAGRAM_35,
    HEXAGRAM_46,
    HEXAGRAM_53,
    HEXAGRAM_62,
    HEXAGRAM_63,
)

HEXAGRAM_BY_NUMBER: Dict[int, HexagramSpec] = {h.number: h for h in MERGE_HEXAGRAMS}

# Compact worker tag for SoloPool username length
WORKER_SUFFIX = "hex8vortex"
COINBASE_TAG = "|".join(f"{h.chinese}{h.number}" for h in MERGE_HEXAGRAMS)


def active_hexagram(index: int) -> HexagramSpec:
    """Rotate through the 8-hex vortex."""
    return MERGE_HEXAGRAMS[index % VORTEX_SIZE]


def vortex_angle_deg(index: int) -> float:
    """8-fold vortex position in degrees (0–315)."""
    return (index % VORTEX_SIZE) * (360.0 / VORTEX_SIZE)


def orchestra_poc(index: int, base_poc: float = 0.53) -> float:
    """POC blend from active hexagram weight."""
    h = active_hexagram(index)
    return min(0.99, max(0.1, (base_poc + h.poc_weight) / 2.0))


def blend_chipset_nonce(chipset_nonce: int, index: int, tick: int = 0) -> Tuple[int, HexagramSpec]:
    """Blend chipset nonce with active hexagram gradual orbit."""
    h = active_hexagram(index)
    base = h.seed_offset(index + tick)
    gradual = h.gradual_nonce_step(index, base)
    return (chipset_nonce + gradual) % (2**32), h


def iter_hexagram_orchestra_sequence(
    count: int,
    seed_blob: str = "merge-hex-vortex",
    base_poc: float = 0.53,
) -> Iterator[int]:
    """Stream nonces rotating all 8 vortex hexagrams + chipset advanced search."""
    from scripts.scalarwaze_chipset_advanced import ChipsetAdvancedSearcher

    idx = 0
    yielded = 0
    tick = 0
    while yielded < count:
        h = active_hexagram(idx)
        searcher = ChipsetAdvancedSearcher(seed=h.number)
        pair = searcher.nonces_to_try(
            f"{seed_blob}|{h.number}|{idx}",
            height=h.number,
            poc=orchestra_poc(idx, base_poc),
        )
        for j, n in enumerate(pair):
            blended, _ = blend_chipset_nonce(n, idx + j, tick)
            yield blended
            yielded += 1
            if yielded >= count:
                return
        idx += 1
        if idx % VORTEX_SIZE == 0:
            tick += 1


def hexagram_orchestra_sequence(count: int, seed_blob: str = "merge-hex-vortex") -> List[int]:
    return list(iter_hexagram_orchestra_sequence(count, seed_blob))


def hexagram_orchestra_metadata() -> Dict:
    return {
        "kind": "hexagram-vortex-8",
        "vortexSize": VORTEX_SIZE,
        "numbers": list(VORTEX_HEXAGRAM_NUMBERS),
        "design": VORTEX_DESIGN,
        "workerSuffix": WORKER_SUFFIX,
        "coinbaseTag": COINBASE_TAG,
        "hexagrams": [h.to_dict() for h in MERGE_HEXAGRAMS],
    }


# ── Backward compatibility with hexagram-53-only API ────────────────────────

HEXAGRAM_NUMBER = HEXAGRAM_53.number
HEXAGRAM_NAME = HEXAGRAM_53.name
HEXAGRAM_CHINESE = HEXAGRAM_53.chinese
HEXAGRAM_SYMBOL = HEXAGRAM_53.symbol
HEXAGRAM_MEANING = HEXAGRAM_53.meaning
LINE_PATTERN_BOTTOM_UP = HEXAGRAM_53.lines_bottom_up
LINE_PATTERN_INT = HEXAGRAM_53.line_pattern_int
GRADUAL_STEP = HEXAGRAM_53.gradual_step


def hexagram53_seed_offset(seed: int = 0) -> int:
    return HEXAGRAM_53.seed_offset(seed)


def gradual_nonce_step(index: int, base: int = 0) -> int:
    return HEXAGRAM_53.gradual_nonce_step(index, base)


def gradual_nonce_sequence(count: int, base: int = 0) -> List[int]:
    return [gradual_nonce_step(i, base) for i in range(count)]


def iter_hexagram53_chipset_sequence(count: int, seed_blob: str = "auxpow-hex53") -> Iterator[int]:
    return iter_hexagram_orchestra_sequence(count, seed_blob)


def hexagram53_chipset_sequence(count: int, seed_blob: str = "auxpow-hex53") -> List[int]:
    return list(iter_hexagram53_chipset_sequence(count, seed_blob))


def hexagram53_metadata() -> dict:
    meta = hexagram_orchestra_metadata()
    meta["primaryHexagram"] = HEXAGRAM_53.to_dict()
    return meta


def iter_gradual_nonces(max_count: int, base: int = 0) -> Iterator[int]:
    for i in range(max_count):
        yield gradual_nonce_step(i, base)
