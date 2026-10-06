#!/usr/bin/env python3
"""
CADUCEUS PQDC: the twin-serpent personal quantum data center.
=============================================================
Serpent 1 — SPHINX-3 QCU: ternary classical control, AI training, seals.
Serpent 2 — ANUBIS QPU:   qutrit quantum processing (WEIGH, Bell).
The staff — the SEAL CHAIN binding them.
The wings — AETHERION ONE, carrying it all in your pocket.

The ultimate AI fusion, demonstrated end to end:
  TRAIN (at home, on the PQDC) -> QUANTIZE to trits -> SEAL the run
  -> VERIFY (in your pocket, on Aetherion One)
  -> RUN inference on the ternary core.

Tonight's demo: a tiny MLP learns 3 classes (three blobs — of course),
its weights are ternarized {-1,0,+1}, inference runs in pure trit
arithmetic (no floats — maps 1:1 onto the verified RTL ops), and the
whole training run is sealed and verified on the emulated handheld.
"""
import sys
import hashlib
sys.path.insert(0, '.')
import numpy as np
from device_emu import make_seal, AetherionOne, seal_to_qr, GENESIS


def make_blobs(n=300, seed=3):
    """Three Gaussian blobs in 2D. Three classes."""
    rng = np.random.default_rng(seed)
    centers = [(-2, -2), (2, -2), (0, 2)]
    X, y = [], []
    for k, (cx, cy) in enumerate(centers):
        pts = rng.normal(loc=(cx, cy), scale=0.8, size=(n // 3, 2))
        X.append(pts)
        y += [k] * (n // 3)
    return np.vstack(X), np.array(y)


class TinyMLP:
    """2 -> 8 -> 3 MLP, numpy. Trains at home."""

    def __init__(self, seed=7):
        rng = np.random.default_rng(seed)
        self.W1 = rng.normal(0, 0.5, (2, 8))
        self.b1 = np.zeros(8)
        self.W2 = rng.normal(0, 0.5, (8, 3))
        self.b2 = np.zeros(3)

    def forward(self, X):
        z1 = X @ self.W1 + self.b1
        a1 = np.tanh(z1)
        z2 = a1 @ self.W2 + self.b2
        e = np.exp(z2 - z2.max(axis=1, keepdims=True))
        return e / e.sum(axis=1, keepdims=True), (X, z1, a1, z2)

    def train(self, X, y, epochs=300, lr=0.1):
        n = len(X)
        seals = []
        prev = GENESIS
        for ep in range(epochs):
            p, (X_, z1, a1, z2) = self.forward(X)
            # cross-entropy gradient
            dz2 = p
            dz2[np.arange(n), y] -= 1
            dz2 /= n
            dW2 = a1.T @ dz2
            db2 = dz2.sum(axis=0)
            da1 = dz2 @ self.W2.T
            dz1 = da1 * (1 - np.tanh(z1) ** 2)
            dW1 = X_.T @ dz1
            db1 = dz1.sum(axis=0)
            self.W1 -= lr * dW1; self.b1 -= lr * db1
            self.W2 -= lr * dW2; self.b2 -= lr * db2
            if ep % 50 == 0 or ep == epochs - 1:
                wh = hashlib.sha256(
                    self.W1.tobytes() + self.W2.tobytes()).hexdigest()
                s = make_seal(prev, hashlib.sha256(b"caduceus-mlp-v1").hexdigest(),
                              {"epoch": ep}, {"weight_hash": wh[:16]},
                              label=f"Caduceus training epoch {ep}")
                seals.append(s)
                prev = s["seal"]
        return seals

    def accuracy(self, X, y):
        p, _ = self.forward(X)
        return (p.argmax(axis=1) == y).mean()


def ternarize(W: np.ndarray) -> np.ndarray:
    """Quantize weights to trits {-1, 0, +1}."""
    t = 0.5 * W.std()
    return np.where(W > t, 1, np.where(W < -t, -1, 0))


def trit_sign(x):
    return 1 if x > 0 else (-1 if x < 0 else 0)


def ternary_inference(x: np.ndarray, W1q, b1q, W2q, b2q) -> int:
    """Forward pass in PURE trit arithmetic. No floats.
    Maps 1:1 onto Sphinx-3 TADD/TMUL/TNEG + sign activation."""
    # quantize input to trits (coarse, honest: the core sees trits)
    xt = [trit_sign(v) for v in x]
    # hidden: h_j = sign(sum_i xt_i * W1q_ij + b1q_j)
    h = []
    for j in range(W1q.shape[1]):
        s = int(b1q[j])
        for i in range(len(xt)):
            s += xt[i] * int(W1q[i, j])   # trit * trit -> trit; TADD folds
        h.append(trit_sign(s))
    # output: o_k = sum_j h_j * W2q_jk + b2q_k (no activation; argmax)
    o = []
    for k in range(W2q.shape[1]):
        s = int(b2q[k])
        for j in range(len(h)):
            s += h[j] * int(W2q[j, k])
        o.append(s)
    return int(np.argmax(o))


def demo():
    print("=== CADUCEUS PQDC: train at home, verify in your pocket ===")
    X, y = make_blobs()
    print(f"  dataset: {len(X)} points, 3 classes")

    # 1. TRAIN at home
    net = TinyMLP()
    seals = net.train(X, y)
    acc = net.accuracy(X, y)
    print(f"  trained {300} epochs: float accuracy {acc:.1%}")
    assert acc > 0.95

    # 2. QUANTIZE to trits (the AI fusion: ternary-native weights)
    W1q = ternarize(net.W1); b1q = ternarize(net.b1)
    W2q = ternarize(net.W2); b2q = ternarize(net.b2)
    n_trit = (W1q != 0).sum() + (W2q != 0).sum()
    n_total = W1q.size + W2q.size
    print(f"  ternarized: {n_trit}/{n_total} nonzero trits "
          f"({(W1q == 0).sum() + (W2q == 0).sum()} pruned to zero)")

    # 3. RUN inference in pure trit arithmetic (the pocket core)
    correct = sum(ternary_inference(X[i], W1q, b1q, W2q, b2q) == y[i]
                  for i in range(len(X)))
    tacc = correct / len(X)
    print(f"  ternary-core inference accuracy: {tacc:.1%} (zero floats)")
    assert tacc > 0.85, tacc

    # 4. SEAL the training run (epoch chain + final quantized model)
    model_seal = make_seal(
        seals[-1]["seal"], hashlib.sha256(b"caduceus-mlp-v1").hexdigest(),
        {"epochs": 300, "dataset": "3-blobs-300"},
        {"summary": f"float acc {acc:.1%}, trit acc {tacc:.1%}",
         "w1q": W1q.tolist(), "w2q": W2q.tolist()},
        label="Caduceus training complete (ternary model)")

    # 5. VERIFY in your pocket
    dev = AetherionOne()
    dev.scan(seal_to_qr(model_seal))
    ok = dev.verify()
    dev.display(ok, f"Training: 300 epochs, 3 classes.\n"
                    f"Float accuracy {acc:.1%}, ternary accuracy {tacc:.1%}.\n"
                    f"Weights are trits — runs on Sphinx-3.")
    assert ok
    print("  TRAIN -> QUANTIZE -> SEAL -> VERIFY -> RUN: all green.")


if __name__ == '__main__':
    demo()
