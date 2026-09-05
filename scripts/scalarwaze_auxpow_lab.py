#!/usr/bin/env python3
"""
ScalarWaze AuxPoW Lab — parent SHA256d + aux header + chipset orchestration.

Honest CPU learning path:
  1. Fetch live signet/testnet template (mempool.space)
  2. Build aux child header + coinbase aux commitment
  3. Hunt parent nonce with chipset advanced orchestration (SHA256d)
  4. Optional: diagnose signet stratum pool (parent work only)

NOT RandomX. NOT Monero merge. Merkaba = dual SHA256 on parent header.

Usage:
  python3 scripts/scalarwaze_auxpow_lab.py --json
  python3 scripts/scalarwaze_auxpow_lab.py --network signet --hashes 50000
  python3 scripts/scalarwaze_auxpow_lab.py --stratum-diagnose
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_auxpow_header import (
    AUXPOW_HONESTY,
    AUX_CHAIN_NAME,
    build_auxpow_lab_block,
    lab_block_to_dict,
    patch_parent_nonce,
    sha256d,
)
from scripts.scalarwaze_signet_template import fetch_tip
from scripts.scalarwaze_signet_stratum import DEFAULT_SIGNET_POOL, diagnose_pool
from scripts.scalarwaze_hexagram_orchestra import (
    COINBASE_TAG,
    hexagram_orchestra_sequence,
    hexagram_orchestra_metadata,
)

ARTIFACT = ROOT / "public/treasure/scalarwaze-auxpow-lab.json"

LAB_HONESTY = (
    "AuxPoW lab mines parent SHA256d (Bitcoin/signet header) with aux commitment in coinbase. "
    "Merkaba bitcoin-isomorph is valid parent PoW. Child aux chain is a lab chain (SAWA), not "
    "live Namecoin mainnet unless connected to a real merged-mining pool. RandomX is not involved."
)


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def chipset_nonce_sequence(count: int, seed_blob: str = "auxpow", use_hexagram53: bool = True) -> List[int]:
    """Chipset advanced orchestration → parent header nonce candidates."""
    if use_hexagram53:
        return hexagram_orchestra_sequence(count, seed_blob=f"{seed_blob}-hex-orchestra")
    from scripts.scalarwaze_chipset_advanced import ChipsetAdvancedSearcher

    searcher = ChipsetAdvancedSearcher(seed=42)
    nonces: List[int] = []
    for _ in range(count):
        pair = searcher.nonces_to_try(seed_blob, height=0, poc=0.3)
        nonces.extend(pair)
    return nonces


def hunt_parent_sha256d(
    prev_hash: str,
    aux_prev_hash: str,
    parent_bits: int,
    aux_bits: int,
    height: int,
    max_hashes: int = 50_000,
    use_chipset: bool = True,
    bits_override: Optional[int] = None,
) -> Dict[str, Any]:
    """
    Hunt parent header nonce with SHA256d (Merkaba-isomorph).
    bits_override: use easier target for lab demos (e.g. 0x1f00ffff).
    """
    hunt_bits = bits_override if bits_override is not None else parent_bits
    aux_hunt_bits = bits_override if bits_override is not None else aux_bits

    block = build_auxpow_lab_block(
        parent_prev_hash=prev_hash,
        aux_prev_hash=aux_prev_hash,
        parent_bits=hunt_bits,
        aux_bits=aux_hunt_bits,
        height=height,
    )

    start = block.parent.nonce
    tried = 0
    best_hash = block.parent.hash_hex
    found = None

    if use_chipset:
        candidates = chipset_nonce_sequence(max_hashes // 2 + 1)
    else:
        candidates = list(range(start, start + max_hashes))

    seen = set()
    for nonce in candidates:
        if nonce in seen:
            continue
        seen.add(nonce)
        if tried >= max_hashes:
            break
        tried += 1
        trial = patch_parent_nonce(block, nonce)
        if trial.parent_meets_target:
            found = trial
            break
        if trial.parent.hash_hex < best_hash:
            best_hash = trial.parent.hash_hex

    result_block = found or patch_parent_nonce(block, block.parent.nonce)
    return {
        "hashesTried": tried,
        "found": found is not None,
        "bestParentHash": best_hash,
        "chipsetOrchestration": use_chipset,
        "parentBits": hunt_bits,
        "auxBits": aux_hunt_bits,
        "block": lab_block_to_dict(result_block),
        "parentMeetsTarget": result_block.parent_meets_target,
        "auxMeetsTarget": result_block.aux_meets_target,
    }


def run_lab(
    network: str = "signet",
    max_hashes: int = 50_000,
    use_chipset: bool = True,
    lab_easy_target: bool = True,
    stratum_diagnose: bool = False,
    merged_pool: Optional[str] = None,
    merged_diagnose: bool = False,
) -> Dict[str, Any]:
    tip = fetch_tip(network)
    aux_prev = "0" * 63 + "1"  # lab aux chain genesis-ish prev

    bits_override = 0x1f00ffff if lab_easy_target else None
    hunt = hunt_parent_sha256d(
        prev_hash=tip["prevHash"],
        aux_prev_hash=aux_prev,
        parent_bits=tip["bits"],
        aux_bits=tip["bits"],
        height=tip["nextHeight"],
        max_hashes=max_hashes,
        use_chipset=use_chipset,
        bits_override=bits_override,
    )

    stratum = None
    if stratum_diagnose:
        host, port = DEFAULT_SIGNET_POOL
        stratum = diagnose_pool(host, port)

    merged = None
    if merged_pool or merged_diagnose:
        from scripts.scalarwaze_auxpow_merged_pool import (
            DEFAULT_POOL,
            diagnose_merged_pool,
            run_merged_session,
        )

        pool_id = merged_pool or DEFAULT_POOL
        if merged_diagnose and not merged_pool:
            merged = diagnose_merged_pool(pool_id)
        else:
            merged = run_merged_session(pool_id=pool_id, max_hashes=max_hashes, seconds=20.0)

    return {
        "kind": "scalarwaze-auxpow-lab",
        "version": "1.1.0",
        "updatedAt": _utc(),
        "honesty": LAB_HONESTY,
        "auxpowHonesty": AUXPOW_HONESTY,
        "hexagramOrchestra": hexagram_orchestra_metadata(),
        "coinbaseTag": COINBASE_TAG,
        "network": tip,
        "auxChain": {
            "name": AUX_CHAIN_NAME,
            "algorithm": "SHA256d AuxPoW (lab child)",
            "parentAlgorithm": "SHA256d (Bitcoin/signet header)",
            "randomXInvolved": False,
        },
        "chipset": {
            "orchestration": "ChipsetAdvancedSearcher nonce sequence on parent header",
            "merkabaValid": True,
            "note": "Merkaba bitcoin-isomorph = SHA256(SHA256(header))",
        },
        "hunt": hunt,
        "stratumDiagnose": stratum,
        "mergedPool": merged,
        "rails": [
            "Parent PoW = dual SHA256 on 80-byte header",
            "Aux commitment in coinbase scriptSig — lab format",
            "Signet/testnet for learning; mainnet CPU odds ≈ 0",
            "NOT RandomX merge — Monero unrelated",
            "8-hex vortex (1·2·17·35·46·53·62·63) — merge-mining nonce orchestration",
            "Real merged pool: SoloPool btc.solopool.eu:3333 (BTC+NMC)",
        ],
    }


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="AuxPoW lab — SHA256d parent + aux header")
    parser.add_argument("--network", default="signet", choices=["signet", "testnet4", "mainnet"])
    parser.add_argument("--hashes", type=int, default=50_000)
    parser.add_argument("--no-chipset", action="store_true")
    parser.add_argument("--network-bits", action="store_true", help="Use real network bits (very hard)")
    parser.add_argument("--stratum-diagnose", action="store_true")
    parser.add_argument("--merged-pool", default=None, metavar="POOL_ID",
                        help="Run live merged-mining session (e.g. solopool-btc-nmc)")
    parser.add_argument("--merged-diagnose", action="store_true",
                        help="Diagnose merged-mining pool connectivity only")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    print("=" * 60)
    print("AUXPoW LAB — SHA256d parent + aux header (honest CPU learning)")
    print("=" * 60)

    report = run_lab(
        network=args.network,
        max_hashes=args.hashes,
        use_chipset=not args.no_chipset,
        lab_easy_target=not args.network_bits,
        stratum_diagnose=args.stratum_diagnose,
        merged_pool=args.merged_pool,
        merged_diagnose=args.merged_diagnose,
    )

    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        h = report["hunt"]
        print(f"Network: {report['network']['label']} h={report['network']['height']}")
        print(f"Hashes: {h['hashesTried']}  Found: {h['found']}  Chipset: {h['chipsetOrchestration']}")
        print(f"Parent hash: {h['block']['parent']['hash'][:20]}…")
        if report.get("stratumDiagnose"):
            print(f"Stratum: {report['stratumDiagnose']}")
        if report.get("mergedPool"):
            mp = report["mergedPool"]
            print(f"Merged pool: authorized={mp.get('authorized', mp.get('diagnose', {}).get('authorized'))}")
        horch = report.get("hexagramOrchestra", {})
        if horch:
            print(f"Hexagram orchestra: {horch.get('numbers', [])}")
        print(f"Wrote {ARTIFACT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
