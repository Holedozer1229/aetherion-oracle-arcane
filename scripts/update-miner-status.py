#!/usr/bin/env python3
"""Write public/miner-status.json from the live v11 BTC solo miner log.

Reads /tmp/v11_persistent.log (latest [STATUS] / [SQA] lines) and, when
available, the local bitcoind RPC for node sync state. Writes ONLY real
numbers from those sources. If the log is missing or stale, the JSON says
so (status "stale"/"down") and keeps the last-known values flagged as
stale -- it never invents numbers.

Usage: python3 scripts/update-miner-status.py [--log PATH] [--out PATH]
Exit 0 on success (including stale/down states -- those are data, not errors).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone

DEFAULT_LOG = "/tmp/v11_persistent.log"
COINBASE = "bc1qnfd75mezay3xwqvxwv32z7sh248mwf6de67ce7"
POOL = "solo.ckpool.org:3333"
STALE_SECONDS = 15 * 60

STATUS_RE = re.compile(
    r"\[STATUS\]\s+(?:mode=(?P<mode>\w+)\s*\|\s*)?"
    r"(?P<rate>[\d,]+)\s+H/s\s*\|\s*hashes\s+(?P<hashes>[\d,]+)"
    r"\s*\|\s*chunks\s+(?P<chunks>\d+)"
    r"\s*\|\s*submitted\s+(?P<submitted>\d+)\s*\(acc\s+(?P<acc>\d+)\s+rej\s+(?P<rej>\d+)\)"
    r"\s*\|\s*blocks\s+(?P<blocks>\d+)"
    r"\s*\|\s*best\s+(?P<best>[\d]+|none yet)(?:\s+bits)?"
)
NODE_RE = re.compile(
    r"node not synced \(initial block download in progress "
    r"\(blocks=(?P<blocks>\d+), headers=(?P<headers>\d+), "
    r"progress=(?P<progress>[\d.]+)"
)
SQA_RE = re.compile(
    r"\[SQA\] config .*?batch (?P<batch>[\d,]+) hashes / "
    r"(?P<secs>[\d.]+)s = (?P<rate>[\d,]+) H/s"
)


def _int(s: str) -> int:
    return int(s.replace(",", ""))


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def read_node_sync() -> dict:
    """Best-effort bitcoind sync state via bitcoin-cli. Never raises."""
    cli = "/home/hatch/workspace/bitcoin/bitcoin-28.0/bin/bitcoin-cli"
    datadir = "/home/hatch/workspace/bitcoin/data"
    try:
        r = subprocess.run(
            [cli, f"-datadir={datadir}", "getblockchaininfo"],
            capture_output=True, text=True, timeout=45,
        )
        if r.returncode != 0:
            return {"status": "unavailable", "detail": "rpc not ready"}
        d = json.loads(r.stdout)
        ibd = bool(d.get("initialblockdownload"))
        return {
            "status": "syncing" if ibd else "synced",
            "blocks": d.get("blocks"),
            "headers": d.get("headers"),
            "progress": d.get("verificationprogress"),
        }
    except FileNotFoundError:
        return {"status": "unavailable", "detail": "bitcoin-cli not found"}
    except Exception as exc:  # timeout, JSON error, etc.
        return {"status": "unavailable", "detail": str(exc)[:120]}


def parse_log(path: str) -> tuple[dict, float | None]:
    """Return (fields, log_mtime_epoch) parsed from the latest log lines."""
    fields: dict = {}
    try:
        mtime = os.path.getmtime(path)
    except OSError:
        return {}, None
    try:
        with open(path, "r", errors="replace") as fh:
            lines = fh.readlines()
    except OSError:
        return {}, mtime

    # v11 resets its counters to 0 when its pool worker restarts (mode
    # re-evaluation), so the very latest STATUS line can read 0 H/s / 0
    # hashes even though the same process hashed hundreds of millions just
    # before. Take the high-water mark for this run instead: the latest
    # STATUS line with hashes > 0, and the max best-bits seen. If no
    # nonzero line exists the miner genuinely just started -- report the
    # latest line as-is (0s), which is the honest ramp-up state.
    latest_any: dict = {}
    latest_nonzero: dict = {}
    best_bits_max: int | None = None
    mode_seen: str | None = None
    for line in lines:
        m = STATUS_RE.search(line)
        if not m:
            continue
        if m.group("mode"):
            mode_seen = m.group("mode")
        entry = {
            "hashrate_hs": _int(m.group("rate")),
            "hashes_this_run": _int(m.group("hashes")),
            "chunks": int(m.group("chunks")),
            "submitted": int(m.group("submitted")),
            "accepted": int(m.group("acc")),
            "rejected": int(m.group("rej")),
            "blocks": int(m.group("blocks")),
        }
        best = m.group("best")
        if best.isdigit():
            b = int(best)
            entry["best_bits"] = b
            best_bits_max = b if best_bits_max is None else max(best_bits_max, b)
        latest_any = entry
        if entry["hashes_this_run"] > 0:
            latest_nonzero = entry
    chosen = latest_nonzero or latest_any
    fields.update(chosen)
    fields["mode"] = mode_seen or "pool"
    if best_bits_max is not None:
        fields["best_bits"] = best_bits_max
    else:
        fields["best_bits"] = chosen.get("best_bits")
    fields["counters_reset"] = bool(latest_nonzero and not latest_any.get("hashes_this_run"))

    # Node sync info lives on the mode= STATUS lines, which are not always
    # the newest STATUS line -- scan back for the most recent one separately.
    for line in reversed(lines):
        nm = NODE_RE.search(line)
        if nm:
            fields["node_from_log"] = {
                "blocks": int(nm.group("blocks")),
                "headers": int(nm.group("headers")),
                "progress": float(nm.group("progress")),
            }
            break

    for line in reversed(lines):
        m = SQA_RE.search(line)
        if m:
            fields["last_batch_hashes"] = _int(m.group("batch"))
            fields["last_batch_secs"] = float(m.group("secs"))
            fields["last_batch_rate_hs"] = _int(m.group("rate"))
            break

    return fields, mtime


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--log", default=DEFAULT_LOG)
    ap.add_argument("--out", default=None)
    args = ap.parse_args()

    script_dir = os.path.dirname(os.path.abspath(__file__))
    repo_root = os.path.dirname(script_dir)
    out_path = args.out or os.path.join(repo_root, "public", "miner-status.json")

    now = datetime.now(timezone.utc)
    fields, mtime = parse_log(args.log)

    if mtime is None:
        payload: dict = {
            "status": "down",
            "miner": "v11",
            "mode": None,
            "pool": POOL,
            "coinbase": COINBASE,
            "hashrate_hs": None,
            "hashes_this_run": None,
            "chunks": None,
            "submitted": None,
            "accepted": None,
            "rejected": None,
            "blocks": None,
            "best_bits": None,
            "node": {"status": "unavailable"},
            "updated_at": _now_iso(),
            "detail": "miner log not found",
        }
    else:
        age = (now - datetime.fromtimestamp(mtime, timezone.utc)).total_seconds()
        stale = age > STALE_SECONDS
        node = read_node_sync()
        if "node_from_log" in fields and node.get("status") == "unavailable":
            node = {"status": "syncing", **fields["node_from_log"]}
        payload = {
            "status": "stale" if stale else "live",
            "miner": "v11",
            "mode": fields.get("mode", "pool"),
            "pool": POOL,
            "coinbase": COINBASE,
            "hashrate_hs": fields.get("hashrate_hs"),
            "hashes_this_run": fields.get("hashes_this_run"),
            "chunks": fields.get("chunks"),
            "submitted": fields.get("submitted"),
            "accepted": fields.get("accepted"),
            "rejected": fields.get("rejected"),
            "blocks": fields.get("blocks"),
            "best_bits": fields.get("best_bits"),
            "counters_reset": fields.get("counters_reset", False),
            "last_batch": (
                {
                    "hashes": fields["last_batch_hashes"],
                    "secs": fields["last_batch_secs"],
                    "rate_hs": fields["last_batch_rate_hs"],
                }
                if "last_batch_hashes" in fields
                else None
            ),
            "node": node,
            "updated_at": _now_iso(),
            "log_age_secs": int(age),
        }
        if stale:
            payload["detail"] = (
                f"miner log stale: last write {int(age)}s ago "
                f"(threshold {STALE_SECONDS}s)"
            )

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    tmp = out_path + ".tmp"
    with open(tmp, "w") as fh:
        json.dump(payload, fh, indent=2)
        fh.write("\n")
    os.replace(tmp, out_path)
    print(f"wrote {out_path}: status={payload['status']} "
          f"rate={payload.get('hashrate_hs')} best={payload.get('best_bits')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
