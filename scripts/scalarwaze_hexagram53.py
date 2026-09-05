#!/usr/bin/env python3
"""
I Ching hexagram 53 — Development (漸 / Gradual Progress).

Used for AuxPoW merged-mining nonce orchestration: gradual, stepwise
progress through the nonce space rather than random jumps.

Hexagram 53: Wind over Mountain (巽上艮下). King Wen number = 53.
"""

from __future__ import annotations

from typing import Iterator, List

HEXAGRAM_NUMBER = 53
HEXAGRAM_NAME = "Development"
HEXAGRAM_CHINESE = "漸"
HEXAGRAM_SYMBOL = "䷴"
HEXAGRAM_MEANING = "Gradual Progress"

# Bottom-to-top line pattern (yang=1, yin=0): 1,1,0,1,0,1 → 0b101011 = 43
# King Wen index 53 drives the step base and coinbase tag.
LINE_PATTERN_BOTTOM_UP = (1, 1, 0, 1, 0, 1)
LINE_PATTERN_INT = sum(b << i for i, b in enumerate(LINE_PATTERN_BOTTOM_UP))

# Gradual step: 53 × (1 + line-pattern weight) for stable progression
GRADUAL_STEP = HEXAGRAM_NUMBER * (1 + LINE_PATTERN_INT % 7)
COINBASE_TAG = f"{HEXAGRAM_CHINESE}{HEXAGRAM_NUMBER}|{HEXAGRAM_NAME}"
WORKER_SUFFIX = f"hex{HEXAGRAM_NUMBER}"


def hexagram53_seed_offset(seed: int = 0) -> int:
    """Map seed into hexagram-53 orbit — gradual, bounded."""
    return (HEXAGRAM_NUMBER * (seed + 1) + LINE_PATTERN_INT) % (2**32)


def gradual_nonce_step(index: int, base: int = 0) -> int:
    """Single nonce at gradual index — step by GRADUAL_STEP from base."""
    return (base + index * GRADUAL_STEP) % (2**32)


def gradual_nonce_sequence(count: int, base: int = 0) -> List[int]:
    """Generate `count` nonces stepping gradually (hexagram 53 rhythm)."""
    return [gradual_nonce_step(i, base) for i in range(count)]


def hexagram53_chipset_sequence(count: int, seed_blob: str = "auxpow-hex53") -> List[int]:
    """
    Blend chipset advanced search with hexagram-53 gradual stepping.
    Chipset proposes pairs; hexagram 53 re-orients them on a gradual orbit.
    """
    from scripts.scalarwaze_chipset_advanced import ChipsetAdvancedSearcher

    searcher = ChipsetAdvancedSearcher(seed=HEXAGRAM_NUMBER)
    out: List[int] = []
    seen = set()
    idx = 0
    while len(out) < count:
        pair = searcher.nonces_to_try(f"{seed_blob}:{idx}", height=HEXAGRAM_NUMBER, poc=0.53)
        gradual_base = hexagram53_seed_offset(idx)
        for j, n in enumerate(pair):
            blended = (n + gradual_nonce_step(idx + j, gradual_base)) % (2**32)
            if blended not in seen:
                seen.add(blended)
                out.append(blended)
                if len(out) >= count:
                    break
        idx += 1
    return out


def hexagram53_metadata() -> dict:
    return {
        "number": HEXAGRAM_NUMBER,
        "name": HEXAGRAM_NAME,
        "chinese": HEXAGRAM_CHINESE,
        "symbol": HEXAGRAM_SYMBOL,
        "meaning": HEXAGRAM_MEANING,
        "linePatternBottomUp": list(LINE_PATTERN_BOTTOM_UP),
        "linePatternInt": LINE_PATTERN_INT,
        "gradualStep": GRADUAL_STEP,
        "coinbaseTag": COINBASE_TAG,
        "workerSuffix": WORKER_SUFFIX,
    }


def iter_gradual_nonces(max_count: int, base: int = 0) -> Iterator[int]:
    for i in range(max_count):
        yield gradual_nonce_step(i, base)
