#!/usr/bin/env python3
"""
I Ching hexagram orchestra for merge-miner orchestration.

Active set: 17 Following, 35 Progress, 46 Pushing Upward, 53 Development,
             62 Preponderance of the Small.

Each hexagram contributes line-pattern stepping, POC weight, and lane rotation.
Hash unchanged — nonce search order only.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, Iterator, List, Optional, Tuple

# Merge-mining orchestra — King Wen numbers
MERGE_HEXAGRAM_NUMBERS: Tuple[int, ...] = (17, 35, 46, 53, 62)


@dataclass(frozen=True)
class HexagramSpec:
    number: int
    name: str
    chinese: str
    symbol: str
    meaning: str
    lines_bottom_up: Tuple[int, ...]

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
            "linePatternBottomUp": list(self.lines_bottom_up),
            "linePatternInt": self.line_pattern_int,
            "gradualStep": self.gradual_step,
            "pocWeight": self.poc_weight,
        }


HEXAGRAM_17 = HexagramSpec(
    number=17,
    name="Following",
    chinese="随",
    symbol="䷐",
    meaning="Lake over Thunder — adaptive follow",
    lines_bottom_up=(0, 1, 1, 0, 0, 1),
)

HEXAGRAM_35 = HexagramSpec(
    number=35,
    name="Progress",
    chinese="晉",
    symbol="䷢",
    meaning="Fire over Earth — radiant advance",
    lines_bottom_up=(1, 0, 1, 0, 0, 0),
)

HEXAGRAM_46 = HexagramSpec(
    number=46,
    name="Pushing Upward",
    chinese="升",
    symbol="䷭",
    meaning="Earth over Wind — steady ascent",
    lines_bottom_up=(0, 0, 0, 1, 1, 0),
)

HEXAGRAM_53 = HexagramSpec(
    number=53,
    name="Development",
    chinese="漸",
    symbol="䷴",
    meaning="Wind over Mountain — gradual progress",
    lines_bottom_up=(1, 1, 0, 1, 0, 1),
)

HEXAGRAM_62 = HexagramSpec(
    number=62,
    name="Preponderance of the Small",
    chinese="小过",
    symbol="䷽",
    meaning="Thunder over Mountain — careful small steps",
    lines_bottom_up=(0, 0, 1, 1, 0, 0),
)

MERGE_HEXAGRAMS: Tuple[HexagramSpec, ...] = (
    HEXAGRAM_17,
    HEXAGRAM_35,
    HEXAGRAM_46,
    HEXAGRAM_53,
    HEXAGRAM_62,
)

HEXAGRAM_BY_NUMBER: Dict[int, HexagramSpec] = {h.number: h for h in MERGE_HEXAGRAMS}

# Worker / coinbase tags
WORKER_SUFFIX = "hex17-35-46-53-62"
COINBASE_TAG = "|".join(f"{h.chinese}{h.number}" for h in MERGE_HEXAGRAMS)


def active_hexagram(index: int) -> HexagramSpec:
    """Rotate through the five-hexagram merge orchestra."""
    return MERGE_HEXAGRAMS[index % len(MERGE_HEXAGRAMS)]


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
    seed_blob: str = "merge-hex-orchestra",
    base_poc: float = 0.53,
) -> Iterator[int]:
    """Stream nonces rotating all 5 hexagrams + chipset advanced search."""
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
        if idx % len(MERGE_HEXAGRAMS) == 0:
            tick += 1


def hexagram_orchestra_sequence(count: int, seed_blob: str = "merge-hex-orchestra") -> List[int]:
    return list(iter_hexagram_orchestra_sequence(count, seed_blob))


def hexagram_orchestra_metadata() -> Dict:
    return {
        "kind": "hexagram-orchestra",
        "numbers": list(MERGE_HEXAGRAM_NUMBERS),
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
