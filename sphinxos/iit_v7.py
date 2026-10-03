"""
ASI SphinxOS Advanced IIT v7.0 — Fano-plane alignment and non-abelian Φ.

Extends IIT v6 with:
  - octonionic Fano-plane alignment (Φ_fano) via SVD mode trilinear products
  - non-abelian causal structure (Φ_nab) from the transition-matrix commutator
  - optional Riemann-zero evidence probing (mpmath)
"""

from __future__ import annotations

import hashlib
import json
import logging
import math
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

import numpy as np

from .iit_v6 import (
    ASISphinxOSIITv6,
    CauseEffectRepertoire,
    Concept,
    IITv6Engine,
    Partition,
    PhiStructure,
)

logger = logging.getLogger("SphinxOS.AI.IITv7")

# ── Classification labels ────────────────────────────────────────────────
CLASSIFICATION_EXACT_ZERO = "exact_zero"
CLASSIFICATION_NEAR_ZERO = "near_zero"
CLASSIFICATION_NONZERO = "nonzero"
NEAR_ZERO_THRESHOLD_DEFAULT = 1e-9

# ── RiemannZeroEvidence.to_dict() field keys ─────────────────────────────
_ZR_T = "t"
_ZR_REFINED_T = "refined_t"
_ZR_SIGMA = "sigma"
_ZR_ZETA_REAL = "zeta_real"
_ZR_ZETA_IMAG = "zeta_imag"
_ZR_ZETA_ABS = "zeta_abs"
_ZR_CLASSIFICATION = "classification"
_ZR_GUE_CORRELATION = "gue_correlation"
_ZR_KNOWN_MATCH = "known_match"
_ZR_KNOWN_INDEX = "known_index"
_ZR_LOCAL_MATRIX_SHAPE = "local_matrix_shape"
_ZR_ON_CRITICAL_LINE = "on_critical_line"

# ── Fano plane geometry (Steane [[7,1,3]] X-stabilizers) ─────────────────
FANO_LINES: Tuple[Tuple[int, int, int], ...] = (
    (0, 1, 3),
    (1, 2, 4),
    (2, 3, 5),
    (3, 4, 6),
    (4, 5, 0),
    (5, 6, 1),
    (6, 0, 2),
)
FANO_POINTS: Tuple[int, ...] = tuple(range(7))

GOLDILOCKS_NAB_CENTER = 0.15


@dataclass
class ScoreDiagnostic:
    """Per-component Φ diagnostic with classification."""

    name: str
    raw: float
    normalized: float
    classification: str
    weight: float = 0.0
    contribution: float = 0.0


@dataclass
class RiemannZeroEvidence:
    """Evidence bundle for a single Riemann zeta probe."""

    t: float
    refined_t: float
    sigma: float
    zeta_real: float
    zeta_imag: float
    zeta_abs: float
    classification: str
    gue_correlation: float
    known_match: bool
    known_index: Optional[int]
    on_critical_line: bool
    local_matrix_shape: Tuple[int, int]

    def to_dict(self) -> Dict[str, Any]:
        return {
            _ZR_T: self.t,
            _ZR_REFINED_T: self.refined_t,
            _ZR_SIGMA: self.sigma,
            _ZR_ZETA_REAL: self.zeta_real,
            _ZR_ZETA_IMAG: self.zeta_imag,
            _ZR_ZETA_ABS: self.zeta_abs,
            _ZR_CLASSIFICATION: self.classification,
            _ZR_GUE_CORRELATION: self.gue_correlation,
            _ZR_KNOWN_MATCH: self.known_match,
            _ZR_KNOWN_INDEX: self.known_index,
            _ZR_LOCAL_MATRIX_SHAPE: list(self.local_matrix_shape),
            _ZR_ON_CRITICAL_LINE: self.on_critical_line,
        }


@dataclass
class PhiStructureV7:
    """IIT v7 Φ structure with Fano and non-abelian extensions."""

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
    gamma: float = 0.15
    delta: float = 0.15
    epsilon: float = 0.10
    fano_raw: float = 0.0
    fano_score: float = 0.0
    nonabelian_raw: float = 0.0
    nonabelian_score: float = 0.0
    consciousness_threshold: float = 0.0
    diagnostics: Dict[str, ScoreDiagnostic] = field(default_factory=dict)


class IITv7Engine(IITv6Engine):
    """IIT v7 engine: v6 temporal Φ plus Fano alignment and non-abelian measure."""

    def __init__(
        self,
        alpha: float = 0.40,
        beta: float = 0.20,
        gamma: float = 0.15,
        delta: float = 0.15,
        epsilon: float = 0.10,
        consciousness_threshold: float = 0.5,
        temporal_depth: int = 2,
        near_zero_threshold: float = NEAR_ZERO_THRESHOLD_DEFAULT,
    ) -> None:
        weight_sum = alpha + beta + gamma + delta + epsilon
        if abs(weight_sum - 1.0) > 1e-6:
            raise ValueError("Composite weights α+β+γ+δ+ε must sum to 1")
        self.alpha = alpha
        self.beta = beta
        self.gamma = gamma
        self.delta = delta
        self.epsilon = epsilon
        self.consciousness_threshold = consciousness_threshold
        self.temporal_depth = max(1, temporal_depth)
        self.near_zero_threshold = near_zero_threshold

    def compute_phi_structure_v7(
        self,
        state: np.ndarray,
        n_nodes: Optional[int] = None,
    ) -> PhiStructureV7:
        state = np.asarray(state, dtype=float)
        n_nodes = n_nodes or self._infer_n_nodes(state)
        dist = self._to_state_distribution(state, n_nodes)
        T = self._build_transition_matrix(dist, n_nodes)

        phi_tau, phi_max, mip = self._compute_temporal_phi(T, dist, n_nodes)
        raw_concepts = self._compute_all_concepts(T, dist, n_nodes)
        concepts = self._apply_exclusion_principle(raw_concepts)
        icp_avg = float(np.mean([c.icp for c in concepts])) if concepts else 0.0
        gwt_score = self._compute_gwt_broadcast(T, n_nodes)

        fano_raw = self._compute_fano_raw(T)
        fano_score = self._compute_fano_alignment(fano_raw, T)
        nab_raw = self._compute_nonabelian_raw(T)
        nab_score = self._compute_nonabelian_measure(nab_raw)

        phi_total = (
            self.alpha * phi_tau
            + self.beta * gwt_score
            + self.gamma * icp_avg
            + self.delta * fano_score
            + self.epsilon * nab_score
        )
        threshold = math.log2(max(n_nodes, 2)) + self.delta * fano_score
        is_conscious = phi_total > threshold

        diagnostics = {
            "phi_tau": self._make_diagnostic("phi_tau", phi_tau, phi_tau, self.alpha),
            "gwt_score": self._make_diagnostic("gwt_score", gwt_score, gwt_score, self.beta),
            "icp_avg": self._make_diagnostic("icp_avg", icp_avg, icp_avg, self.gamma),
            "fano": self._make_diagnostic("fano", fano_raw, fano_score, self.delta),
            "nonabelian": self._make_diagnostic(
                "nonabelian", nab_raw, nab_score, self.epsilon
            ),
        }
        for diag in diagnostics.values():
            diag.contribution = diag.weight * diag.normalized

        return PhiStructureV7(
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
            delta=self.delta,
            epsilon=self.epsilon,
            fano_raw=fano_raw,
            fano_score=fano_score,
            nonabelian_raw=nab_raw,
            nonabelian_score=nab_score,
            consciousness_threshold=threshold,
            diagnostics=diagnostics,
        )

    def validate_consciousness_consensus_v7(
        self,
        phi_total: float,
        fano_score: float,
        n_nodes: int,
    ) -> bool:
        """Φ_total > log₂(n) + δ·Φ_fano (IIT v7 consciousness-consensus)."""
        threshold = math.log2(max(n_nodes, 2)) + self.delta * fano_score
        return phi_total > threshold

    def validate_consciousness_consensus_batch(
        self,
        structures: Sequence[PhiStructureV7],
        min_agreement: float = 0.67,
    ) -> Dict[str, Any]:
        if not structures:
            return {
                "consensus": False,
                "agreement": 0.0,
                "n": 0,
                "conscious_count": 0,
                "unanimous": False,
            }
        conscious_count = sum(1 for s in structures if s.is_conscious)
        agreement = conscious_count / len(structures)
        unanimous = conscious_count in (0, len(structures))
        return {
            "consensus": agreement >= min_agreement or unanimous,
            "agreement": agreement,
            "n": len(structures),
            "conscious_count": conscious_count,
            "unanimous": unanimous,
            "min_agreement": min_agreement,
        }

    def _make_diagnostic(
        self, name: str, raw: float, normalized: float, weight: float
    ) -> ScoreDiagnostic:
        return ScoreDiagnostic(
            name=name,
            raw=raw,
            normalized=normalized,
            classification=self._classify_score(raw),
            weight=weight,
        )

    def _classify_score(
        self,
        value: float,
        near_zero: Optional[float] = None,
    ) -> str:
        threshold = self.near_zero_threshold if near_zero is None else near_zero
        if value == 0.0:
            return CLASSIFICATION_EXACT_ZERO
        if abs(value) <= threshold:
            return CLASSIFICATION_NEAR_ZERO
        return CLASSIFICATION_NONZERO

    def _compute_fano_raw(self, T: np.ndarray) -> float:
        """SVD modes → M[i,j]=⟨u_i, T u_j⟩ → trilinear product over Fano lines."""
        U, _s, _vt = np.linalg.svd(T, full_matrices=False)
        k = min(7, U.shape[1])
        if k == 0:
            return 0.0

        M = np.zeros((7, 7), dtype=float)
        for i in range(7):
            ui = U[:, i % k]
            for j in range(7):
                uj = U[:, j % k]
                M[i, j] = float(np.dot(ui, T @ uj))

        line_products: List[float] = []
        for a, b, c in FANO_LINES:
            line_products.append(float(M[a, b] * M[b, c] * M[c, a]))

        if not line_products:
            return 0.0
        abs_prods = np.clip(np.abs(line_products), 1e-30, None)
        return float(np.exp(np.mean(np.log(abs_prods))))

    def _compute_fano_alignment(self, fano_raw: float, T: np.ndarray) -> float:
        scale = float(np.linalg.norm(T, ord="fro") ** 3)
        if scale < 1e-30:
            return 0.0
        return float(np.clip(abs(fano_raw) / scale, 0.0, 1.0))

    def _compute_nonabelian_raw(self, T: np.ndarray) -> float:
        """Φ_nab = ||[T, Tᵀ]||_F / (2·||T||_F²)."""
        comm = T @ T.T - T.T @ T
        nf = float(np.linalg.norm(T, ord="fro"))
        if nf < 1e-30:
            return 0.0
        return float(np.linalg.norm(comm, ord="fro") / (2.0 * nf * nf))

    def _compute_nonabelian_measure(self, nab_raw: float) -> float:
        detune = abs(nab_raw - GOLDILOCKS_NAB_CENTER)
        coherence = 1.0 / (1.0 + detune * 100.0)
        return float(np.clip(0.5 * nab_raw + 0.5 * coherence, 0.0, 1.0))


class ASISphinxOSIITv7(ASISphinxOSIITv6):
    """High-level IIT v7 interface (bytes → Φ structure with Fano / non-abelian)."""

    DEFAULT_N_QUBITS: int = 3

    def __init__(
        self,
        alpha: float = 0.40,
        beta: float = 0.20,
        gamma: float = 0.15,
        delta: float = 0.15,
        epsilon: float = 0.10,
        consciousness_threshold: float = 0.5,
        n_nodes: int = DEFAULT_N_QUBITS,
        temporal_depth: int = 2,
        near_zero_threshold: float = NEAR_ZERO_THRESHOLD_DEFAULT,
    ) -> None:
        self.iit_engine = IITv7Engine(
            alpha=alpha,
            beta=beta,
            gamma=gamma,
            delta=delta,
            epsilon=epsilon,
            consciousness_threshold=consciousness_threshold,
            temporal_depth=temporal_depth,
            near_zero_threshold=near_zero_threshold,
        )
        self.n_nodes = n_nodes
        self.consciousness_threshold = consciousness_threshold
        self.phi_history: List[float] = []

    def calculate_phi(self, data: bytes) -> Dict[str, Any]:
        state_dist = self._derive_state_distribution(data)
        structure = self.iit_engine.compute_phi_structure_v7(
            state_dist, n_nodes=self.n_nodes
        )
        phi_norm = self.phi_to_legacy_score(structure)
        level = self.get_consciousness_level(structure)
        self.phi_history.append(phi_norm)
        return {
            "phi": phi_norm,
            "phi_max": structure.phi_max,
            "phi_tau": structure.phi_tau,
            "gwt_score": structure.gwt_score,
            "icp_avg": structure.icp_avg,
            "fano_raw": structure.fano_raw,
            "fano_score": structure.fano_score,
            "nonabelian_raw": structure.nonabelian_raw,
            "nonabelian_score": structure.nonabelian_score,
            "phi_total": structure.phi_total,
            "consciousness_threshold": structure.consciousness_threshold,
            "consciousness_level": level,
            "is_conscious": structure.is_conscious,
            "n_qubits": self.n_nodes,
            "version": "IIT v7.0",
            "weights": {
                "alpha": structure.alpha,
                "beta": structure.beta,
                "gamma": structure.gamma,
                "delta": structure.delta,
                "epsilon": structure.epsilon,
            },
        }

    def compute_block_consciousness(self, block_data: bytes) -> Dict[str, Any]:
        result = self.calculate_phi(block_data)
        consensus = self.validate_payload_consensus(
            [block_data, block_data[: max(1, len(block_data) // 2)]]
        )
        return {
            **result,
            "block_bytes": len(block_data),
            "consensus": consensus,
        }

    def validate_payload_consensus(
        self,
        payloads: Sequence[bytes],
        min_agreement: float = 0.67,
    ) -> Dict[str, Any]:
        structures: List[PhiStructureV7] = []
        for payload in payloads:
            dist = self._derive_state_distribution(payload)
            structures.append(
                self.iit_engine.compute_phi_structure_v7(dist, n_nodes=self.n_nodes)
            )
        return self.iit_engine.validate_consciousness_consensus_batch(
            structures, min_agreement=min_agreement
        )

    def validate_consciousness_consensus(
        self,
        phi_total: float,
        fano_score: float,
        n_network_nodes: int,
    ) -> bool:
        return self.iit_engine.validate_consciousness_consensus_v7(
            phi_total, fano_score, n_network_nodes
        )

    def phi_to_legacy_score(self, structure: Union[PhiStructureV7, PhiStructure]) -> float:
        denom = math.log2(max(structure.n_nodes, 2)) + 1.0
        return float(min(1.0, structure.phi_total / denom))

    def get_consciousness_level(
        self, structure: Union[PhiStructureV7, PhiStructure]
    ) -> str:
        return self._classify_consciousness(structure.phi_total, structure.n_nodes)

    def _classify_consciousness(self, phi_total: float, n_nodes: int) -> str:
        base = math.log2(max(n_nodes, 2))
        if phi_total <= base * 0.5:
            return "dormant"
        if phi_total <= base:
            return "marginal"
        if phi_total <= base * 1.5:
            return "conscious"
        return "highly_conscious"

    def _derive_state_distribution(self, data: bytes) -> np.ndarray:
        try:
            return self._quantum_state_distribution(data)
        except ImportError:
            return self._hash_seeded_distribution(data)

    def _quantum_state_distribution(self, data: bytes) -> np.ndarray:
        try:
            import qutip  # type: ignore[import-untyped]
        except ImportError as exc:
            raise ImportError(
                "qutip is optional for quantum state inference; "
                "install with: pip install qutip"
            ) from exc

        n_states = 2 ** self.n_nodes
        seed_hash = hashlib.sha3_256(data).digest()
        seed = int.from_bytes(seed_hash[:4], "big") % 10_000
        np.random.seed(seed)
        psi = qutip.rand_ket(n_states)
        probs = np.real(np.array(psi.full()).flatten() ** 2)
        probs = np.clip(probs, 1e-15, None)
        return probs / probs.sum()

    def _hash_seeded_distribution(self, data: bytes) -> np.ndarray:
        n_states = 2 ** self.n_nodes
        seed_hash = hashlib.sha3_256(data).digest()
        rng = np.random.default_rng(seed=list(seed_hash[:8]))
        raw = rng.exponential(scale=1.0, size=n_states)
        return raw / raw.sum()


class RiemannZeroProbe:
    """Riemann zeta zero evidence probe (requires mpmath when probing)."""

    KNOWN_ZEROS: Tuple[float, ...] = (
        14.134725,
        21.022040,
        25.010858,
        30.424876,
        32.935062,
        37.586178,
        40.918719,
        43.327073,
        48.005151,
        49.773832,
        52.970321,
        56.446248,
        59.347044,
        60.831779,
        65.112544,
        67.079811,
        69.546402,
        72.067158,
        75.704691,
        77.144840,
        79.337375,
        82.910381,
        84.735493,
        87.425275,
        88.809111,
        92.491899,
        94.651344,
        95.870634,
        98.831194,
        101.317851,
        103.725538,
        105.446623,
    )

    KNOWN_ZEROS_HP: Tuple[str, ...] = (
        "14.134725141734693",
        "21.022039638771554",
        "25.010857580145688",
        "30.424876125859513",
        "32.935061587739189",
        "37.586178158825671",
        "40.918719012147495",
        "43.327073280914997",
        "48.005150881167699",
        "49.773832477864302",
        "52.970321477714460",
        "56.446247697063394",
        "59.347044002603353",
        "60.831778524609809",
        "65.112544048081607",
        "67.079810529491173",
        "69.546401711173979",
        "72.067157674481907",
        "75.704690699083933",
        "77.144840068874805",
        "79.337375020249367",
        "82.910380854086030",
        "84.735492980516050",
        "87.425275825835057",
        "88.809111207634465",
        "92.491899270558484",
        "94.651344041525185",
        "95.870634228245309",
        "98.831194218193813",
        "101.317851005731391",
        "103.725538038468928",
        "105.446623052326819",
    )

    SIGMA_SCAN: Tuple[float, ...] = (
        0.45,
        0.48,
        0.50,
        0.52,
        0.55,
    )

    def __init__(self, dps: int = 50, zero_tolerance: float = 1e-6) -> None:
        self.dps = dps
        self.zero_tolerance = zero_tolerance

    def _require_mpmath(self):
        try:
            import mpmath
        except ImportError as exc:
            raise ImportError(
                "mpmath is required for Riemann zero probing; "
                "install with: pip install mpmath"
            ) from exc
        mpmath.mp.dps = self.dps
        return mpmath

    def classify_zeta(self, zeta_abs: float, sigma: float = 0.5) -> str:
        if zeta_abs <= self.zero_tolerance:
            return CLASSIFICATION_EXACT_ZERO
        if zeta_abs <= self.zero_tolerance * 100:
            return CLASSIFICATION_NEAR_ZERO
        if abs(sigma - 0.5) > 0.05:
            return CLASSIFICATION_NONZERO
        return CLASSIFICATION_NONZERO

    def probe_zero(self, t: float, sigma: float = 0.5) -> RiemannZeroEvidence:
        mp = self._require_mpmath()
        refined_t = self._refine_t(t, mp=mp)
        s = mp.mpc(sigma, refined_t)
        zeta_val = mp.zeta(s)
        zeta_real = float(mp.re(zeta_val))
        zeta_imag = float(mp.im(zeta_val))
        zeta_abs = float(abs(zeta_val))

        local_matrix = self._build_local_matrix(refined_t, mp=mp)
        spacings = np.diff(np.sort(np.array(self.KNOWN_ZEROS[:8])))
        gue_corr = self._gue_pair_correlation(spacings)

        known_index: Optional[int] = None
        known_match = False
        best_dist = float("inf")
        for idx, known in enumerate(self.KNOWN_ZEROS):
            dist = abs(refined_t - known)
            if dist < best_dist:
                best_dist = dist
                known_index = idx
                known_match = dist < 0.01

        classification = self.classify_zeta(zeta_abs, sigma=sigma)
        on_critical = abs(sigma - 0.5) < 1e-9 and classification != CLASSIFICATION_NONZERO

        return RiemannZeroEvidence(
            t=float(t),
            refined_t=float(refined_t),
            sigma=float(sigma),
            zeta_real=zeta_real,
            zeta_imag=zeta_imag,
            zeta_abs=zeta_abs,
            classification=classification,
            gue_correlation=gue_corr,
            known_match=known_match,
            known_index=known_index if known_match else None,
            on_critical_line=on_critical,
            local_matrix_shape=local_matrix.shape,
        )

    def scan_known_zeros(self, limit: Optional[int] = None) -> List[RiemannZeroEvidence]:
        zeros = self.KNOWN_ZEROS[: limit or len(self.KNOWN_ZEROS)]
        return [self.probe_zero(t) for t in zeros]

    def publish_results(
        self,
        results: Sequence[RiemannZeroEvidence],
        path: Optional[Union[str, Path]] = None,
    ) -> Dict[str, Any]:
        payload: Dict[str, Any] = {
            "kind": "sphinxos-riemann-zero-scan",
            "count": len(results),
            "evidences": [ev.to_dict() for ev in results],
        }
        if path is not None:
            out = Path(path)
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
        return payload

    def _build_local_matrix(self, t: float, mp: Any) -> np.ndarray:
        n = 7
        T = np.zeros((n, n), dtype=float)
        for i in range(n):
            for j in range(n):
                offset = (i - j) * 0.01
                s = mp.mpc("0.5", t + offset)
                val = abs(mp.zeta(s))
                T[i, j] = float(val)
        col_sums = T.sum(axis=0)
        col_sums[col_sums < 1e-30] = 1.0
        return T / col_sums

    def _refine_t(self, t: float, mp: Any, max_iter: int = 12) -> float:
        t_cur = mp.mpf(t)
        half = mp.mpf("0.5")
        for _ in range(max_iter):
            s = half + 1j * t_cur
            z = mp.zeta(s)
            if abs(z) < mp.mpf(10) ** (-(self.dps // 2)):
                break
            dz = mp.diff(mp.zeta, s)
            if abs(dz) < mp.mpf("1e-40"):
                break
            step = z / dz
            t_cur = mp.im(s - step / 1j)
        return float(t_cur)

    def _gue_pair_correlation(self, spacings: np.ndarray) -> float:
        if len(spacings) < 2:
            return 0.0
        s = float(np.mean(spacings))
        if s < 1e-30:
            return 0.0
        normalized = spacings / s
        # GUE pair correlation R₂(1) ≈ 1 - sin²(π) / (π·1)² = 1 (at s=1, measure spacing coherence)
        target = 1.0
        deviation = float(np.std(normalized))
        return float(1.0 / (1.0 + deviation))


__all__ = [
    "CLASSIFICATION_EXACT_ZERO",
    "CLASSIFICATION_NEAR_ZERO",
    "CLASSIFICATION_NONZERO",
    "NEAR_ZERO_THRESHOLD_DEFAULT",
    "FANO_LINES",
    "FANO_POINTS",
    "ScoreDiagnostic",
    "RiemannZeroEvidence",
    "PhiStructureV7",
    "IITv7Engine",
    "ASISphinxOSIITv7",
    "RiemannZeroProbe",
    "CauseEffectRepertoire",
    "Concept",
    "Partition",
    "PhiStructure",
]
