#!/usr/bin/env python3
"""
I Ching hexagram 53 — Development (漸 / Gradual Progress).

Backward-compat shim — full merge orchestra is scalarwaze_hexagram_orchestra.py
(hexagrams 17, 35, 46, 53, 62).
"""

from __future__ import annotations

import sys
from pathlib import Path

_ROOT = Path(__file__).resolve().parents[1]
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

from scripts.scalarwaze_hexagram_orchestra import *  # noqa: F401,F403
