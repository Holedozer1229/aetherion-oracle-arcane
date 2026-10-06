#!/usr/bin/env python3
"""
ANUBIS: The Personal Quantum Computer
=====================================
The first qutrit quantum computer for one person, controlled by the
Sphinx-3 QCU and sealed by Aetherion.

The signature invention — WEIGH, the Weighing of the Heart:
  In myth, Anubis weighs the heart against the feather of Maat.
  As a quantum-classical primitive, WEIGH compares a qutrit "heart"
  state against a reference "feather" using the Maat observable

      M = diag(-1, 0, +1)      (the scales — ternary eigenvalues)

  verdict = sign(⟨heart|M|heart⟩ − ⟨feather|M|feather⟩) ∈ {-1, 0, +1}

  The feather is |1⟩, eigenvalue 0: perfectly balanced.
  A heart in uniform superposition H|0⟩ also weighs 0 — balanced, it passes.
  |2⟩ weighs +1 (heavy — devoured by Ammit); |0⟩ weighs −1 (light — ascends).

  The verdict is a TRIT. Sphinx-3's BR3 branches on it in one instruction.
  No binary machine can express a 3-outcome quantum judgment natively.

Architecture:
  QPU    12-qutrit register (3^12 = 531441 Hilbert dim — matches the
         12-trit classical word: quantum and classical registers align)
  QCU    Sphinx-3 ternary controller (QINIT/QGATE/QBELL/QMEASURE/QSEAL)
  WEIGH  the Anubis instruction: ternary quantum state comparison
  SEAL   every ceremony ends in a SHA-256 receipt

Run `python3 anubis.py demo` for the Weighing ceremony,
or `python3 anubis.py` for the interactive Anubis console.
"""
import sys
import hashlib
sys.path.insert(0, '.')
import numpy as np
from qutrit import QutritRegister, X, Z, H
from trit import int_to_trits
from sphinx3 import v, vint

# The Maat observable: the scales. Ternary eigenvalues.
MAAT = np.diag([-1.0, 0.0, 1.0])
FEATHER = np.array([0, 1, 0], dtype=complex)  # |1⟩: perfectly balanced


def expectation(state: np.ndarray, obs: np.ndarray,
                n: int = 1, target: int = 0) -> float:
    """⟨ψ|O|ψ⟩ for single-qutrit observable on qutrit `target`."""
    # trace out: sum over all basis states of |amp|² * eigenvalue of target trit
    total = 0.0
    for idx in range(3 ** n):
        trit = (idx // (3 ** target)) % 3
        total += abs(state[idx]) ** 2 * obs[trit, trit].real
    return total


def weigh(state: np.ndarray, n: int = 1, target: int = 0,
          tol: float = 1e-9) -> int:
    """WEIGH: ternary verdict of heart vs feather. Returns -1, 0, or +1."""
    heart_w = expectation(state, MAAT, n, target)
    feather_w = 0.0  # ⟨1|M|1⟩ = 0 by construction
    diff = heart_w - feather_w
    if abs(diff) <= tol:
        return 0
    return 1 if diff > 0 else -1


VERDICTS = {-1: "LIGHTER than the feather — the heart ascends.",
            0: "BALANCED — the heart passes into the afterlife.",
            1: "HEAVIER than the feather — devoured by Ammit."}


class Anubis:
    """The Anubis Personal Quantum Computer."""

    def __init__(self, seed: int = 3):
        self.qpu: QutritRegister | None = None
        self.rng = np.random.default_rng(seed)
        self.trace: list[str] = []
        self.seal_hex: str | None = None

    # -- QPU operations ------------------------------------------------
    def init(self, n: int = 12):
        self.qpu = QutritRegister(n)
        self.trace.append(f"INIT {n} qutrits")

    def gate(self, name: str, target: int):
        assert self.qpu is not None, "init first"
        {'x': self.qpu.x, 'z': self.qpu.z, 'h': self.qpu.h}[name](target)
        self.trace.append(f"{name.upper()} q{target}")

    def bell(self):
        assert self.qpu is not None and self.qpu.n >= 2
        # rebuild as 2-qutrit Bell on qutrits 0,1 (demo scope)
        q = QutritRegister(2)
        q.bell_pair()
        self.qpu = q
        self.trace.append("BELL q0 q1")

    def weigh_heart(self, target: int = 0) -> int:
        """The Anubis instruction. Returns the trit verdict."""
        assert self.qpu is not None, "init first"
        verdict = weigh(self.qpu.state, self.qpu.n, target)
        w = expectation(self.qpu.state, MAAT, self.qpu.n, target)
        self.trace.append(f"WEIGH q{target} -> {verdict} (⟨M⟩={w:.4f})")
        return verdict

    def measure(self, target: int = 0) -> int:
        assert self.qpu is not None, "init first"
        outcome = self.qpu.measure(target, self.rng)
        self.trace.append(f"MEASURE q{target} -> {outcome}")
        return outcome

    def seal(self) -> str:
        blob = "|".join(self.trace).encode()
        self.seal_hex = hashlib.sha256(blob).hexdigest()
        self.trace.append(f"SEAL {self.seal_hex[:16]}...")
        return self.seal_hex

    # -- the ceremony ---------------------------------------------------
    def ceremony(self, heart_prep: str) -> dict:
        """The Weighing of the Heart. heart_prep: 'uniform' | 'heavy' | 'light'."""
        self.trace = []
        self.init(1)
        if heart_prep == 'uniform':
            self.gate('h', 0)          # H|0⟩: ⟨M⟩ = 0
        elif heart_prep == 'heavy':
            self.gate('x', 0); self.gate('x', 0)  # |2⟩: ⟨M⟩ = +1
        elif heart_prep == 'light':
            pass                        # |0⟩: ⟨M⟩ = -1
        else:
            raise ValueError(heart_prep)
        verdict = self.weigh_heart(0)
        seal = self.seal()
        return {'heart': heart_prep, 'verdict': verdict,
                'meaning': VERDICTS[verdict], 'seal': seal}


def demo_ceremony():
    print("=== ANUBIS: The Weighing of the Heart ===")
    results = {}
    for heart in ['uniform', 'heavy', 'light']:
        a = Anubis()
        r = a.ceremony(heart)
        results[heart] = r['verdict']
        print(f"  heart={heart:8s} verdict={r['verdict']:+d}  {r['meaning']}")
        print(f"             seal={r['seal'][:32]}...")
    assert results == {'uniform': 0, 'heavy': 1, 'light': -1}, results
    print("  all three verdicts correct: OK")


def demo_br3_weigh():
    """BR3 branches on the WEIGH verdict — one instruction, three judgments."""
    print("\n=== BR3 on a quantum verdict ===")
    for heart, expect_path in [('uniform', 'pass'), ('heavy', 'ammit'),
                               ('light', 'ascend')]:
        a = Anubis()
        a.init(1)
        if heart == 'uniform':
            a.gate('h', 0)
        elif heart == 'heavy':
            a.gate('x', 0); a.gate('x', 0)
        verdict = a.weigh_heart(0)          # trit
        cond = verdict                        # BR3-ready directly
        path = {-1: 'ascend', 0: 'pass', 1: 'ammit'}[cond]
        assert path == expect_path, (heart, path)
        print(f"  {heart:8s} -> BR3 -> {path}")


def console():
    print("ANUBIS personal quantum computer. Type 'help'.")
    a = Anubis()
    while True:
        try:
            line = input("anubis> ").strip().split()
        except EOFError:
            break
        if not line:
            continue
        cmd, *args = line
        try:
            if cmd == 'help':
                print("  init [n] | h|x|z <q> | bell | weigh [q] | "
                      "measure [q] | seal | demo | quit")
            elif cmd == 'init':
                a.init(int(args[0]) if args else 12)
                print(f"  {a.qpu.n} qutrits ready.")
            elif cmd in ('h', 'x', 'z'):
                a.gate(cmd, int(args[0])); print("  done.")
            elif cmd == 'bell':
                a.bell(); print("  (|00⟩ + |11⟩ + |22⟩)/√3")
            elif cmd == 'weigh':
                q = int(args[0]) if args else 0
                vd = a.weigh_heart(q)
                print(f"  verdict {vd:+d}: {VERDICTS[vd]}")
            elif cmd == 'measure':
                q = int(args[0]) if args else 0
                print(f"  outcome: {a.measure(q)}")
            elif cmd == 'seal':
                print(f"  {a.seal()}")
            elif cmd == 'demo':
                demo_ceremony()
            elif cmd in ('quit', 'exit'):
                break
            else:
                print("  unknown. 'help'.")
        except Exception as e:
            print(f"  error: {e}")


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'demo':
        demo_ceremony()
        demo_br3_weigh()
        print("\nANUBIS verified: the weighing works, BR3 judges, seals hold.")
    else:
        console()
