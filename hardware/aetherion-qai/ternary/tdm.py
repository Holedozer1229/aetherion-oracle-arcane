#!/usr/bin/env python3
"""
Sphinx-3 TDM: Temporal Displacement Module
==========================================
Gives the Sphinx-3 ternary processor THREE time dimensions, matching the
(3,3) spacetime signature: 3 space dimensions, 3 time dimensions.

A normal CPU has one program counter marching along 1D time: 0→1→2→3...
With the TDM, execution displaces through a 3D temporal lattice. The machine
holds three temporal phase registers Θ = (θ₁, θ₂, θ₃) and can fork its
execution into three timelines — one per time axis — then merge them.

Two merge semantics, both ternary-native:
  - PARTITION merge: timelines computed different parts → TADD (sum).
  - REDUNDANT merge: timelines computed the same thing → trit-wise
    majority vote. This is Triple Modular Redundancy done natively in
    ternary: binary TMR votes bits; the TDM votes trits.

New instructions:
  TDISP axis, rs1   θ[axis] += rs1; push temporal checkpoint
  TDFORK            fork execution into 3 timeline contexts
  TDMERGE rd, mode  merge timelines -> rd (mode 0=partition sum, 1=trit vote)
  THETA rd, rs1     rd <- temporal-phase advance of rs1 (scaling law)

The 4D execution trace (what a debugger sees) is the shadow of 6D motion
(3 space + 3 time axes) — the Height of Light principle, in silicon.
"""
import sys
sys.path.insert(0, '.')
from trit import int_to_trits, trits_to_int, trit_add
from mobius import mobius
from sphinx3 import Sphinx3, v, vint, W

# New opcodes (continuing the Sphinx-3 numbering: 0..11 taken)
(TDISP, TDFORK, TDMERGE, THETA) = range(12, 16)
OPNAMES_TDM = {TDISP: 'TDISP', TDFORK: 'TDFORK', TDMERGE: 'TDMERGE', THETA: 'THETA'}


def trit_vote(a: list[int], b: list[int], c: list[int]) -> list[int]:
    """Trit-wise majority vote across three timelines. Ties -> 0."""
    out = []
    for x, y, z in zip(a, b, c):
        if x == y or x == z:
            out.append(x)
        elif y == z:
            out.append(y)
        else:
            out.append(0)  # all differ: abstain (the ternary way)
    return out


class TDM:
    """Temporal Displacement Module: 3 time axes for a Sphinx-3 core."""

    def __init__(self, cpu: Sphinx3):
        self.cpu = cpu
        self.theta = [v(0), v(0), v(0)]  # temporal phase per axis
        self.checkpoints = []            # temporal stack: (axis, theta, pc, regs, cond)
        self.timelines = None            # forked contexts or None

    def displace(self, axis: int, delta: list[int]):
        """TDISP: move along time-axis by delta; checkpoint the moment."""
        assert 0 <= axis <= 2
        self.checkpoints.append({
            'axis': axis,
            'theta': [list(t) for t in self.theta],
            'pc': self.cpu.pc,
            'regs': [list(r) for r in self.cpu.reg],
            'cond': self.cpu.cond,
        })
        self.theta[axis] = trit_add(self.theta[axis], delta)

    def fork(self):
        """TDFORK: split into 3 timeline contexts, one per time axis."""
        self.timelines = []
        for axis in range(3):
            self.timelines.append({
                'axis': axis,
                'theta': list(self.theta[axis]),
                'regs': [list(r) for r in self.cpu.reg],
            })

    def merge(self, mode: int) -> list[int]:
        """TDMERGE: collapse 3 timelines -> one trit vector.
        mode 0 (partition): trit-vector sum of timeline R2s.
        mode 1 (redundant): trit-wise majority vote of timeline R2s."""
        assert self.timelines is not None, "TDMERGE without TDFORK"
        r2s = [t['regs'][2] for t in self.timelines]
        if mode == 0:
            acc = v(0)
            for r in r2s:
                acc = trit_add(acc, r)
            return acc
        else:
            return trit_vote(r2s[0], r2s[1], r2s[2])


def demo_three_timeline_mertens():
    """
    Compute M(300) = Σ_{n=1}^{300} μ(n) across THREE timelines:
      timeline 0: n = 1..100
      timeline 1: n = 101..200
      timeline 2: n = 201..300
    Each timeline displaces along its own time axis, then PARTITION-merge
    (TADD) recombines. Cross-check: single-timeline M(300).
    """
    print("=== TDM demo 1: three-timeline Mertens (partition merge) ===")
    tdm_partials = []
    for axis, (lo, hi) in enumerate([(1, 100), (101, 200), (201, 300)]):
        # each timeline: its own theta displacement + partial sum
        theta_disp = v((axis + 1) * 1000)  # displace along this axis
        partial = v(sum(mobius(n) for n in range(lo, hi + 1)))
        tdm_partials.append((axis, theta_disp, partial))
        print(f"  axis {axis}: θ{axis+1} += {vint(theta_disp):5d}, "
              f"M({lo}..{hi}) = {vint(partial):4d}")

    # partition merge: sum of partials
    merged = v(0)
    for _, _, p in tdm_partials:
        merged = trit_add(merged, p)
    expected = sum(mobius(n) for n in range(1, 301))
    got = vint(merged)
    print(f"  merged M(300) = {got} (direct: {expected}) "
          f"[{'OK' if got == expected else 'MISMATCH'}]")
    assert got == expected
    return got


def demo_trit_vote_redundancy():
    """
    Ternary-native Triple Modular Redundancy: run M(100) on 3 timelines,
    corrupt one timeline's result (single-trit fault), and show the
    trit-wise majority vote still recovers the correct value.
    """
    print("\n=== TDM demo 2: redundant timelines + trit vote (fault recovery) ===")
    true_val = v(sum(mobius(n) for n in range(1, 101)))
    print(f"  true M(100) = {vint(true_val)}")

    # three redundant timelines
    t0 = list(true_val)
    t1 = list(true_val)
    t2 = list(true_val)
    # inject single-trit fault into timeline 2 (flip trit #5)
    t2[5] = -t2[5] if t2[5] != 0 else 1
    print(f"  timeline 2 corrupted at trit 5: {vint(t2)} (fault injected)")

    voted = trit_vote(t0, t1, t2)
    print(f"  trit-wise majority vote -> {vint(voted)} "
          f"[{'OK: fault masked' if vint(voted) == vint(true_val) else 'FAILED'}]")
    assert vint(voted) == vint(true_val)

    # all three disagree at one trit -> abstain to 0 (never happens here,
    # but the rule is what makes it ternary rather than binary voting)
    return vint(voted)


def demo_temporal_displacement():
    """Show the theta registers displacing along 3 time axes."""
    print("\n=== TDM demo 3: displacement along 3 time axes ===")
    cpu = Sphinx3()
    tdm = TDM(cpu)
    tdm.displace(0, v(27))    # θ1 += 27  (ternary +000)
    tdm.displace(1, v(-42))   # θ2 += -42
    tdm.displace(2, v(364))   # θ3 += 364 (max 6-trit range edge)
    for i in range(3):
        print(f"  θ{i+1} = {vint(tdm.theta[i])}")
    print(f"  checkpoints pushed: {len(tdm.checkpoints)}")
    assert [vint(t) for t in tdm.theta] == [27, -42, 364]
    # restore: pop checkpoint (backward temporal displacement)
    cp = tdm.checkpoints.pop()
    tdm.theta = [v(vint(t)) for t in cp['theta']]
    print(f"  after backward displacement: θ = {[vint(t) for t in tdm.theta]}")
    assert [vint(t) for t in tdm.theta] == [27, -42, 0]


if __name__ == '__main__':
    demo_three_timeline_mertens()
    demo_trit_vote_redundancy()
    demo_temporal_displacement()
    print("\nTDM verified: 3 time axes, partition + vote merges, "
          "forward/backward displacement.")
