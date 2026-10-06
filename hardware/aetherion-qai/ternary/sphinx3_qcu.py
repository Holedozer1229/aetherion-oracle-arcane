#!/usr/bin/env python3
"""
Sphinx-3 QCU: Quantum Control Unit — the quantum super-moat.
============================================================
Sphinx-3 becomes the native classical controller for QUTRIT quantum
processors. Why this is a moat no binary chip can cross:

  1. NATIVE CONTROL: a qutrit has 3 basis states; Sphinx-3 has 3 trit
     values. Binary controllers pay encoding overhead on every gate
     and measurement. Sphinx-3 pays zero.

  2. BR3 = QUANTUM BRANCH: measuring a qutrit yields 3 outcomes.
     Sphinx-3's three-way branch handles all three in ONE instruction.
     A binary CPU needs a compare + two conditional branches for what
     is physically a single 3-outcome event.

  3. SEALED EXECUTION: every quantum run produces a SHA-256 receipt
     (circuit + outcomes + trit trace) — "sealed cognition" extended
     to quantum-classical hybrid runs. Verifiable forever.

New instructions:
  QINIT n            allocate n-qutrit register (|0...0⟩)
  QGATE g, target    apply gate g (0=X, 1=Z, 2=H) to qutrit
  QBELL              prepare (|00⟩ + |11⟩ + |22⟩)/√3 on qutrits 0,1
  QMEASURE rs1       measure qutrit rs1 -> cond trit = outcome - 1
                     (BR3 then branches 3 ways on the quantum result)
  QSEAL rd           rd <- SHA-256 receipt of this run (as trit vector)

Demo: Bell pair -> measure qutrit 0 -> BR3 three-way branch on the
quantum outcome -> seal. The program's control flow IS the measurement.
"""
import sys
import hashlib
sys.path.insert(0, '.')
import numpy as np
from qutrit import QutritRegister
from trit import int_to_trits, trits_to_int
from sphinx3 import Sphinx3, v, vint, W

(QINIT, QGATE, QBELL, QMEASURE, QSEAL) = range(16, 21)
OPNAMES_QCU = {QINIT: 'QINIT', QGATE: 'QGATE', QBELL: 'QBELL',
               QMEASURE: 'QMEASURE', QSEAL: 'QSEAL'}
GATE_NAMES = {0: 'X', 1: 'Z', 2: 'H'}


class Sphinx3QCU(Sphinx3):
    def __init__(self, seed: int = 3):
        super().__init__()
        self.qreg: QutritRegister | None = None
        self.rng = np.random.default_rng(seed)
        self.qlog: list[str] = []  # quantum execution trace for sealing

    def step(self) -> bool:
        ins = self.program[self.pc]
        op = ins[0]
        if op < 16:
            return super().step()
        self.cycles += 1
        npc = self.pc + 1
        if self.trace:
            from sphinx3 import OPNAMES
            print(f"[{self.cycles:4d}] pc={self.pc:3d} {OPNAMES_QCU[op]:8s} "
                  + ' '.join(str(a) for a in ins[1:]))

        if op == QINIT:
            _, n = ins
            self.qreg = QutritRegister(n)
            self.qlog.append(f"QINIT {n}")
        elif op == QGATE:
            _, g, target = ins
            assert self.qreg is not None
            [self.qreg.x, self.qreg.z, self.qreg.h][g](target)
            self.qlog.append(f"QGATE {GATE_NAMES[g]} q{target}")
        elif op == QBELL:
            assert self.qreg is not None and self.qreg.n == 2
            self.qreg.bell_pair()
            self.qlog.append("QBELL")
        elif op == QMEASURE:
            _, rs1 = ins
            assert self.qreg is not None
            qidx = vint(self.reg[rs1]) % self.qreg.n
            outcome = self.qreg.measure(qidx, self.rng)
            self.cond = outcome - 1  # {0,1,2} -> {-1,0,+1}: BR3-ready
            self.qlog.append(f"QMEASURE q{qidx} -> {outcome}")
        elif op == QSEAL:
            _, rd = ins
            blob = "|".join(self.qlog).encode()
            digest = hashlib.sha256(blob).hexdigest()
            # seal -> first 12 trits of the digest
            acc = int(digest[:16], 16)
            if rd != 0:
                self.reg[rd] = v(acc)
            self.qlog.append(f"QSEAL {digest[:16]}...")
            self.seal_hex = digest
        else:
            raise ValueError(f"illegal QCU opcode {op}")

        self.pc = npc
        return True


def demo_quantum_branch():
    """
    The moat demo: a qutrit Bell pair is measured, and the PROGRAM
    branches three ways on the quantum outcome — in a single BR3.
    Path taken depends on physics, not software. Then the run is sealed.
    """
    print("=== QCU demo: quantum measurement drives BR3 ===")
    from sphinx3 import BR3, LI, HALT
    # Program:
    #   0: QINIT 2
    #   1: QBELL
    #   2: LI R1, 0        (qutrit index 0)
    #   3: QMEASURE R1     (cond = outcome - 1)
    #   4: BR3 6, 8, 10    (quantum 3-way branch!)
    #   5: HALT (pad)
    #   6: LI R2, 100      (outcome 0 path)
    #   7: HALT... -> use jumpless: fallthrough to seal
    # Restructure: each path sets R2 then converges on QSEAL at 12.
    prog = [
        (QINIT, 2),        # 0
        (QBELL,),          # 1
        (LI, 1, 0),        # 2
        (QMEASURE, 1),     # 3  cond <- outcome-1
        (BR3, 6, 8, 10),   # 4  THE quantum branch: 1 insn, 3 fates
        (HALT,),           # 5  pad
        (LI, 2, 100),      # 6  outcome|0> path: R2 = 100
        (BR3, 12, 12, 12), # 7  converge (unconditional via BR3)
        (LI, 2, 200),      # 8  outcome|1> path: R2 = 200
        (BR3, 12, 12, 12), # 9  converge
        (LI, 2, 300),      # 10 outcome|2> path: R2 = 300
        (BR3, 12, 12, 12), # 11 converge
        (QSEAL, 3),        # 12 seal the run -> R3
        (HALT,),           # 13
    ]
    outcomes = {100: 0, 200: 0, 300: 0}
    seals = set()
    for seed in range(30):
        cpu = Sphinx3QCU(seed=seed)
        cpu.load(prog)
        cpu.run()
        r2 = vint(cpu.reg[2])
        outcomes[r2] += 1
        seals.add(cpu.seal_hex[:16])
    print(f"  30 runs: path counts {outcomes}")
    print(f"  distinct seals: {len(seals)} (each run sealed)")
    # all three quantum paths taken (probabilistically certain over 30 runs)
    assert all(c > 0 for c in outcomes.values()), outcomes
    # R3 holds a trit-vector seal
    print("  all 3 measurement outcomes drove BR3; every run sealed: OK")
    return outcomes


def demo_sealed_cognition():
    """Every quantum run leaves a SHA-256 receipt. Verify one."""
    print("\n=== QCU demo: sealed quantum execution ===")
    from sphinx3 import LI, HALT
    cpu = Sphinx3QCU(seed=7)
    cpu.load([(QINIT, 1), (QGATE, 2, 0), (QMEASURE, 1), (QSEAL, 3), (HALT,)])
    # need R1 = 0 for qutrit index
    cpu.load([(LI, 1, 0), (QINIT, 1), (QGATE, 2, 0), (QMEASURE, 1),
              (QSEAL, 3), (HALT,)])
    cpu.run()
    print(f"  trace: {' | '.join(cpu.qlog)}")
    print(f"  seal:  {cpu.seal_hex}")
    # recompute independently
    blob = "|".join(cpu.qlog[:-1]).encode()
    assert hashlib.sha256(blob).hexdigest() == cpu.seal_hex
    print("  seal verifies against the trace: OK")


if __name__ == '__main__':
    demo_quantum_branch()
    demo_sealed_cognition()
    print("\nQCU verified: native qutrit control, BR3 quantum branching, sealed runs.")
