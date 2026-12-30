"""Three-fold DLP core. Toy spectral signal and coordinate closure only."""
from dataclasses import dataclass
import math
from typing import Iterable, Sequence

@dataclass(frozen=True)
class Anchor:
    label: str
    coordinate_unit: str = "dimensionless"
    time_unit: str = "dimensionless"

@dataclass(frozen=True)
class SpectralComponent:
    frequency: float
    weight: float = 1.0
    phase: float = 0.0

@dataclass(frozen=True)
class ClosureReport:
    start: tuple[float, ...]
    end: tuple[float, ...]
    distance: float
    tolerance: float
    closed: bool
    status: str = "SIMULATED"
    note: str = "Coordinate closure in a toy path does not establish a closed timelike curve or physical displacement."

def spectral_signal(t: float, components: Iterable[SpectralComponent]) -> float:
    """Return bounded-by-input (not inherently normalized) cosine sum."""
    if not math.isfinite(t):
        raise ValueError("t must be finite")
    total = 0.0
    for c in components:
        if not all(math.isfinite(v) for v in (c.frequency, c.weight, c.phase)):
            raise ValueError("spectral parameters must be finite")
        total += c.weight * math.cos(c.frequency * t + c.phase)
    return total

def closure_report(start: Sequence[float], end: Sequence[float], tolerance: float = 1e-9) -> ClosureReport:
    """Check coordinate-vector closure, not causal/timelike closure."""
    a, b = tuple(map(float, start)), tuple(map(float, end))
    if not a or len(a) != len(b):
        raise ValueError("start and end must be non-empty vectors of equal length")
    if not all(math.isfinite(x) for x in a + b):
        raise ValueError("coordinates must be finite")
    if not math.isfinite(tolerance) or tolerance < 0:
        raise ValueError("tolerance must be finite and non-negative")
    d = math.sqrt(sum((x-y)**2 for x,y in zip(a,b)))
    return ClosureReport(a, b, d, tolerance, d <= tolerance)

def demo_components() -> tuple[SpectralComponent, ...]:
    """Toy frequencies inspired by zero-ordinate notation; no physical meaning assigned."""
    return (SpectralComponent(14.134725, .5), SpectralComponent(21.022040, .25, .4),
            SpectralComponent(25.010858, .125, .8))
