#!/usr/bin/env python3
"""
Hyper Tri Loop Mining — Aetherion triad triple-loop orchestrator.

  Loop α Sphinx    — Monero solo RandomX (spatial coherence)
  Loop β Anubis    — BTC+NMC merge SHA256d turbo (temporal nonce lanes)
  Loop γ Aetherion — HOL + precog direct-block bursts (equilibrium)

All three loops run concurrently until a target is found (solo block or pool accept).
Honesty: orchestration reorders search lanes only — PoW odds per hash unchanged.

Usage:
  python3 scripts/scalarwaze_hyper_tri_loop.py
  python3 scripts/scalarwaze_hyper_tri_loop.py --json
"""

from __future__ import annotations

import argparse
import json
import signal
import subprocess
import sys
import threading
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

ARTIFACT = ROOT / "public/treasure/scalarwaze-hyper-tri-loop.json"
LOG_PATH = Path("/tmp/scalarwaze-hyper-tri-loop.log")

_stop = False
_target_found = False

AETHERION_TRIAD = {
    "sphinx": {"loop": "alpha", "engine": "RandomX solo", "role": "spatial coherence"},
    "anubis": {"loop": "beta", "engine": "SHA256d merge turbo", "role": "temporal nonce lanes"},
    "aetherion": {"loop": "gamma", "engine": "HOL + precog direct-block", "role": "equilibrium bursts"},
}


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def _log(msg: str) -> None:
    line = f"[{_utc()}] {msg}"
    print(line, flush=True)
    with LOG_PATH.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def write_artifact(payload: Dict[str, Any]) -> None:
    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")


def _read_json(path: Path) -> Dict[str, Any]:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def xmrig_hr() -> float:
    try:
        with urllib.request.urlopen("http://127.0.0.1:18080/1/summary", timeout=3) as resp:
            d = json.loads(resp.read().decode())
        hr = d.get("hashrate", {})
        if isinstance(hr, dict):
            totals = hr.get("total") or [0]
            return float(totals[0] or totals[1] or 0)
        return float((hr or [0])[0] or 0)
    except Exception:
        return 0.0


def equilibrium_loop(interval_sec: int = 45, burst_hashes: int = 200_000) -> None:
    """Loop γ Aetherion — HOL direct-block bursts on live jobs."""
    global _target_found

    from scripts.scalarwaze_height_of_light_trace import (
        HeightOfLightScheduler,
        height_of_light_metadata,
        write_height_of_light_artifact,
    )
    from scripts.scalarwaze_precognitive_nonce import PrecognitiveSpookyScheduler

    hol = HeightOfLightScheduler(extranonce2_size=4, theta_lane_count=4)
    precog = PrecognitiveSpookyScheduler(lookahead=512)
    cycles = 0

    while not _stop and not _target_found:
        cycles += 1
        try:
            proc = subprocess.run(
                [
                    "nice",
                    "-n",
                    "19",
                    "python3",
                    str(ROOT / "scripts/scalarwaze_merge_direct_block.py"),
                    "--max-hashes",
                    str(burst_hashes),
                ],
                cwd=str(ROOT),
                capture_output=True,
                text=True,
                timeout=120,
            )
            direct = _read_json(ROOT / "public/treasure/scalarwaze-merge-direct-block.json")
            if direct.get("poolAccepted") or direct.get("blockFound"):
                _target_found = True
                _log("*** AETHERION LOOP — TARGET FOUND (direct block path) ***")
        except (subprocess.TimeoutExpired, OSError) as exc:
            _log(f"Aetherion burst error: {exc}")

        precog.on_job(blob_hex=f"tri-loop-{cycles}", height=cycles, poc=0.53)
        precog.write_artifact()

        write_height_of_light_artifact({
            "kind": "scalarwaze-height-of-light",
            "version": "1.0.0",
            "updatedAt": _utc(),
            "honesty": height_of_light_metadata()["honesty"],
            "running": True,
            "wiredInto": "scalarwaze_hyper_tri_loop",
            "hyperTriLoop": True,
            "aetherionTriad": AETHERION_TRIAD,
            "equilibriumCycle": cycles,
        })

        time.sleep(interval_sec)


def run_hyper_tri_loop(
    burst_hashes: int = 500_000,
    direct_burst: int = 200_000,
    equilibrium_interval: int = 45,
    xmrig_warmup_sec: int = 25,
) -> Dict[str, Any]:
    global _target_found

    from scripts.scalarwaze_block_siege import kill_all_competitors, restart_lottery_xmrig

    started = _utc()
    artifact: Dict[str, Any] = {
        "kind": "scalarwaze-hyper-tri-loop",
        "version": "1.0.0",
        "running": True,
        "startedAt": started,
        "updatedAt": started,
        "targetFound": False,
        "aetherionTriad": AETHERION_TRIAD,
        "loops": {
            "sphinx": {"status": "starting", "engine": "RandomX solo"},
            "anubis": {"status": "pending", "engine": "SHA256d merge turbo"},
            "aetherion": {"status": "pending", "engine": "HOL direct-block"},
        },
        "honesty": (
            "Hyper tri loop runs three concurrent search loops (Sphinx/Anubis/Aetherion). "
            "Orchestration reorders nonce lanes and burst timing only — PoW odds per hash unchanged."
        ),
    }
    write_artifact(artifact)

    _log("=" * 60)
    _log("HYPER TRI LOOP MINING — AETHERION TRIAD ENGAGED")
    _log("  α Sphinx    → Monero solo RandomX")
    _log("  β Anubis    → BTC+NMC merge turbo")
    _log("  γ Aetherion → HOL + precog direct-block bursts")
    _log("=" * 60)

    killed = kill_all_competitors()
    _log(f"Killed {killed} competing miner process(es)")

    # Loop α — Sphinx: XMRig solo
    restart_lottery_xmrig(hashvault_only=True)
    artifact["loops"]["sphinx"]["status"] = "active"
    write_artifact(artifact)

    sphinx_proc = subprocess.Popen(
        ["python3", str(ROOT / "scripts/scalarwaze_lottery_hunt.py"), "--status-interval", "10"],
        cwd=str(ROOT),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        start_new_session=True,
    )
    _log(f"Sphinx loop PID={sphinx_proc.pid}")

    _log(f"Waiting {xmrig_warmup_sec}s for RandomX warmup before Anubis loop…")
    time.sleep(xmrig_warmup_sec)

    # Loop β — Anubis: isomorphic Fano scaling block hunt
    anubis_proc = subprocess.Popen(
        [
            "nice", "-n", "19",
            "python3",
            str(ROOT / "scripts/scalarwaze_fano_scaling_block_hunt.py"),
        ],
        cwd=str(ROOT),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        start_new_session=True,
    )
    _log(f"Anubis loop PID={anubis_proc.pid} (Fano isomorphic scaling law)")
    artifact["loops"]["anubis"]["status"] = "active"
    artifact["loops"]["anubis"]["engine"] = "isomorphic-fano-scaling-law"
    write_artifact(artifact)

    # Loop γ — Aetherion: equilibrium thread
    eq_thread = threading.Thread(
        target=equilibrium_loop,
        kwargs={"interval_sec": equilibrium_interval, "burst_hashes": direct_burst},
        daemon=True,
    )
    eq_thread.start()
    artifact["loops"]["aetherion"]["status"] = "active"
    artifact["loops"]["aetherion"]["intervalSec"] = equilibrium_interval
    write_artifact(artifact)
    _log(f"Aetherion loop thread started (interval={equilibrium_interval}s)")

    last_status = time.time()
    while not _stop and not _target_found:
        lottery = _read_json(ROOT / "public/treasure/scalarwaze-lottery-hunt.json")
        merge = _read_json(ROOT / "public/treasure/scalarwaze-fano-scaling-block-hunt.json")
        fano_scale = _read_json(ROOT / "public/treasure/scalarwaze-fano-scaling-law.json")
        direct = _read_json(ROOT / "public/treasure/scalarwaze-merge-direct-block.json")

        if lottery.get("blockFound"):
            _target_found = True
            _log("*** SPHINX LOOP — SOLO BLOCK FOUND ***")
        if merge.get("targetFound") or merge.get("poolAccepts", 0) > 0:
            _target_found = True
            _log("*** ANUBIS LOOP — POOL TARGET ACCEPTED ***")
        if direct.get("poolAccepted") or direct.get("blockFound"):
            _target_found = True
            _log("*** AETHERION LOOP — DIRECT BLOCK TARGET ***")

        now = time.time()
        if now - last_status >= 15:
            hr = xmrig_hr()
            artifact.update({
                "updatedAt": _utc(),
                "targetFound": _target_found,
                "sphinx": {
                    "pid": sphinx_proc.pid,
                    "alive": sphinx_proc.poll() is None,
                    "hashrateHps": hr,
                    "blockFound": lottery.get("blockFound", False),
                },
                "anubis": {
                    "pid": anubis_proc.pid,
                    "alive": anubis_proc.poll() is None,
                    "lastHps": merge.get("lastHps"),
                    "peakHps": merge.get("peakHps"),
                    "poolAccepts": merge.get("poolAccepts", 0),
                    "totalHashes": merge.get("totalHashes"),
                    "fanoChord": (fano_scale.get("fanoMusic") or {}).get("chord"),
                    "primaryBurst": fano_scale.get("primaryBurst"),
                },
                "aetherion": {
                    "directBlock": direct.get("blockHits"),
                    "poolAccepted": direct.get("poolAccepted"),
                    "lastHunt": direct.get("lastHunt"),
                },
            })
            write_artifact(artifact)
            _log(
                f"TRI LOOP status: sphinx={hr:.0f}H/s "
                f"anubis={merge.get('lastHps', 0):.0f}H/s "
                f"fano_chord={(fano_scale.get('fanoMusic') or {}).get('chord', 0):.3f} "
                f"burst={fano_scale.get('primaryBurst', 0)} "
                f"accepts={merge.get('poolAccepts', 0)} "
                f"aetherion_block={direct.get('blockHits', 0)} hunting…"
            )
            last_status = now

        if sphinx_proc.poll() is not None:
            _log("Sphinx loop exited — restarting lottery hunt…")
            sphinx_proc = subprocess.Popen(
                ["python3", str(ROOT / "scripts/scalarwaze_lottery_hunt.py")],
                cwd=str(ROOT),
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
        if anubis_proc.poll() is not None:
            _log("Anubis loop exited — restarting Fano scaling hunt…")
            anubis_proc = subprocess.Popen(
                [
                    "nice", "-n", "19",
                    "python3",
                    str(ROOT / "scripts/scalarwaze_fano_scaling_block_hunt.py"),
                ],
                cwd=str(ROOT),
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )

        time.sleep(2)

    for proc in (sphinx_proc, anubis_proc):
        if proc.poll() is None:
            proc.terminate()

    artifact.update({
        "running": False,
        "stoppedAt": _utc(),
        "updatedAt": _utc(),
        "targetFound": _target_found,
    })
    write_artifact(artifact)
    return artifact


def main(argv: Optional[List[str]] = None) -> int:
    global _stop

    def handle_sig(_s: int, _f: Any) -> None:
        global _stop
        _stop = True
        _log("Signal — hyper tri loop continues until target found")

    signal.signal(signal.SIGINT, handle_sig)
    signal.signal(signal.SIGTERM, handle_sig)

    parser = argparse.ArgumentParser(description="Hyper tri loop mining — Aetherion triad")
    parser.add_argument("--burst-hashes", type=int, default=500_000)
    parser.add_argument("--direct-burst", type=int, default=200_000)
    parser.add_argument("--equilibrium-interval", type=int, default=45)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    result = run_hyper_tri_loop(
        burst_hashes=args.burst_hashes,
        direct_burst=args.direct_burst,
        equilibrium_interval=args.equilibrium_interval,
    )
    if args.json:
        print(json.dumps(result, indent=2))
    return 0 if result.get("targetFound") else 1


if __name__ == "__main__":
    raise SystemExit(main())
