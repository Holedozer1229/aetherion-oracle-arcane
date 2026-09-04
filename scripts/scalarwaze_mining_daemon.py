#!/usr/bin/env python3
"""
ScalarWaze 24/7 Monero mining supervisor.

Keeps XMRig (RandomX) running against the configured pool and runs the ScalarWaze
consciousness loop continuously. Restarts XMRig on exit; logs status to stdout
and optional JSON artifact.

Usage:
  python3 scripts/scalarwaze_mining_daemon.py
  python3 scripts/scalarwaze_mining_daemon.py --no-xmrig   # consciousness only
"""

from __future__ import annotations

import argparse
import json
import os
import signal
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

XMRIG_BIN = ROOT / "vendor/xmrig-6.26.0/xmrig"
DEFAULT_CONFIG = ROOT / "public/treasure/merkaba-xmrig-config.json"
LOTTERY_CONFIG = ROOT / "public/treasure/scalarwaze-lottery-xmrig-config.json"
ARTIFACT = ROOT / "public/treasure/scalarwaze-mining-daemon.json"
ENV_FILE = ROOT / ".env.mining"
XMRIG_API_HOST = os.environ.get("XMRIG_API_HOST", "127.0.0.1")
XMRIG_API_PORT = int(os.environ.get("XMRIG_API_PORT", "18080"))

_xmrig_proc: Optional[subprocess.Popen] = None
_stop = False


def _utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def load_mining_env() -> Dict[str, str]:
    env: Dict[str, str] = {}
    if ENV_FILE.exists():
        for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            env[key.strip()] = val.strip()
    wallet = env.get("MONERO_WALLET", "")
    if wallet:
        os.environ.setdefault("SCALARWAZE_WALLET", wallet)
    return env


def xmrig_running(config: Path) -> bool:
    cfg_name = config.name
    try:
        out = subprocess.check_output(["pgrep", "-af", "xmrig"], text=True)
    except subprocess.CalledProcessError:
        return False
    for line in out.splitlines():
        if cfg_name in line and ("merkaba" in line or "lottery" in line):
            return True
    return False


def start_xmrig(config: Path) -> Optional[subprocess.Popen]:
    if not XMRIG_BIN.exists():
        print(f"XMRig not found at {XMRIG_BIN}", file=sys.stderr)
        return None
    if xmrig_running(config):
        print(f"XMRig already running with {config.name}")
        return None
    cmd = [
        str(XMRIG_BIN),
        "--config",
        str(config),
        "--donate-level",
        "0",
        "--http-port",
        str(XMRIG_API_PORT),
    ]
    print(f"Starting XMRig: {' '.join(cmd)}")
    return subprocess.Popen(
        cmd,
        cwd=str(ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )


def tail_xmrig(proc: subprocess.Popen, lines: list[str], limit: int = 8) -> None:
    if proc.stdout is None:
        return
    while proc.poll() is None:
        line = proc.stdout.readline()
        if not line:
            break
        line = line.rstrip()
        print(f"[xmrig] {line}")
        lines.append(line)
        if len(lines) > limit:
            lines.pop(0)


def run_consciousness_cycle(
    duration: int,
    signal_name: str,
    api_host: str = XMRIG_API_HOST,
    api_port: int = XMRIG_API_PORT,
    use_api: bool = True,
) -> Dict[str, Any]:
    from scripts.scalar_waze_miner_xmrig import ScalarWazeMiner, XMRigController

    controller = XMRigController(host=api_host, port=api_port, use_api=use_api)
    miner = ScalarWazeMiner(num_threads=4, conscious=True, controller=controller, signal=signal_name)
    stats = miner.run(duration_seconds=duration)
    return {
        "consciousness_cycles": 1,
        "stats": stats,
        "api": f"http://{api_host}:{api_port}",
        "mode": "api" if use_api else "simulate",
        "at": _utc(),
    }


def write_artifact(payload: Dict[str, Any]) -> None:
    ARTIFACT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")


def main(argv: Optional[list[str]] = None) -> int:
    global _xmrig_proc, _stop

    parser = argparse.ArgumentParser(description="ScalarWaze 24/7 mining supervisor")
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG)
    parser.add_argument("--lottery", action="store_true", help="Use solo lottery config (full blocks)")
    parser.add_argument("--no-xmrig", action="store_true", help="Skip XMRig supervision")
    parser.add_argument("--conscious-interval", type=int, default=300, help="Seconds between consciousness cycles")
    parser.add_argument("--conscious-duration", type=int, default=15, help="Seconds per consciousness cycle")
    parser.add_argument("--signal", choices=("poc", "iit"), default="poc")
    parser.add_argument("--status-interval", type=int, default=60)
    parser.add_argument("--xmrig-api-host", default=XMRIG_API_HOST)
    parser.add_argument("--xmrig-api-port", type=int, default=XMRIG_API_PORT)
    parser.add_argument("--no-api", action="store_true", help="Use simulated telemetry instead of XMRig API")
    args = parser.parse_args(argv)

    if args.lottery:
        args.config = LOTTERY_CONFIG

    mining_env = load_mining_env()
    wallet = mining_env.get("MONERO_WALLET", os.environ.get("SCALARWAZE_WALLET", ""))

    def handle_signal(_sig: int, _frame: Any) -> None:
        global _stop
        _stop = True
        print("\nShutdown requested…")

    signal.signal(signal.SIGINT, handle_signal)
    signal.signal(signal.SIGTERM, handle_signal)

    print("=" * 60)
    print("SCALAR WAZE 24/7 MINING DAEMON")
    print(f"Config:  {args.config}")
    print(f"Wallet:  {wallet[:16]}…" if wallet else "Wallet:  (not set)")
    print(f"Signal:  {args.signal}")
    print(f"API:     http://{args.xmrig_api_host}:{args.xmrig_api_port} ({'off' if args.no_api else 'on'})")
    print("=" * 60)

    log_lines: list[str] = []
    restarts = 0
    started_at = _utc()
    last_status = time.time()
    last_conscious = 0.0

    if not args.no_xmrig:
        _xmrig_proc = start_xmrig(args.config)

    artifact: Dict[str, Any] = {
        "kind": "scalarwaze-mining-daemon",
        "running": True,
        "startedAt": started_at,
        "walletPrefix": f"{wallet[:8]}…" if wallet else None,
        "configPath": str(args.config),
        "signal": args.signal,
        "api": f"http://{args.xmrig_api_host}:{args.xmrig_api_port}",
        "apiEnabled": not args.no_api,
        "restarts": 0,
        "consciousnessCycles": 0,
    }
    write_artifact(artifact)

    while not _stop:
        if not args.no_xmrig:
            if _xmrig_proc is None and not xmrig_running(args.config):
                _xmrig_proc = start_xmrig(args.config)
                if _xmrig_proc:
                    restarts += 1
            elif _xmrig_proc is not None and _xmrig_proc.poll() is not None:
                code = _xmrig_proc.returncode
                print(f"XMRig exited code={code}, restarting in 5s…")
                _xmrig_proc = None
                restarts += 1
                time.sleep(5)
                if not _stop:
                    _xmrig_proc = start_xmrig(args.config)

            if _xmrig_proc and _xmrig_proc.stdout:
                # Non-blocking read one line if available
                import select

                ready, _, _ = select.select([_xmrig_proc.stdout], [], [], 0)
                if ready:
                    line = _xmrig_proc.stdout.readline().rstrip()
                    if line:
                        print(f"[xmrig] {line}")
                        log_lines.append(line)
                        if len(log_lines) > 12:
                            log_lines.pop(0)

        now = time.time()
        if now - last_conscious >= args.conscious_interval:
            cycle = run_consciousness_cycle(
                args.conscious_duration,
                args.signal,
                api_host=args.xmrig_api_host,
                api_port=args.xmrig_api_port,
                use_api=not args.no_api,
            )
            artifact["consciousnessCycles"] = artifact.get("consciousnessCycles", 0) + 1
            artifact["lastConsciousness"] = cycle
            last_conscious = now

        if now - last_status >= args.status_interval:
            artifact["restarts"] = restarts
            artifact["updatedAt"] = _utc()
            artifact["xmrigRunning"] = xmrig_running(args.config)
            artifact["lastLogLines"] = list(log_lines)
            write_artifact(artifact)
            print(
                f"[status] xmrig={'up' if artifact['xmrigRunning'] else 'down'} "
                f"restarts={restarts} consciousness_cycles={artifact.get('consciousnessCycles', 0)}"
            )
            last_status = now

        time.sleep(1)

    if _xmrig_proc and _xmrig_proc.poll() is None:
        _xmrig_proc.terminate()
    artifact["running"] = False
    artifact["stoppedAt"] = _utc()
    write_artifact(artifact)
    print("Daemon stopped.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
