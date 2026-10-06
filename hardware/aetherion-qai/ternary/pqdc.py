#!/usr/bin/env python3
"""
PQDC: The Personal Quantum Data Center
======================================
Your own quantum data center. Desk-side. Yours.

Hardware (concept):
  Blade:    12-qutrit trapped-ion QPU + Sphinx-3 QCU + photonic interconnect
  Chassis:  4-blade tower, aerogel thermal envelope, optical link fabric
  Terminal: Aetherion One handheld — the trust anchor

Software:
  Jobs:     WEIGH ceremonies, Bell tests, qutrit programs
  Scheduler: TDM-based — every job displaces to (blade, time_axis);
             the 3 time axes are the scheduling dimensions
  Ledger:   every job sealed; batch seal chains the data center's day
  Verify:   the handheld checks any batch -> VERIFIED

This emulator stands up a 3-blade PQDC, schedules 9 quantum jobs
across blades x time axes, seals each, batches them, and verifies
the batch on the emulated handheld.
"""
import sys
import hashlib
import json
sys.path.insert(0, '.')
import numpy as np
from qutrit import QutritRegister
from anubis import Anubis, VERDICTS
from device_emu import make_seal, AetherionOne, seal_to_qr, GENESIS


class Blade:
    """One PQDC blade: 12-qutrit QPU + Sphinx-3 QCU."""

    def __init__(self, blade_id: int, seed: int):
        self.id = blade_id
        self.rng = np.random.default_rng(seed)
        self.jobs_done = 0

    def run_weigh(self, heart: str) -> dict:
        a = Anubis(seed=self.rng.integers(1e9))
        r = a.ceremony(heart)
        self.jobs_done += 1
        return {"type": "WEIGH", "heart": heart, "verdict": r["verdict"],
                "meaning": r["meaning"], "qpu_seal": r["seal"][:16]}

    def run_bell_test(self, trials: int = 50) -> dict:
        corr = 0
        for _ in range(trials):
            q = QutritRegister(2)
            q.bell_pair()
            if q.measure(0, self.rng) == q.measure(1, self.rng):
                corr += 1
        self.jobs_done += 1
        return {"type": "BELL_TEST", "trials": trials,
                "correlations": corr,
                "fidelity": round(corr / trials, 4)}


class PQDC:
    """The personal quantum data center."""

    def __init__(self, n_blades: int = 3, seed: int = 99):
        self.blades = [Blade(i, seed + i * 7919) for i in range(n_blades)]
        self.time_axes = 3  # TDM: the scheduling dimensions
        self.job_log: list[dict] = []
        self.batch_seal: dict | None = None

    def submit(self, jobs: list[dict]) -> list[dict]:
        """TDM scheduler: job j -> (blade j % B, time_axis j % 3)."""
        results = []
        prev_seal = GENESIS
        for j, job in enumerate(jobs):
            blade = self.blades[j % len(self.blades)]
            axis = j % self.time_axes
            if job["type"] == "WEIGH":
                out = blade.run_weigh(job["heart"])
            elif job["type"] == "BELL_TEST":
                out = blade.run_bell_test(job.get("trials", 50))
            else:
                raise ValueError(job["type"])
            rec = {"job_id": j, "blade": blade.id, "time_axis": axis,
                   "theta_disp": (axis + 1) * 1000 + j, **out}
            # seal the job result
            full_seal = make_seal(
                prev_seal,
                hashlib.sha256(b"pqdc-blade-v1").hexdigest(),
                {"job_id": j, "blade": blade.id, "axis": axis},
                out, label=f"PQDC job {j} ({out['type']})")
            rec["seal"] = full_seal["seal"]
            prev_seal = full_seal["seal"]
            self.job_log.append(rec)
            results.append(rec)
            print(f"  job {j}: blade {blade.id}, time-axis {axis} -> "
                  f"{out['type']} {out.get('heart', '')} "
                  f"verdict={out.get('verdict', '-')}")
        return results

    def seal_batch(self) -> dict:
        """Chain the day's jobs into one batch seal."""
        prev = GENESIS
        batch_inputs = {"n_jobs": len(self.job_log)}
        batch_outputs = {"job_seals": [r["seal"] for r in self.job_log]}
        self.batch_seal = make_seal(
            prev, hashlib.sha256(b"pqdc-batch-v1").hexdigest(),
            batch_inputs, batch_outputs,
            label=f"PQDC batch: {len(self.job_log)} quantum jobs")
        return self.batch_seal


def demo():
    print("=== PQDC: personal quantum data center ===")
    print("  standing up 3 blades (12-qutrit trapped-ion each)...")
    pqdc = PQDC(n_blades=3)

    jobs = [
        {"type": "WEIGH", "heart": "uniform"},
        {"type": "WEIGH", "heart": "heavy"},
        {"type": "WEIGH", "heart": "light"},
        {"type": "BELL_TEST", "trials": 60},
        {"type": "WEIGH", "heart": "uniform"},
        {"type": "BELL_TEST", "trials": 60},
        {"type": "WEIGH", "heart": "heavy"},
        {"type": "WEIGH", "heart": "light"},
        {"type": "BELL_TEST", "trials": 60},
    ]
    print(f"  submitting {len(jobs)} quantum jobs...")
    results = pqdc.submit(jobs)

    # verdicts check out
    verdicts = {r["heart"]: r["verdict"] for r in results
                if r["type"] == "WEIGH"}
    assert verdicts == {"uniform": 0, "heavy": 1, "light": -1}, verdicts
    # Bell fidelity must be 1.0 (perfect correlations)
    for r in results:
        if r["type"] == "BELL_TEST":
            assert r["fidelity"] == 1.0, r

    batch = pqdc.seal_batch()
    print(f"  batch sealed: {batch['seal'][:32]}...")

    # the handheld verifies the batch
    print("  verifying on Aetherion One...")
    dev = AetherionOne()
    dev.scan(seal_to_qr(batch))
    ok = dev.verify()
    dev.display(ok, f"PQDC batch: {len(jobs)} quantum jobs across "
                    f"{len(pqdc.blades)} blades, 3 time axes.\n"
                    f"All weighings correct, all Bell fidelities 1.0.")
    assert ok

    total = sum(b.jobs_done for b in pqdc.blades)
    print(f"  blades ran {total} jobs. PQDC day complete: VERIFIED.")


if __name__ == '__main__':
    demo()
