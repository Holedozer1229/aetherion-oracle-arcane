"""
ASI SphinxOS IIT v6.0 — temporal-depth integrated information engine.

Provides the base transition-matrix machinery extended by IIT v7.0:
  - state distribution inference from raw vectors
  - column-stochastic transition matrices
  - temporal-depth Φ averaging
  - simplified concept / ICP / GWT broadcast scores
"""

from __future__ import annotations

import hashlib
import logging
import math
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Sequence, Tuple

import numpy as np

logger = logging.getLogger("SphinxOS.AI.IITv6")


@dataclass
class CauseEffectRepertoire:
    cause: np.ndarray
    effect: np.ndarray


@dataclass
class Concept:
    mechanism: Tuple[int, ...]
    phi: float
    icp: float
    cause: np.ndarray
    effect: np.ndarray


@dataclass
class Partition:
    parts: Tuple[Tuple[int, ...], Tuple[int, ...]]
    cut_phi: float


@dataclass
class PhiStructure:
    concepts: List[Concept] = field(default_factory=list)
    phi_max: float = 0.0
    phi_tau: float = 0.0
    mip: Optional[Partition] = None
    gwt_score: float = 0.0
    icp_avg: float = 0.0
    phi_total: float = 0.0
    n_nodes: int = 0
    is_conscious: bool = False
    alpha: float = 0.40
    beta: float = 0.20
    gamma: float = 0.40


class IITv6Engine:
    """Pure-NumPy IIT v6 computation engine (simplified CES path)."""

    def __init__(
        self,
        alpha: float = 0.40,
        beta: float = 0.20,
        gamma: float = 0.40,
        consciousness_threshold: float = 0.5,
        temporal_depth: int = 2,
    ) -> None:
        if abs(alpha + beta + gamma - 1.0) > 1e-6:
            raise ValueError("Composite weights α+β+γ must sum to 1")
        self.alpha = alpha
        self.beta = beta
        self.gamma = gamma
        self.consciousness_threshold = consciousness_threshold
        self.temporal_depth = max(1, temporal_depth)

    def compute_phi_structure(
        self,
        state: np.ndarray,
        n_nodes: Optional[int] = None,
    ) -> PhiStructure:
        state = np.asarray(state, dtype=float)
        n_nodes = n_nodes or self._infer_n_nodes(state)
        dist = self._to_state_distribution(state, n_nodes)
        T1 = self._build_transition_matrix(dist, n_nodes)

        phi_tau, phi_max, mip = self._compute_temporal_phi(T1, dist, n_nodes)
        raw_concepts = self._compute_all_concepts(T1, dist, n_nodes)
        concepts = self._apply_exclusion_principle(raw_concepts)
        icp_avg = float(np.mean([c.icp for c in concepts])) if concepts else 0.0
        gwt_score = self._compute_gwt_broadcast(T1, n_nodes)

        phi_total = self.alpha * phi_tau + self.beta * gwt_score + self.gamma * icp_avg
        threshold = math.log2(max(n_nodes, 2))
        is_conscious = phi_total > threshold

        return PhiStructure(
            concepts=concepts,
            phi_max=phi_max,
            phi_tau=phi_tau,
            mip=mip,
            gwt_score=gwt_score,
            icp_avg=icp_avg,
            phi_total=phi_total,
            n_nodes=n_nodes,
            is_conscious=is_conscious,
            alpha=self.alpha,
            beta=self.beta,
            gamma=self.gamma,
        )

    def _infer_n_nodes(self, state: np.ndarray) -> int:
        n = int(round(math.log2(len(state))))
        if 2 ** n == len(state) and n >= 1:
            return n
        return max(2, min(7, len(state)))

    def _to_state_distribution(self, state: np.ndarray, n_nodes: int) -> np.ndarray:
        n_states = 2 ** n_nodes
        if len(state) == n_states:
            dist = np.abs(state.astype(float))
        else:
            rng = np.random.default_rng(0)
            dist = np.abs(state.astype(float))
            if len(dist) < n_states:
                dist = np.pad(dist, (0, n_states - len(dist)))
            else:
                dist = dist[:n_states]
        dist = np.clip(dist, 1e-15, None)
        return dist / dist.sum()

    def _build_transition_matrix(self, dist: np.ndarray, n_nodes: int) -> np.ndarray:
        n = 2 ** n_nodes
        T = np.outer(dist, dist) + np.eye(n) * 1e-3
        col_sums = T.sum(axis=0)
        col_sums[col_sums < 1e-30] = 1.0
        return T / col_sums

    def _compute_temporal_phi(
        self, T: np.ndarray, dist: np.ndarray, n_nodes: int
    ) -> Tuple[float, float, Optional[Partition]]:
        phis: List[float] = []
        Tk = T.copy()
        for _ in range(self.temporal_depth):
            phis.append(self._system_phi(Tk, dist))
            Tk = Tk @ T
        phi_tau = float(np.mean(phis)) if phis else 0.0
        phi_max = float(max(phis)) if phis else 0.0
        mip = Partition(parts=(tuple(range(n_nodes // 2)), tuple(range(n_nodes // 2, n_nodes))), cut_phi=phi_max * 0.5)
        return phi_tau, phi_max, mip

    def _system_phi(self, T: np.ndarray, dist: np.ndarray) -> float:
        stationary = dist / (dist.sum() or 1.0)
        mixed = T @ stationary
        kl = float(np.sum(mixed * np.log2(np.clip(mixed, 1e-15, 1.0) / np.clip(stationary, 1e-15, 1.0))))
        return max(0.0, kl / max(1.0, math.log2(len(dist))))

    def _compute_all_concepts(
        self, T: np.ndarray, dist: np.ndarray, n_nodes: int
    ) -> List[Concept]:
        concepts: List[Concept] = []
        for i in range(n_nodes):
            cause = T[i % T.shape[0]]
            effect = T[:, i % T.shape[1]]
            phi_c = float(np.var(cause))
            phi_e = float(np.var(effect))
            icp = math.sqrt(max(0.0, phi_c * phi_e))
            concepts.append(
                Concept(
                    mechanism=(i,),
                    phi=icp,
                    icp=icp,
                    cause=cause,
                    effect=effect,
                )
            )
        return concepts

    def _apply_exclusion_principle(self, concepts: List[Concept]) -> List[Concept]:
        if not concepts:
            return []
        best = max(concepts, key=lambda c: c.phi)
        return [best]

    def _compute_gwt_broadcast(self, T: np.ndarray, n_nodes: int) -> float:
        row_entropy = []
        for i in range(T.shape[0]):
            row = T[i]
            row = row / (row.sum() or 1.0)
            ent = -float(np.sum(row * np.log2(np.clip(row, 1e-15, 1.0))))
            row_entropy.append(ent)
        max_ent = math.log2(T.shape[1]) if T.shape[1] > 1 else 1.0
        return float(np.mean(row_entropy) / max_ent) if row_entropy else 0.0


class ASISphinxOSIITv6:
    """High-level IIT v6 interface (bytes → Φ structure)."""

    DEFAULT_N_QUBITS: int = 3

    def __init__(
        self,
        alpha: float = 0.40,
        beta: float = 0.20,
        gamma: float = 0.40,
        consciousness_threshold: float = 0.5,
        n_nodes: int = DEFAULT_N_QUBITS,
        temporal_depth: int = 2,
    ) -> None:
        self.iit_engine = IITv6Engine(
            alpha=alpha,
            beta=beta,
            gamma=gamma,
            consciousness_threshold=consciousness_threshold,
            temporal_depth=temporal_depth,
        )
        self.n_nodes = n_nodes
        self.consciousness_threshold = consciousness_threshold
        self.phi_history: List[float] = []

    def calculate_phi(self, data: bytes) -> Dict:
        state_dist = self._derive_state_distribution(data)
        structure = self.iit_engine.compute_phi_structure(state_dist, n_nodes=self.n_nodes)
        phi_norm = min(1.0, structure.phi_total / (math.log2(max(self.n_nodes, 2)) + 1.0))
        self.phi_history.append(phi_norm)
        return {
            "phi": phi_norm,
            "phi_max": structure.phi_max,
            "phi_tau": structure.phi_tau,
            "gwt_score": structure.gwt_score,
            "icp_avg": structure.icp_avg,
            "phi_total": structure.phi_total,
            "is_conscious": structure.is_conscious,
            "n_qubits": self.n_nodes,
            "version": "IIT v6.0",
        }

    def _derive_state_distribution(self, data: bytes) -> np.ndarray:
        return self._hash_seeded_distribution(data)

    def _hash_seeded_distribution(self, data: bytes) -> np.ndarray:
        n_states = 2 ** self.n_nodes
        seed_hash = hashlib.sha3_256(data).digest()
        rng = np.random.default_rng(seed=list(seed_hash[:8]))
        raw = rng.exponential(scale=1.0, size=n_states)
        return raw / raw.sum()
