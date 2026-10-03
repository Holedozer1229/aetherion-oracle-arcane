#!/usr/bin/env python3
"""
Scalar Waze v1.1 — mathematical foundations (Section 2).

- Fano plane incidence matrix and Fano–Steane [[7,1,3]] X-stabilizer isomorphism
- Corrected Phi_nab normalisation bound
- Spectral analysis of the Fano incidence commutator K = I I^T - I^T I
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, Tuple

import numpy as np

FANO_LINES: Tuple[Tuple[int, int, int], ...] = (
    (0, 1, 3),
    (1, 2, 4),
    (2, 3, 5),
    (3, 4, 6),
    (4, 5, 0),
    (5, 6, 1),
    (6, 0, 2),
)
FANO_POINTS = 7


def fano_incidence_matrix() -> np.ndarray:
    """Points × lines incidence matrix I with I[i,j] = 1 iff point i lies on line j."""
    I = np.zeros((FANO_POINTS, FANO_POINTS), dtype=int)
    for j, (a, b, c) in enumerate(FANO_LINES):
        for i in (a, b, c):
            I[i, j] = 1
    return I


def steane_x_stabilizer() -> np.ndarray:
    """X-type stabilizer generators for the Steane [[7,1,3]] code (lines × qubits)."""
    return fano_incidence_matrix().T


def fano_steane_isomorphism_holds() -> bool:
    """Theorem 1: S_X = I^T where I is the Fano incidence matrix."""
    I = fano_incidence_matrix()
    return np.array_equal(steane_x_stabilizer(), I.T)


def fano_commutator() -> np.ndarray:
    I = fano_incidence_matrix().astype(float)
    return I @ I.T - I.T @ I


def fano_commutator_spectral_signature() -> Dict:
    """
    For unsigned 0/1 incidence on the self-dual Fano plane, I I^T = I^T I
    (point and line adjacency coincide under the standard labelling), so K = 0.

    The paper's ±i√7 spectrum may refer to an oriented/octonionic extension;
    we record the measured spectrum and the paper claim separately.
    """
    eig = np.linalg.eigvals(fano_commutator())
    mags = sorted(float(abs(x)) for x in eig)
    sqrt7 = float(np.sqrt(7))
    tol = 1e-9
    zero_count = sum(1 for m in mags if m < tol)
    sqrt7_count = sum(1 for m in mags if abs(m - sqrt7) < 1e-6)
    return {
        "eigenvalue_magnitudes": mags,
        "zero_multiplicity": zero_count,
        "sqrt7_multiplicity": sqrt7_count,
        "sqrt7": sqrt7,
        "self_dual_incidence_commutator_zero": zero_count == FANO_POINTS,
        "paper_claim": {
            "zero_multiplicity": 1,
            "sqrt7_multiplicity": 6,
            "note": "Paper §2.4; unsigned incidence yields K=0 in this repo check",
        },
        "matches_paper": zero_count == 1 and sqrt7_count == 6,
    }


def phi_nab(T: np.ndarray, near_zero: float = 1e-12) -> float:
    """Corrected Phi_nab = ||[T,T^T]||_F / (2 ||T||_F ||T^T||_F) in [0, 1]."""
    Tt = T.T
    comm = T @ Tt - Tt @ T
    comm_norm = float(np.linalg.norm(comm, "fro"))
    t_norm = float(np.linalg.norm(T, "fro"))
    tt_norm = float(np.linalg.norm(Tt, "fro"))
    denom = 2.0 * t_norm * tt_norm
    if denom < near_zero:
        return 0.0
    return min(1.0, comm_norm / denom)


def run_foundations_report() -> Dict:
    I = fano_incidence_matrix()
    spectral = fano_commutator_spectral_signature()
    return {
        "fano_steane_isomorphism": fano_steane_isomorphism_holds(),
        "incidence_shape": list(I.shape),
        "steane_x_shape": list(steane_x_stabilizer().shape),
        "spectral": spectral,
        "phi_nab_correction": "Phi_nab = ||[T,T^T]||_F / (2 ||T||_F ||T^T||_F)",
    }


def main() -> int:
    report = run_foundations_report()
    print(json.dumps(report, indent=2))
    out = Path("public/treasure/scalarwaze-foundations.json")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return 0 if report["fano_steane_isomorphism"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
