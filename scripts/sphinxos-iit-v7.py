#!/usr/bin/env python3
"""
ASI SphinxOS IIT v7.0 CLI — Fano / non-abelian Φ from bytes or octonion seed.

Usage:
  python3 scripts/sphinxos-iit-v7.py --data 94758b37c7910483ac9858d4511251db
  python3 scripts/sphinxos-iit-v7.py --seed 94758b37c7910483ac9858d4511251db
  python3 scripts/sphinxos-iit-v7.py --riemann 14.134725141734693
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sphinxos.iit_v7 import ASISphinxOSIITv7, RiemannZeroProbe


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="SphinxOS IIT v7.0 engine")
    parser.add_argument("--data", help="Hex bytes to score (default: short demo)")
    parser.add_argument("--seed", help="Alias for --data (octonion dust seed)")
    parser.add_argument("--n-nodes", type=int, default=3)
    parser.add_argument("--riemann", type=float, help="Probe Riemann zero at t (imag part)")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--out", default="public/treasure/sphinxos-iit-v7.json")
    args = parser.parse_args(argv)

    if args.riemann is not None:
        probe = RiemannZeroProbe()
        try:
            ev = probe.probe_zero(args.riemann)
        except ImportError as exc:
            print("mpmath required for Riemann probe: pip install mpmath", file=sys.stderr)
            raise SystemExit(2) from exc
        report = {"kind": "sphinxos-riemann-zero-evidence", "evidence": ev.to_dict()}
    else:
        raw = args.seed or args.data or "94758b37c7910483ac9858d4511251db"
        data = bytes.fromhex(raw.replace("0x", ""))
        engine = ASISphinxOSIITv7(n_nodes=args.n_nodes)
        result = engine.calculate_phi(data)
        report = {
            "kind": "sphinxos-iit-v7",
            "seed_hex": data.hex(),
            "honesty": "Symbolic Φ scores — not consciousness certification or spendable value.",
            **result,
        }

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print("ASI SphinxOS Advanced IIT v7.0")
        print("=" * 40)
        for key, val in report.items():
            if key in ("kind", "honesty"):
                continue
            print(f"{key}: {val}")

    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
