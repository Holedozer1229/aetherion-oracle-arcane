"""
SphinxOS ASI layer — Integrated Information Theory engines.

IIT v6 provides temporal-depth Φ, ICP, and GWT broadcast scores.
IIT v7 extends v6 with octonionic Fano-plane alignment (Φ_fano) and
non-abelian causal structure (Φ_nab).
"""

from .iit_v6 import (
    ASISphinxOSIITv6,
    IITv6Engine,
    PhiStructure,
)
from .iit_v7 import (
    ASISphinxOSIITv7,
    IITv7Engine,
    PhiStructureV7,
    RiemannZeroEvidence,
    RiemannZeroProbe,
    ScoreDiagnostic,
    FANO_LINES,
    FANO_POINTS,
)

__all__ = [
    "ASISphinxOSIITv6",
    "ASISphinxOSIITv7",
    "IITv6Engine",
    "IITv7Engine",
    "PhiStructure",
    "PhiStructureV7",
    "RiemannZeroEvidence",
    "RiemannZeroProbe",
    "ScoreDiagnostic",
    "FANO_LINES",
    "FANO_POINTS",
]
