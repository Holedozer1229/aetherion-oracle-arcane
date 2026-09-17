#!/usr/bin/env python3
"""
Bitcoin signet / testnet template fetch for AuxPoW lab.

Uses mempool.space public API — no bitcoind required for learning runs.

Usage:
  python3 scripts/scalarwaze_signet_template.py --network signet --json
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from typing import Any, Dict, Optional

NETWORKS = {
    "signet": {"prefix": "/signet", "label": "Bitcoin signet"},
    "testnet4": {"prefix": "/testnet4", "label": "Bitcoin testnet4"},
    "mainnet": {"prefix": "", "label": "Bitcoin mainnet"},
}


def fetch_tip(network: str = "signet") -> Dict[str, Any]:
    cfg = NETWORKS.get(network)
    if not cfg:
        raise ValueError(f"Unknown network {network}")
    base = f"https://mempool.space{cfg['prefix']}/api"
    with urllib.request.urlopen(f"{base}/blocks/tip/height", timeout=15) as r:
        height = int(r.read().decode().strip())
    with urllib.request.urlopen(f"{base}/blocks/tip/hash", timeout=15) as r:
        tip_hash = r.read().decode().strip().lower()
    with urllib.request.urlopen(f"{base}/block/{tip_hash}", timeout=15) as r:
        block = json.loads(r.read().decode())
    bits = block.get("bits", 0x1d00ffff)
    if isinstance(bits, str):
        bits = int(bits, 16)
    return {
        "network": network,
        "label": cfg["label"],
        "height": height,
        "nextHeight": height + 1,
        "tipHash": tip_hash,
        "prevHash": tip_hash,
        "bits": bits,
        "bitsHex": f"0x{bits:08x}",
        "source": f"mempool.space{cfg['prefix']}",
        "learningNetwork": network != "mainnet",
    }


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Fetch signet/testnet block template meta")
    parser.add_argument("--network", default="signet", choices=list(NETWORKS.keys()))
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    tip = fetch_tip(args.network)
    if args.json:
        print(json.dumps(tip, indent=2))
    else:
        print(f"{tip['label']} h={tip['height']} bits={tip['bitsHex']}")
        print(f"prev={tip['tipHash'][:16]}…")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
