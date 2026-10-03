#!/usr/bin/env python3
"""
ScalarWaze Volition Miner — Proof of Volition (PoV) at-will mining router.

Command intent → volition tensor → subprocess execution:
  pool     — steady RandomX pool income (mining daemon)
  lottery  — solo block hunt
  merge    — multi-algo merge miner (RandomX + Keccak + Blake2b)
  auto     — PoV tensor selects best mode
  idle/stop — halt mining

Writes public/treasure/scalarwaze-volition-miner.json and related artifacts.

Usage:
  python3 scripts/scalarwaze_volition_miner.py --intent auto --json
  python3 scripts/scalarwaze_volition_miner.py --intent pool --apply
  python3 scripts/scalarwaze_volition_miner.py --intent lottery --apply
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.scalarwaze_poc import compute_poc, in_poc_goldilocks, POC_GOLDILOCKS_MAX, POC_GOLDILOCKS_MIN

ARTIFACT = ROOT / "public/treasure/scalarwaze-volition-miner.json"
PRINCIPLE_ARTIFACT = ROOT / "public/treasure/scalarwaze-volition-principle.json"
MERGE_ARTIFACT = ROOT / "public/treasure/scalarwaze-merge.json"
EXTRA_ARTIFACT = ROOT / "public/treasure/extradimensional-mining.json"
GATE_ARTIFACT = ROOT / "public/treasure/mining-profit-gate.json"
ENV_FILE = ROOT / ".env.mining"
TMUX_CONF = "/exec-daemon/tmux.portal.conf"

VOLITION_INSIGHT = (
    "Mining at will is not breaking PoW — it is routing hashrate through intent, "
    "economics, consciousness, and extradimensional lane coherence in one volition tensor."
)
VOLITION_HONESTY = (
    "Proof of Volition (PoV) gates subprocess selection only. RandomX rx/0 unchanged. "
    "Solo block odds remain network-difficulty limited. Pool mining ≈ cents/day on cloud CPU."
)
VOLITION_MANTRA = "Command the intent. Measure the tensor. Route the hashrate."

MODE_META = {
    "pool": {
        "label": "Steady pool income (RandomX)",
        "subprocess": "scalarwaze_mining_daemon.py",
        "npm": "scalarwaze:mine:247",
        "tmux": "scalarwaze-mining-daemon",
        "cmd": ["python3", "./scripts/scalarwaze_mining_daemon.py"],
    },
    "lottery": {
        "label": "Solo block lottery hunt",
        "subprocess": "scalarwaze_lottery_hunt.py",
        "npm": "scalarwaze:lottery:hunt",
        "tmux": "scalarwaze-lottery-hunt",
        "cmd": ["python3", "./scripts/scalarwaze_lottery_hunt.py"],
    },
    "merge": {
        "label": "Multi-algo merge miner",
        "subprocess": "scalarwaze_merge_miner.py",
        "npm": "scalarwaze:merge-miner",
        "tmux": "scalarwaze-merge-miner",
        "cmd": ["python3", "./scripts/scalarwaze_merge_miner.py", "--mode", "both", "--monero-only"],
    },
    "idle": {
        "label": "Idle — profit gate closed",
        "subprocess": "(none)",
        "npm": "scalarwaze:volition:idle",
        "tmux": "(none)",
        "cmd": [],
    },
}


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def load_env() -> None:
    if not ENV_FILE.exists():
        return
    for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        os.environ.setdefault(key.strip(), val.strip())


def xmrig_hashrate() -> Optional[float]:
    try:
        with urllib.request.urlopen("http://127.0.0.1:18080/1/summary", timeout=3) as resp:
            data = json.loads(resp.read().decode())
        hr = data.get("hashrate", {})
        if isinstance(hr, dict):
            total = hr.get("total") or [0]
            return float(total[1] or total[0] or 0)
    except Exception:
        pass
    return None


def load_profit_gate() -> Dict[str, Any]:
    if GATE_ARTIFACT.exists():
        try:
            return json.loads(GATE_ARTIFACT.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            pass
    return {"verdict": "UNKNOWN", "bestWorthwhile": None, "recommendation": ""}


def load_extradimensional() -> Dict[str, Any]:
    if EXTRA_ARTIFACT.exists():
        try:
            return json.loads(EXTRA_ARTIFACT.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            pass
    return {}


def consciousness_score(poc: float) -> float:
    if poc <= 0:
        return 0.0
    center = (POC_GOLDILOCKS_MIN + POC_GOLDILOCKS_MAX) / 2
    half = (POC_GOLDILOCKS_MAX - POC_GOLDILOCKS_MIN) / 2
    dist = abs(poc - center) / half
    return max(0.0, 1.0 - dist)


def lane_coherence(lanes: List[Dict[str, Any]]) -> float:
    if not lanes:
        return 0.5
    import math

    weights = [max(0.0, float(l.get("weight", 0))) for l in lanes]
    total = sum(weights)
    if total <= 0:
        return 0.5
    p = [w / total for w in weights]
    entropy = -sum(pi * math.log2(pi) for pi in p if pi > 0)
    max_ent = math.log2(len(p)) if len(p) > 1 else 1.0
    return 1.0 - entropy / max_ent if max_ent > 0 else 0.5


def economics_score(gate: Dict[str, Any]) -> float:
    verdict = gate.get("verdict", "UNKNOWN")
    if verdict == "FORCED":
        return 1.0
    if verdict == "IDLE":
        return 0.0
    best = gate.get("bestWorthwhile") or {}
    usd = float(best.get("estimatedDailyUsd", 0) or 0)
    return min(1.0, usd / 0.1)


def compute_tensor(
    intent: str,
    poc: float,
    gate: Dict[str, Any],
    lanes: List[Dict[str, Any]],
) -> Dict[str, float]:
    intent_w = {"auto": 0, "pool": 1, "lottery": 0.85, "merge": 0.75, "idle": 0, "stop": 0}
    economics = economics_score(gate)
    consciousness = consciousness_score(poc)
    lane_s = lane_coherence(lanes)
    intent_score = max(0.0, intent_w.get(intent, 0))
    pov = 0.35 * economics + 0.25 * consciousness + 0.2 * lane_s + 0.2 * intent_score
    return {
        "economics": round(economics, 4),
        "consciousness": round(consciousness, 4),
        "lanes": round(lane_s, 4),
        "intent": round(intent_score, 4),
        "pov": round(pov, 4),
    }


def score_mode(mode: str, tensor: Dict[str, float], gate: Dict[str, Any]) -> float:
    verdict = gate.get("verdict", "UNKNOWN")
    if verdict == "IDLE" and mode != "idle":
        if mode == "lottery":
            return tensor["consciousness"] * 0.3
        return tensor["economics"] * 0.1
    if mode == "pool":
        return tensor["economics"] * 0.5 + tensor["consciousness"] * 0.3 + tensor["lanes"] * 0.2
    if mode == "lottery":
        return tensor["consciousness"] * 0.45 + tensor["lanes"] * 0.35 + tensor["economics"] * 0.05
    if mode == "merge":
        return tensor["lanes"] * 0.4 + tensor["consciousness"] * 0.3 + tensor["economics"] * 0.2
    if mode == "idle":
        return 1.0 if verdict == "IDLE" else 0.0
    return 0.0


def route_volition(intent: str, poc: float, gate: Dict[str, Any], lanes: List[Dict[str, Any]]) -> Dict[str, Any]:
    tensor = compute_tensor(intent, poc, gate, lanes)
    if intent in ("stop", "idle"):
        mode = "idle"
    elif intent == "pool":
        mode = "idle" if gate.get("verdict") == "IDLE" else "pool"
    elif intent == "lottery":
        mode = "lottery"
    elif intent == "merge":
        mode = "merge"
    else:
        scores = [(m, score_mode(m, tensor, gate)) for m in ("pool", "lottery", "merge", "idle")]
        scores.sort(key=lambda x: x[1], reverse=True)
        mode = scores[0][0]

    meta = MODE_META[mode]
    if mode == "idle":
        rec = gate.get("recommendation") or "Profit gate closed."
    elif mode == "lottery":
        rec = f"Lottery hunt — PoV={tensor['pov']:.3f}, POC={poc:.3f}. ~years/block at cloud CPU."
    elif mode == "merge":
        rec = f"Merge miner — lane coherence={tensor['lanes']:.3f}."
    else:
        rec = gate.get("recommendation") or f"Pool mode — PoV={tensor['pov']:.3f}."

    return {
        "mode": mode,
        "intent": intent,
        "tensor": tensor,
        "gateOpen": in_poc_goldilocks(poc),
        "recommendation": rec,
        "subprocess": meta["subprocess"],
        "npmCommand": meta["npm"],
        "tmuxSession": meta["tmux"],
    }


def build_status(intent: str, poc: float, hr: Optional[float]) -> Dict[str, Any]:
    gate = load_profit_gate()
    extra = load_extradimensional()
    lanes = extra.get("mergedLanePriorities") or []
    decision = route_volition(intent, poc, gate, lanes)
    tensor = decision["tensor"]

    modes = {}
    for mode, meta in MODE_META.items():
        modes[mode] = {
            **{k: v for k, v in meta.items() if k != "cmd"},
            "score": round(score_mode(mode, tensor, gate), 4),
        }

    best = gate.get("bestWorthwhile") or {}
    fano_music = None
    try:
        from scripts.scalarwaze_fano_music import FanoMusicEngine

        fano = FanoMusicEngine()
        fano_music = fano.sample(
            hr or 1950.0,
            poc=poc,
            poc_goldilocks=in_poc_goldilocks(poc),
        )
    except Exception:
        pass

    return {
        "kind": "scalarwaze-volition-miner",
        "version": "1.0.0",
        "updatedAt": _utc(),
        "insight": VOLITION_INSIGHT,
        "honesty": VOLITION_HONESTY,
        "mantra": VOLITION_MANTRA,
        "intent": intent,
        "decision": decision,
        "telemetry": {
            "hashrateHps": round(hr, 1) if hr else None,
            "poc": round(poc, 6),
            "pocGoldilocks": in_poc_goldilocks(poc),
            "goldilocksBand": [POC_GOLDILOCKS_MIN, POC_GOLDILOCKS_MAX],
        },
        "profitGate": {
            "verdict": gate.get("verdict", "UNKNOWN"),
            "estimatedDailyUsd": best.get("estimatedDailyUsd"),
            "activeMiner": gate.get("activeMiner", "unknown"),
        },
        "lanes": {
            "foldDigestHex": extra.get("foldDigestHex"),
            "mergedLanePriorities": lanes,
        },
        "modes": modes,
        "fanoMusic": fano_music,
        "rails": [
            VOLITION_MANTRA,
            "PoV tensor: Economics × Consciousness × Lanes × Intent",
            "Fano music: √7 line tones gate renice and sample intervals",
            VOLITION_HONESTY,
        ],
    }


def write_principle_artifact(status: Dict[str, Any]) -> None:
    PRINCIPLE_ARTIFACT.write_text(
        json.dumps(
            {
                "kind": "scalarwaze-volition-principle",
                "version": "1.0.0",
                "updatedAt": _utc(),
                "principle": VOLITION_INSIGHT,
                "mantra": VOLITION_MANTRA,
                "formula": "PoV = 0.35·E + 0.25·C + 0.20·L + 0.20·I",
                "tensor": status["decision"]["tensor"],
                "selectedMode": status["decision"]["mode"],
                "honesty": VOLITION_HONESTY,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )


def write_merge_seed(status: Dict[str, Any]) -> None:
    MERGE_ARTIFACT.write_text(
        json.dumps(
            {
                "kind": "scalarwaze-merge",
                "version": "1.0.0",
                "updatedAt": _utc(),
                "honesty": (
                    "Multi-algo merge status seeded by volition router. "
                    "RandomX uses Monero stratum; Keccak/Blake2b use Bitcoin stratum placeholders."
                ),
                "volitionMode": status["decision"]["mode"],
                "poc": status["telemetry"]["poc"],
                "hashrateHps": status["telemetry"]["hashrateHps"],
                "algos": ["randomx", "keccak", "blake2b"],
                "pools": [
                    {"algo": "randomx", "protocol": "monero", "status": "routed"},
                    {"algo": "keccak", "protocol": "bitcoin", "status": "placeholder"},
                    {"algo": "blake2b", "protocol": "bitcoin", "status": "placeholder"},
                ],
                "sharesFound": {"randomx": 0, "keccak": 0, "blake2b": 0},
                "consciousness": status["telemetry"]["poc"],
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )


def tmux_has_session(name: str) -> bool:
    if name == "(none)":
        return False
    conf = ["-f", TMUX_CONF] if Path(TMUX_CONF).exists() else []
    return (
        subprocess.run(
            ["tmux", *conf, "has-session", "-t", name],
            capture_output=True,
        ).returncode
        == 0
    )


def tmux_stop(name: str) -> bool:
    if not tmux_has_session(name):
        return False
    conf = ["-f", TMUX_CONF] if Path(TMUX_CONF).exists() else []
    subprocess.run(["tmux", *conf, "send-keys", "-t", f"{name}:0.0", "C-c"], check=False)
    return True


def tmux_start(name: str, cmd: List[str]) -> bool:
    if not cmd:
        return False
    conf = ["-f", TMUX_CONF] if Path(TMUX_CONF).exists() else []
    if not tmux_has_session(name):
        subprocess.run(
            ["tmux", *conf, "new-session", "-d", "-s", name, "-c", str(ROOT)],
            check=False,
        )
    shell_cmd = " ".join(cmd)
    subprocess.run(
        ["tmux", *conf, "send-keys", "-t", f"{name}:0.0", f"cd {ROOT} && {shell_cmd}", "C-m"],
        check=False,
    )
    return True


def apply_decision(status: Dict[str, Any], force: bool = False) -> Dict[str, str]:
    gate = load_profit_gate()
    if gate.get("verdict") == "IDLE" and not force and os.environ.get("MINING_FORCE") != "1":
        if status["decision"]["mode"] != "idle":
            print("Profit gate IDLE — use MINING_FORCE=1 or --force to override.")
            status["decision"]["mode"] = "idle"

    mode = status["decision"]["mode"]
    applied: Dict[str, str] = {}

    for m, meta in MODE_META.items():
        if m == "idle":
            continue
        session = meta["tmux"]
        if m != mode and tmux_has_session(session):
            tmux_stop(session)
            applied[session] = "stopped"

    if mode != "idle":
        meta = MODE_META[mode]
        tmux_start(meta["tmux"], meta["cmd"])
        applied[meta["tmux"]] = "started"

    return applied


def demo_telemetry(hr: Optional[float]) -> List[Dict[str, float]]:
    base = hr or 1950.0
    return [{"hashrate": base * (0.95 + 0.1 * (i % 3) / 3)} for i in range(7)]


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="ScalarWaze Volition Miner — mine at will")
    parser.add_argument(
        "--intent",
        choices=("auto", "pool", "lottery", "merge", "idle", "stop"),
        default=os.environ.get("VOLITION_INTENT", "auto"),
    )
    parser.add_argument("--apply", action="store_true", help="Start/stop tmux miners per decision")
    parser.add_argument("--force", action="store_true", help="Override profit gate IDLE")
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--refresh-gate", action="store_true", help="Run profit gate orchestrator first")
    args = parser.parse_args(argv)

    load_env()

    if args.refresh_gate:
        orch = ROOT / "scripts/mining-profit-orchestrator.mjs"
        if orch.exists():
            subprocess.run(["node", str(orch)], cwd=str(ROOT), check=False)

    hr = xmrig_hashrate()
    poc = compute_poc(demo_telemetry(hr))
    status = build_status(args.intent, poc, hr)

    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(status, indent=2) + "\n", encoding="utf-8")
    write_principle_artifact(status)
    write_merge_seed(status)

    if args.apply:
        applied = apply_decision(status, force=args.force)
        status["applied"] = applied
        ARTIFACT.write_text(json.dumps(status, indent=2) + "\n", encoding="utf-8")

    if args.json:
        print(json.dumps(status, indent=2))
    else:
        d = status["decision"]
        print("=" * 62)
        print("SCALAR WAZE VOLITION MINER — Proof of Volition (PoV)")
        print("=" * 62)
        print(f"Intent:      {args.intent}")
        print(f"Mode:        {d['mode']}")
        print(f"PoV tensor:  E={d['tensor']['economics']:.3f} C={d['tensor']['consciousness']:.3f} "
              f"L={d['tensor']['lanes']:.3f} I={d['tensor']['intent']:.3f} → PoV={d['tensor']['pov']:.3f}")
        print(f"POC:         {status['telemetry']['poc']:.4f} (Goldilocks={status['telemetry']['pocGoldilocks']})")
        print(f"Hashrate:    {status['telemetry']['hashrateHps'] or 'n/a'} H/s")
        print(f"Subprocess:  {d['subprocess']}")
        print(f"npm:         {d['npmCommand']}")
        print(f"Recommend:   {d['recommendation']}")
        print(f"Artifact:    {ARTIFACT}")
        if args.apply:
            print(f"Applied:     {status.get('applied', {})}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
