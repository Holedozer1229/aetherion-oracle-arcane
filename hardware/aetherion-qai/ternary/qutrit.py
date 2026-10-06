#!/usr/bin/env python3
"""
Qutrit simulator for the Sphinx-3 QCU (Quantum Control Unit).
A qutrit is a 3-level quantum system: |ψ⟩ = α|0⟩ + β|1⟩ + γ|2⟩.
Sphinx-3's ternary ISA speaks qutrit natively — 3 classical trits
mirror 3 quantum basis states with zero encoding overhead.

Gates:
  X  (shift):  X|j⟩ = |j+1 mod 3⟩
  Z  (phase):  Z|j⟩ = ω^j |j⟩,  ω = e^{2πi/3}
  H  (Fourier): H|j⟩ = (1/√3) Σ_k ω^{jk} |k⟩
Measurement of one qutrit -> 3 outcomes; Sphinx-3's BR3 branches on
all three in a single instruction. No binary processor can do this.
"""
import numpy as np

OMEGA = np.exp(2j * np.pi / 3)  # primitive 3rd root of unity

# Single-qutrit gates
X = np.array([[0, 0, 1],
              [1, 0, 0],
              [0, 1, 0]], dtype=complex)          # shift
Z = np.diag([1, OMEGA, OMEGA**2])                  # phase
H = np.array([[OMEGA**(j*k) for k in range(3)]
              for j in range(3)], dtype=complex) / np.sqrt(3)  # Fourier


class QutritRegister:
    """n-qutrit register. State vector of dimension 3^n."""

    def __init__(self, n: int):
        self.n = n
        self.dim = 3 ** n
        self.state = np.zeros(self.dim, dtype=complex)
        self.state[0] = 1.0  # |0...0⟩

    def _single_gate(self, gate: np.ndarray, target: int):
        """Apply single-qutrit gate to qutrit `target` (0 = least significant)."""
        ops = []
        for i in range(self.n - 1, -1, -1):
            ops.append(gate if i == target else np.eye(3, dtype=complex))
        full = ops[0]
        for op in ops[1:]:
            full = np.kron(full, op)
        self.state = full @ self.state

    def x(self, target: int):
        self._single_gate(X, target)

    def z(self, target: int):
        self._single_gate(Z, target)

    def h(self, target: int):
        self._single_gate(H, target)

    def probs(self, target: int) -> np.ndarray:
        """Measurement probabilities for qutrit `target`: [p0, p1, p2]."""
        p = np.zeros(3)
        for idx in range(self.dim):
            trit = (idx // (3 ** target)) % 3
            p[trit] += abs(self.state[idx]) ** 2
        return p

    def measure(self, target: int, rng: np.random.Generator) -> int:
        """Measure qutrit `target` -> 0, 1, or 2. Collapses the state."""
        p = self.probs(target)
        outcome = int(rng.choice(3, p=p / p.sum()))
        # collapse
        new = np.zeros_like(self.state)
        for idx in range(self.dim):
            if (idx // (3 ** target)) % 3 == outcome:
                new[idx] = self.state[idx]
        norm = np.linalg.norm(new)
        self.state = new / norm
        return outcome

    def bell_pair(self):
        """Maximally entangled two-qutrit state: (|00⟩ + |11⟩ + |22⟩)/√3."""
        assert self.n == 2
        self.state = np.zeros(9, dtype=complex)
        self.state[0] = self.state[4] = self.state[8] = 1 / np.sqrt(3)


if __name__ == '__main__':
    rng = np.random.default_rng(3)

    # H|0⟩ = (|0⟩ + |1⟩ + |2⟩)/√3 : uniform superposition
    q = QutritRegister(1)
    q.h(0)
    p = q.probs(0)
    assert np.allclose(p, [1/3, 1/3, 1/3]), p
    print("H|0> uniform: OK", np.round(p, 4))

    # X cycles |0> -> |1> -> |2> -> |0>
    q = QutritRegister(1)
    for expect in [1, 2, 0]:
        q.x(0)
        got = q.measure(0, rng)
        assert got == expect, (got, expect)
    print("X shift cycle: OK")

    # Bell pair: measuring qutrit 0 always equals qutrit 1
    for _ in range(20):
        q = QutritRegister(2)
        q.bell_pair()
        a = q.measure(0, rng)
        b = q.measure(1, rng)
        assert a == b, (a, b)
    print("Qutrit Bell pair correlations: OK (20/20)")

    # Z phase gate is unitary and order-3: Z^3 = I
    assert np.allclose(np.linalg.matrix_power(Z, 3), np.eye(3)), "Z^3 != I"
    assert np.allclose(H @ H.conj().T, np.eye(3)), "H not unitary"
    print("Gate unitarity: OK")
