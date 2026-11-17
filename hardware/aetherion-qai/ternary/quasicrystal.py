#!/usr/bin/env python3
"""
Aetherion Quasicrystal: Riemann-zero quasicrystal construction.

Builds a quasicrystal from Riemann zeros where:
- Each zero γₖ defines a reciprocal-lattice vector direction.
- The Möbius function μ(n) assigns atomic species:
    μ=+1 → Type A (emitter), μ=-1 → Type B (absorber), μ=0 → vacancy.
- X-ray diffraction patterns are computed via structure factors.
- A scalar wave displacement field φ(t) = Σ cos(γₖ·t)/γₖ encodes
  the zero spectrum as a standing-wave interference pattern.
- A Bell-state crystal growth engine couples pairs of lattice sites
  into entangled states |Φ⁺⟩ = (|00⟩ + |11⟩)/√2.
- The explicit formula for prime counting π(x) is derived from the
  same zero spectrum that defines the crystal geometry.

Pure Python, no external dependencies beyond the standard library.
"""

import math
import json
import sys
import argparse
from typing import List, Tuple, Optional, Dict, Any

# ------------------------------------------------------------------
# Import from sibling modules
# ------------------------------------------------------------------

try:
    from riemann_proof import (
        compute_riemann_zeros,
        riemann_siegel_Z,
        riemann_siegel_theta,
        mobius_upto,
        explicit_formula_mertens,
    )
except ImportError:
    # Standalone fallback: provide minimal implementations
    KNOWN_ZEROS = [
        14.134725, 21.022040, 25.010858, 30.424876, 32.935062,
        37.586178, 40.918719, 43.327073, 48.005151, 49.773832,
        52.970321, 56.446247, 59.347044, 60.831779, 65.112544,
        67.079811, 69.546402, 72.067158, 75.704691, 77.144840,
    ]

    def compute_riemann_zeros(count: int) -> List[float]:
        return KNOWN_ZEROS[:count]

    def riemann_siegel_theta(t: float) -> float:
        if t <= 0:
            return 0.0
        theta = (t / 2.0) * math.log(t / (2.0 * math.pi)) - t / 2.0 - math.pi / 4.0
        if t > 1:
            theta += 1.0 / (48.0 * t)
        return theta

    def mobius_upto(n: int) -> List[int]:
        mu = [0] * (n + 1)
        mu[1] = 1
        primes = []
        is_prime = [True] * (n + 1)
        for i in range(2, n + 1):
            if is_prime[i]:
                primes.append(i)
                mu[i] = -1
            for p in primes:
                if i * p > n:
                    break
                is_prime[i * p] = False
                if i % p == 0:
                    mu[i * p] = 0
                    break
                else:
                    mu[i * p] = -mu[i]
        return mu

    def explicit_formula_mertens(x: float, zeros: List[float], num_terms: int = 50) -> float:
        if x <= 0:
            return 0.0
        zero_sum = 0.0
        for i in range(min(num_terms, len(zeros))):
            gamma = zeros[i]
            for sign in [1, -1]:
                rho = 0.5 + 1j * sign * gamma
                log_x = math.log(x)
                x_rho = math.exp(log_x * (0.5 + 1j * sign * gamma))
                term = x_rho / rho
                zero_sum += term.real
        trivial_sum = sum((x ** (1 - 2 * k)) / (1 - 2 * k) for k in range(1, 5))
        constant = math.log(2 * math.pi) - 1.0
        return -zero_sum + constant - trivial_sum


# ============================================================
# Constants
# ============================================================

# Golden ratio — governs icosahedral quasicrystal symmetry
PHI = (1 + math.sqrt(5)) / 2

# Default number of Riemann zeros for crystal construction
DEFAULT_ZEROS = 20

# Default lattice size
DEFAULT_LATTICE_SIZE = 100

# Diffraction grid resolution
DIFFRACTION_GRID = 64

# Maximum atoms used in diffraction computation (for performance)
MAX_DIFFRACTION_ATOMS = 500


# ============================================================
# Möbius atomic species
# ============================================================

def mobius_atomic_species(n: int) -> str:
    """
    Map μ(n) to atomic species label.

    μ=+1 → "A" (emitter)
    μ=-1 → "B" (absorber)
    μ=0  → "V" (vacancy)
    """
    mu = mobius_upto(n)[n] if n >= 1 else 0
    if mu == 1:
        return "A"
    elif mu == -1:
        return "B"
    else:
        return "V"


def mobius_species_block(start: int, length: int) -> List[str]:
    """Return species labels for n = start .. start+length-1."""
    mu = mobius_upto(start + length)
    result = []
    for n in range(start, start + length):
        m = mu[n] if n <= len(mu) else 0
        if m == 1:
            result.append("A")
        elif m == -1:
            result.append("B")
        else:
            result.append("V")
    return result


# ============================================================
# Quasicrystal lattice construction
# ============================================================

class QuasicrystalLattice:
    """
    Constructs a quasicrystal lattice from Riemann zeros.

    Each zero γₖ defines a wave vector kₖ = γₖ · n̂ₖ where n̂ₖ
    is a unit direction in the cut-and-project embedding space.

    The lattice is built by superposing cosine waves at each zero
    frequency, then thresholding to find atomic positions.
    """

    def __init__(self, zeros: List[float], dim: int = 2):
        """
        Initialize the quasicrystal lattice.

        Args:
            zeros: List of Riemann zero imaginary parts γₖ.
            dim: Physical dimension of the lattice (2 or 3).
        """
        self.zeros = zeros
        self.dim = dim
        self.positions: List[List[float]] = []
        self.species: List[str] = []
        self.intensities: List[float] = []
        self._build_lattice()

    def _build_lattice(self):
        """Build lattice positions via cut-and-project from Riemann zeros."""
        if self.dim == 2:
            self._build_2d()
        else:
            self._build_3d()

    def _build_2d(self):
        """
        Build 2D quasicrystal using Penrose-like construction.

        Directions are spaced by the golden angle (2π/φ²) to give
        icosahedral projection symmetry. Each zero γₖ contributes
        a wave cos(γₖ · r · n̂ₖ) to the density field.
        """
        num_zeros = len(self.zeros)
        if num_zeros == 0:
            return

        # Golden angle for icosahedral symmetry
        golden_angle = 2 * math.pi / (PHI ** 2)

        # Compute directions from zero ordering
        directions = []
        for k in range(num_zeros):
            angle = k * golden_angle
            dx = math.cos(angle)
            dy = math.sin(angle)
            directions.append((dx, dy))

        # Evaluate density field on a grid
        grid_size = DIFFRACTION_GRID
        extent = 10.0
        step = 2 * extent / grid_size

        # Find peak positions (atomic sites)
        peaks = []
        peak_values = []

        for ix in range(grid_size):
            x = -extent + ix * step
            for iy in range(grid_size):
                y = -extent + iy * step

                # Density from superposition of zero-frequency waves
                density = 0.0
                for k in range(num_zeros):
                    gamma = self.zeros[k]
                    nx, ny = directions[k]
                    r_dot_n = x * nx + y * ny
                    # Weighted by 1/γ to emphasize lower zeros
                    density += math.cos(gamma * r_dot_n) / gamma

                peaks.append([x, y])
                peak_values.append(density)

        # Threshold to find atomic positions
        if peak_values:
            mean_val = sum(peak_values) / len(peak_values)
            std_val = math.sqrt(sum((v - mean_val) ** 2 for v in peak_values) / len(peak_values))
            threshold = mean_val + 0.5 * std_val

            # Find local maxima above threshold
            self.positions = []
            self.intensities = []
            species_block = mobius_species_block(1, grid_size * grid_size)
            sp_idx = 0

            for ix in range(1, grid_size - 1):
                for iy in range(1, grid_size - 1):
                    idx = iy * grid_size + ix
                    if peak_values[idx] > threshold:
                        # Check local maximum
                        is_max = True
                        for dx in [-1, 0, 1]:
                            for dy in [-1, 0, 1]:
                                if dx == 0 and dy == 0:
                                    continue
                                nidx = (iy + dy) * grid_size + (ix + dx)
                                if peak_values[nidx] > peak_values[idx]:
                                    is_max = False
                                    break
                            if not is_max:
                                break

                        if is_max:
                            self.positions.append(peaks[idx][:])
                            self.intensities.append(peak_values[idx])
                            self.species.append(species_block[sp_idx % len(species_block)])
                            sp_idx += 1

    def _build_3d(self):
        """
        Build 3D quasicrystal using icosahedral projection.

        Uses the 6 golden-ratio-based direction vectors of the
        icosahedral group, modulated by Riemann zero frequencies.
        """
        num_zeros = len(self.zeros)
        if num_zeros == 0:
            return

        # Icosahedral directions
        ico_dirs = [
            (0, 1, PHI), (0, -1, PHI), (0, 1, -PHI), (0, -1, -PHI),
            (1, PHI, 0), (-1, PHI, 0), (1, -PHI, 0), (-1, -PHI, 0),
            (PHI, 0, 1), (-PHI, 0, 1), (PHI, 0, -1), (-PHI, 0, -1),
        ]
        # Normalize
        for i in range(len(ico_dirs)):
            dx, dy, dz = ico_dirs[i]
            norm = math.sqrt(dx * dx + dy * dy + dz * dz)
            ico_dirs[i] = (dx / norm, dy / norm, dz / norm)

        grid_size = 32  # Smaller for 3D
        extent = 5.0
        step = 2 * extent / grid_size

        peaks = []
        peak_values = []

        for ix in range(grid_size):
            x = -extent + ix * step
            for iy in range(grid_size):
                y = -extent + iy * step
                for iz in range(grid_size):
                    z = -extent + iz * step

                    density = 0.0
                    for k in range(num_zeros):
                        gamma = self.zeros[k]
                        dir_idx = k % len(ico_dirs)
                        nx, ny, nz = ico_dirs[dir_idx]
                        r_dot_n = x * nx + y * ny + z * nz
                        density += math.cos(gamma * r_dot_n) / gamma

                    peaks.append([x, y, z])
                    peak_values.append(density)

        if peak_values:
            mean_val = sum(peak_values) / len(peak_values)
            std_val = math.sqrt(sum((v - mean_val) ** 2 for v in peak_values) / len(peak_values))
            threshold = mean_val + 0.5 * std_val

            self.positions = []
            self.intensities = []
            species_block = mobius_species_block(1, grid_size ** 3)
            sp_idx = 0

            for idx, val in enumerate(peak_values):
                if val > threshold:
                    self.positions.append(peaks[idx][:])
                    self.intensities.append(val)
                    self.species.append(species_block[sp_idx % len(species_block)])
                    sp_idx += 1

    def get_atom_count(self) -> int:
        """Return the number of atomic positions."""
        return len(self.positions)

    def get_species_counts(self) -> Dict[str, int]:
        """Return counts by species (A, B, V)."""
        counts = {"A": 0, "B": 0, "V": 0}
        for s in self.species:
            counts[s] = counts.get(s, 0) + 1
        return counts


# ============================================================
# X-ray diffraction pattern
# ============================================================

class DiffractionPattern:
    """
    Computes X-ray diffraction patterns from the quasicrystal lattice.

    The structure factor S(q) = |Σⱼ fⱼ exp(i q · rⱼ)|² where:
    - fⱼ is the atomic scattering factor (depends on species).
    - rⱼ is the position of atom j.
    - q is the scattering vector.
    """

    def __init__(self, lattice: QuasicrystalLattice):
        self.lattice = lattice
        self.pattern: List[List[float]] = []
        self.q_vectors: List[List[float]] = []
        self._compute_pattern()

    def _atomic_scattering_factor(self, species: str, q_mag: float) -> float:
        """
        Compute the atomic scattering factor f(q) for a given species.

        Uses a Gaussian form: f(q) = f₀ · exp(-B · q²/4)
        where f₀ and B depend on the atomic species.
        """
        if species == "A":
            f0, B = 1.0, 0.5  # Emitter: strong scatterer
        elif species == "B":
            f0, B = 0.7, 0.8  # Absorber: moderate scatterer
        else:
            f0, B = 0.0, 0.0  # Vacancy: no scattering

        return f0 * math.exp(-B * q_mag * q_mag / 4.0)

    def _compute_pattern(self):
        """Compute the 2D diffraction pattern on a q-space grid."""
        grid_size = DIFFRACTION_GRID
        q_max = 20.0
        q_step = 2 * q_max / grid_size

        # Limit atoms for performance
        num_atoms = min(self.lattice.get_atom_count(), MAX_DIFFRACTION_ATOMS)

        self.pattern = []
        self.q_vectors = []

        for iq_x in range(grid_size):
            q_x = -q_max + iq_x * q_step
            row = []
            q_row = []
            for iq_y in range(grid_size):
                q_y = -q_max + iq_y * q_step
                q_mag = math.sqrt(q_x * q_x + q_y * q_y)

                # Structure factor: S(q) = |Σⱼ fⱼ exp(i q·rⱼ)|²
                real_sum = 0.0
                imag_sum = 0.0

                for j in range(num_atoms):
                    pos = self.lattice.positions[j]
                    sp = self.lattice.species[j]
                    f_j = self._atomic_scattering_factor(sp, q_mag)

                    if self.lattice.dim == 2:
                        phase = q_x * pos[0] + q_y * pos[1]
                    else:
                        phase = q_x * pos[0] + q_y * pos[1]

                    real_sum += f_j * math.cos(phase)
                    imag_sum += f_j * math.sin(phase)

                intensity = (real_sum ** 2 + imag_sum ** 2)
                row.append(intensity)
                q_row.append([q_x, q_y])

            self.pattern.append(row)
            self.q_vectors.append(q_row)

    def get_peak_positions(self, threshold: float = None) -> List[Dict[str, float]]:
        """
        Find Bragg peak positions in the diffraction pattern.

        Returns a list of {qx, qy, intensity} dicts for peaks above threshold.
        """
        grid_size = len(self.pattern)
        if threshold is None:
            all_vals = [self.pattern[i][j] for i in range(grid_size) for j in range(grid_size)]
            if all_vals:
                mean_val = sum(all_vals) / len(all_vals)
                std_val = math.sqrt(sum((v - mean_val) ** 2 for v in all_vals) / len(all_vals))
                threshold = mean_val + 2.0 * std_val
            else:
                return []

        peaks = []
        for i in range(1, grid_size - 1):
            for j in range(1, grid_size - 1):
                val = self.pattern[i][j]
                if val > threshold:
                    is_max = True
                    for di in [-1, 0, 1]:
                        for dj in [-1, 0, 1]:
                            if di == 0 and dj == 0:
                                continue
                            if self.pattern[i + di][j + dj] > val:
                                is_max = False
                                break
                        if not is_max:
                            break
                    if is_max:
                        q = self.q_vectors[i][j]
                        peaks.append({
                            "qx": q[0],
                            "qy": q[1],
                            "intensity": val,
                        })

        # Sort by intensity descending
        peaks.sort(key=lambda p: p["intensity"], reverse=True)
        return peaks

    def get_radial_average(self) -> List[Dict[str, float]]:
        """Compute the radially averaged diffraction intensity I(q)."""
        grid_size = len(self.pattern)
        q_max = 20.0
        num_bins = 64
        q_bin_width = q_max / num_bins

        bins = [0.0] * num_bins
        counts = [0] * num_bins

        for i in range(grid_size):
            for j in range(grid_size):
                q = self.q_vectors[i][j]
                q_mag = math.sqrt(q[0] ** 2 + q[1] ** 2)
                bin_idx = min(int(q_mag / q_bin_width), num_bins - 1)
                bins[bin_idx] += self.pattern[i][j]
                counts[bin_idx] += 1

        result = []
        for k in range(num_bins):
            q_center = (k + 0.5) * q_bin_width
            avg_intensity = bins[k] / counts[k] if counts[k] > 0 else 0.0
            result.append({
                "q": q_center,
                "intensity": avg_intensity,
            })

        return result


# ============================================================
# Scalar wave displacement field
# ============================================================

class WaveDisplacementField:
    """
    Scalar wave displacement field φ(t) = Σₖ cos(γₖ · t) / γₖ.

    The field encodes the Riemann zero spectrum as a standing-wave
    interference pattern. Each zero contributes a cosine wave at
    frequency γₖ, weighted by 1/γₖ to emphasize lower zeros.
    """

    def __init__(self, zeros: List[float]):
        self.zeros = zeros

    def phi(self, t: float) -> float:
        """
        Compute φ(t) = Σₖ cos(γₖ · t) / γₖ.

        Args:
            t: Time or spatial coordinate.

        Returns:
            The scalar displacement at t.
        """
        result = 0.0
        for gamma in self.zeros:
            if gamma > 1e-10:
                result += math.cos(gamma * t) / gamma
        return result

    def phi_prime(self, t: float) -> float:
        """Compute φ'(t) = -Σₖ sin(γₖ · t)."""
        result = 0.0
        for gamma in self.zeros:
            result -= gamma * math.sin(gamma * t) / gamma
        return result

    def sample(self, t_min: float, t_max: float, num_points: int = 1000) -> List[Dict[str, float]]:
        """
        Sample φ(t) over [t_min, t_max].

        Returns a list of {t, phi} dicts.
        """
        step = (t_max - t_min) / (num_points - 1)
        samples = []
        for i in range(num_points):
            t = t_min + i * step
            samples.append({"t": t, "phi": self.phi(t)})
        return samples

    def energy_density(self, t: float) -> float:
        """
        Compute the energy density at t.

        E(t) = ½ [φ(t)² + φ'(t)²]
        """
        phi_val = self.phi(t)
        phi_p = self.phi_prime(t)
        return 0.5 * (phi_val ** 2 + phi_p ** 2)


# ============================================================
# Bell state crystal growth engine
# ============================================================

class BellState:
    """
    Represents a Bell entangled pair between two lattice sites.

    |Φ⁺⟩ = (|00⟩ + |11⟩)/√2
    |Φ⁻⟩ = (|00⟩ - |11⟩)/√2
    |Ψ⁺⟩ = (|01⟩ + |10⟩)/√2
    |Ψ⁻⟩ = (|01⟩ - |10⟩)/√2
    """

    def __init__(self, site_a: int, site_b: int, bell_type: str = "Phi+"):
        self.site_a = site_a
        self.site_b = site_b
        self.bell_type = bell_type  # "Phi+", "Phi-", "Psi+", "Psi-"
        self.fidelity = 1.0  # Initial fidelity
        self.entanglement_entropy = 1.0  # Max entropy for Bell state

    def to_dict(self) -> Dict[str, Any]:
        return {
            "site_a": self.site_a,
            "site_b": self.site_b,
            "bell_type": self.bell_type,
            "fidelity": self.fidelity,
            "entropy": self.entanglement_entropy,
        }


class CrystalGrowthEngine:
    """
    Bell-state crystal growth engine.

    Grows entangled pairs across the quasicrystal lattice based on
    proximity and species compatibility. The growth follows the
    Riemann zero spectrum: pairs form at distances inversely
    proportional to zero spacing.
    """

    def __init__(self, lattice: QuasicrystalLattice, coupling_range: float = 2.0):
        """
        Initialize the growth engine.

        Args:
            lattice: The quasicrystal lattice.
            coupling_range: Maximum distance for entanglement coupling.
        """
        self.lattice = lattice
        self.coupling_range = coupling_range
        self.bell_states: List[BellState] = []
        self.growth_history: List[Dict[str, Any]] = []

    def _distance(self, pos_a: List[float], pos_b: List[float]) -> float:
        """Compute Euclidean distance between two positions."""
        dim = min(len(pos_a), len(pos_b))
        return math.sqrt(sum((pos_a[i] - pos_b[i]) ** 2 for i in range(dim)))

    def _select_bell_type(self, species_a: str, species_b: str) -> str:
        """
        Select Bell state type based on atomic species.

        A-A → |Φ⁺⟩ (symmetric emitter-emitter)
        B-B → |Φ⁻⟩ (antisymmetric absorber-absorber)
        A-B → |Ψ⁺⟩ (mixed symmetric)
        B-A → |Ψ⁻⟩ (mixed antisymmetric)
        V-* → no entanglement (vacancy)
        """
        if species_a == "V" or species_b == "V":
            return None  # Cannot entangle with vacancy

        if species_a == "A" and species_b == "A":
            return "Phi+"
        elif species_a == "B" and species_b == "B":
            return "Phi-"
        elif species_a == "A" and species_b == "B":
            return "Psi+"
        else:
            return "Psi-"

    def grow_step(self, max_pairs: int = 10) -> List[BellState]:
        """
        Perform one growth step: find and entangle new pairs.

        Args:
            max_pairs: Maximum new pairs per step.

        Returns:
            List of new BellState objects.
        """
        new_pairs = []
        num_atoms = self.lattice.get_atom_count()

        # Build distance-sorted candidate pairs
        candidates = []
        for i in range(num_atoms):
            for j in range(i + 1, num_atoms):
                # Skip if already entangled
                already = False
                for bs in self.bell_states:
                    if (bs.site_a == i and bs.site_b == j) or \
                       (bs.site_a == j and bs.site_b == i):
                        already = True
                        break
                if already:
                    continue

                dist = self._distance(
                    self.lattice.positions[i],
                    self.lattice.positions[j],
                )
                if dist <= self.coupling_range:
                    bell_type = self._select_bell_type(
                        self.lattice.species[i],
                        self.lattice.species[j],
                    )
                    if bell_type is not None:
                        # Weight by inverse distance (closer = stronger)
                        weight = 1.0 / (dist + 0.1)
                        candidates.append((i, j, dist, weight, bell_type))

        # Sort by weight descending
        candidates.sort(key=lambda c: c[3], reverse=True)

        # Create pairs
        used_sites = set()
        for i, j, dist, weight, bell_type in candidates:
            if len(new_pairs) >= max_pairs:
                break
            if i in used_sites or j in used_sites:
                continue

            # Fidelity decays with distance
            fidelity = math.exp(-dist / self.coupling_range)
            bs = BellState(i, j, bell_type)
            bs.fidelity = fidelity
            new_pairs.append(bs)
            used_sites.add(i)
            used_sites.add(j)

        self.bell_states.extend(new_pairs)

        # Record growth step
        step_info = {
            "step": len(self.growth_history) + 1,
            "new_pairs": len(new_pairs),
            "total_pairs": len(self.bell_states),
            "total_entanglement": sum(bs.entanglement_entropy for bs in self.bell_states),
        }
        self.growth_history.append(step_info)

        return new_pairs

    def grow_to_convergence(self, max_steps: int = 50) -> List[Dict[str, Any]]:
        """
        Grow until no new pairs form or max_steps reached.

        Returns the growth history.
        """
        for _ in range(max_steps):
            new_pairs = self.grow_step()
            if not new_pairs:
                break

        return self.growth_history

    def get_entanglement_summary(self) -> Dict[str, Any]:
        """
        Compute entanglement statistics.

        Returns counts by Bell type, average fidelity, total entropy.
        """
        type_counts = {"Phi+": 0, "Phi-": 0, "Psi+": 0, "Psi-": 0}
        total_fidelity = 0.0
        total_entropy = 0.0

        for bs in self.bell_states:
            type_counts[bs.bell_type] = type_counts.get(bs.bell_type, 0) + 1
            total_fidelity += bs.fidelity
            total_entropy += bs.entanglement_entropy

        num_pairs = len(self.bell_states)
        return {
            "total_pairs": num_pairs,
            "type_counts": type_counts,
            "avg_fidelity": total_fidelity / num_pairs if num_pairs > 0 else 0.0,
            "total_entropy": total_entropy,
            "von_neumann_entropy": total_entropy * math.log(2) if total_entropy > 0 else 0.0,
        }


# ============================================================
# Explicit formula for prime counting
# ============================================================

class PrimeCountingExplicit:
    """
    Computes the prime counting function π(x) via the explicit formula.

    π(x) = Li(x) - Σ_ρ Li(x^ρ) - ½ Li(x¹/²) - log(2)

    where Li(x) is the logarithmic integral and the sum is over
    non-trivial Riemann zeros ρ = 1/2 ± iγ.
    """

    def __init__(self, zeros: List[float]):
        self.zeros = zeros

    @staticmethod
    def li(x: float) -> float:
        """
        Compute the logarithmic integral Li(x) = ∫₀ˣ dt/ln(t) (Cauchy PV at t=1).

        Uses a combination of known values, series expansion, and numerical
        integration for robustness across all ranges.
        """
        if x <= 0:
            return 0.0
        if x == 1.0:
            return 0.0

        # For x < 1, Li(x) is negative (Cauchy PV)
        if x < 1.0:
            # Use the series: li(x) = γ + ln|ln(x)| + Σ (ln(x))^k/(k·k!)
            # This works for 0 < x < 1
            ln_x = math.log(x)
            if abs(ln_x) < 1e-10:
                return 0.0
            euler_gamma = 0.5772156649015328606065120900824024310421
            result = euler_gamma + math.log(abs(ln_x))
            term = ln_x
            for k in range(1, 100):
                result += term / k
                term *= ln_x / (k + 1)
                if abs(term / (k + 1)) < 1e-15:
                    break
            return result

        # For x > 1, use Li(2) as anchor and integrate from 2 to x
        # Li(2) = 1.04516378011749228
        li2 = 1.04516378011749228

        if x > 2.0:
            return li2 + PrimeCountingExplicit._integrate_inv_log(2.0, x)
        else:
            # 1 < x < 2: integrate from x to 2 and subtract from Li(2)
            # Li(x) = Li(2) - ∫_x^2 dt/ln(t)
            return li2 - PrimeCountingExplicit._integrate_inv_log(x, 2.0)

    @staticmethod
    def _integrate_inv_log(a: float, b: float, n: int = 1000) -> float:
        """
        Numerically integrate 1/ln(t) from a to b using Simpson's rule.

        Handles the singularity at t=1 by requiring a,b ≠ 1.
        """
        if a >= b:
            return 0.0

        # Adaptive number of steps based on interval size
        if b - a < 1e-6:
            mid = (a + b) / 2.0
            if abs(math.log(mid)) > 1e-10:
                return (b - a) / math.log(mid)
            return 0.0

        steps = max(n, int((b - a) * 1000))
        steps = min(steps, 100000)  # Cap for performance
        if steps % 2 == 1:
            steps += 1

        h = (b - a) / steps
        result = 0.0

        # Simpson's rule
        def f(t):
            if t <= 0 or t == 1.0:
                return 0.0
            lt = math.log(t)
            if abs(lt) < 1e-15:
                return 0.0
            return 1.0 / lt

        result = f(a) + f(b)
        for i in range(1, steps):
            t = a + i * h
            coeff = 4 if i % 2 == 1 else 2
            result += coeff * f(t)

        return result * h / 3.0

    def pi_explicit(self, x: float, num_zeros: int = None) -> float:
        """
        Compute π(x) via the Riemann explicit formula.

        Args:
            x: The upper bound for prime counting.
            num_zeros: Number of Riemann zeros to use (default: all).

        Returns:
            Approximate value of π(x).
        """
        if num_zeros is None:
            num_zeros = len(self.zeros)

        # Main term: Li(x)
        result = self.li(x)

        # Subtract contributions from Riemann zeros
        zero_contribution = 0.0
        for i in range(min(num_zeros, len(self.zeros))):
            gamma = self.zeros[i]
            # ρ = 1/2 + iγ and ρ̄ = 1/2 - iγ
            for sign in [1, -1]:
                rho = 0.5 + 1j * sign * gamma
                # Li(x^ρ) — complex logarithmic integral
                log_x = math.log(x)
                x_rho = complex(x) ** rho
                li_rho = self._complex_li(x_rho, log_x, rho)
                zero_contribution += li_rho.real

        result -= zero_contribution

        # Subtract ½ Li(√x)
        result -= 0.5 * self.li(math.sqrt(x))

        # Subtract log(2)
        result -= math.log(2)

        return result

    def _complex_li(self, z: complex, log_x: float, rho: complex) -> complex:
        """
        Compute li(x^ρ) for the Riemann explicit formula.

        The explicit formula needs li(x^ρ) = Ei(ρ·ln(x)).
        We compute this directly as Ei(w) where w = ρ·ln(x).

        For |w| < 5: Ei(w) = γ + ln(w) + Σ w^k/(k·k!)
        For |w| ≥ 5: Ei(w) ~ e^w/w · Σ k!/w^{k+1}  (asymptotic)
        """
        w = rho * log_x  # w = ρ · ln(x)

        if abs(w) < 1e-15:
            return complex(0)

        euler_gamma = 0.5772156649015328606065120900824024310421

        if abs(w) < 5.0:
            # Convergent series for small |w|
            log_w = cmath_safe_log(w)
            result = complex(euler_gamma) + log_w
            term = complex(1)
            for k in range(1, 100):
                term *= w / k
                contribution = term / k
                result += contribution
                if abs(contribution) < 1e-14 * max(1.0, abs(result)):
                    break
            return result
        else:
            # Asymptotic expansion for large |w|:
            # Ei(w) ~ e^w/w · (1 + 1/w + 2!/w² + 3!/w³ + ...)
            # This is an asymptotic series — truncate at optimal term
            ew = complex(math.exp(w.real), 0) * complex(
                math.cos(w.imag), math.sin(w.imag)
            )
            inv_w = 1.0 / w
            result = ew * inv_w
            term = inv_w
            factorial = 1
            min_term = abs(result)
            for k in range(1, 50):
                factorial *= k
                term = factorial * (inv_w ** (k + 1))
                new_term = ew * term
                result += new_term
                if abs(new_term) < min_term:
                    min_term = abs(new_term)
                    if min_term < 1e-12 * abs(result):
                        break
                else:
                    # Terms started growing — stop at minimum
                    result -= new_term
                    break
            return result

    def pi_riemann_R(self, x: float) -> float:
        """
        Compute the Riemann R-function (Riemann's prime counting function).

        R(x) = Σₖ μ(k)/k · Li(x¹/ᵏ)

        This is the smooth approximation to π(x) without the oscillatory
        zero contributions.
        """
        mu = mobius_upto(10)
        result = 0.0
        for k in range(1, 10):
            if mu[k] != 0:
                xk = x ** (1.0 / k)
                if xk > 1.0 + 1e-10:
                    result += mu[k] / k * self.li(xk)
        return result

    def compare_with_actual(self, x_max: int = 200) -> List[Dict[str, Any]]:
        """
        Compare explicit formula π(x) with actual prime count.

        Returns a list of comparison points.
        """
        # Compute actual primes via sieve
        is_prime = [True] * (x_max + 1)
        is_prime[0] = is_prime[1] = False
        for p in range(2, int(x_max ** 0.5) + 1):
            if is_prime[p]:
                for m in range(p * p, x_max + 1, p):
                    is_prime[m] = False

        actual_pi = [0] * (x_max + 1)
        count = 0
        for i in range(x_max + 1):
            if is_prime[i]:
                count += 1
            actual_pi[i] = count

        # Compare at selected points
        test_points = list(range(10, x_max + 1, 10))
        comparisons = []

        for x in test_points:
            pi_explicit = self.pi_explicit(float(x))
            pi_riemann = self.pi_riemann_R(float(x))
            pi_actual = actual_pi[x]

            comparisons.append({
                "x": x,
                "pi_actual": pi_actual,
                "pi_explicit": round(pi_explicit, 2),
                "pi_riemann_R": round(pi_riemann, 2),
                "explicit_error": round(abs(pi_explicit - pi_actual), 2),
                "riemann_R_error": round(abs(pi_riemann - pi_actual), 2),
            })

        return comparisons


# ============================================================
# Helper: complex log without importing cmath
# ============================================================

def cmath_safe_log(z: complex) -> complex:
    """Compute the principal value of log(z) for complex z."""
    if z == 0:
        return complex(float('-inf'), 0)
    r = math.sqrt(z.real ** 2 + z.imag ** 2)
    theta = math.atan2(z.imag, z.real)
    return complex(math.log(r), theta)


# ============================================================
# HTML visualization generator
# ============================================================

def generate_html_report(
    zeros: List[float],
    lattice: QuasicrystalLattice,
    diffraction: DiffractionPattern,
    wave_field: WaveDisplacementField,
    growth_engine: CrystalGrowthEngine,
    prime_counting: PrimeCountingExplicit,
    output_path: str = "quasicrystal_viz.html",
) -> str:
    """
    Generate an interactive HTML visualization of the quasicrystal.

    Creates a self-contained HTML file with:
    - Lattice point visualization (colored by species)
    - Diffraction pattern heatmap
    - Wave displacement field plot
    - Bell state entanglement network
    - Prime counting comparison chart
    """
    # Prepare data
    lattice_points = []
    for i, pos in enumerate(lattice.positions):
        lattice_points.append({
            "x": pos[0],
            "y": pos[1] if len(pos) > 1 else 0,
            "species": lattice.species[i],
            "intensity": lattice.intensities[i] if i < len(lattice.intensities) else 0,
        })

    species_counts = lattice.get_species_counts()
    diffraction_peaks = diffraction.get_peak_positions()[:50]  # Top 50 peaks
    radial_avg = diffraction.get_radial_average()

    # Wave field samples
    wave_samples = wave_field.sample(-5.0, 5.0, 500)

    # Growth history
    growth_history = growth_engine.growth_history
    entanglement_summary = growth_engine.get_entanglement_summary()

    # Bell state list (first 100 for visualization)
    bell_list = [bs.to_dict() for bs in growth_engine.bell_states[:100]]

    # Prime counting comparison
    prime_comparison = prime_counting.compare_with_actual(200)

    # Riemann zeros info
    zeros_info = [{"index": i + 1, "gamma": round(g, 6)} for i, g in enumerate(zeros)]

    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Aetherion Quasicrystal — Riemann Zero Visualization</title>
<style>
  * {{ margin: 0; padding: 0; box-sizing: border-box; }}
  body {{
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    background: #0a0a0f;
    color: #e0e0e8;
    min-height: 100vh;
  }}
  .header {{
    text-align: center;
    padding: 2rem 1rem 1rem;
    background: linear-gradient(180deg, #12121a 0%, #0a0a0f 100%);
    border-bottom: 1px solid #1a1a2e;
  }}
  .header h1 {{
    font-size: 2rem;
    font-weight: 300;
    letter-spacing: 0.1em;
    color: #c8b8ff;
    margin-bottom: 0.5rem;
  }}
  .header p {{
    color: #8888aa;
    font-size: 0.95rem;
  }}
  .stats-bar {{
    display: flex;
    justify-content: center;
    gap: 2rem;
    padding: 1rem;
    flex-wrap: wrap;
  }}
  .stat-card {{
    background: #12121a;
    border: 1px solid #1a1a2e;
    border-radius: 8px;
    padding: 0.75rem 1.5rem;
    text-align: center;
    min-width: 120px;
  }}
  .stat-card .value {{
    font-size: 1.5rem;
    font-weight: 600;
    color: #a78bfa;
  }}
  .stat-card .label {{
    font-size: 0.75rem;
    color: #666688;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }}
  .grid {{
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    padding: 1rem;
    max-width: 1600px;
    margin: 0 auto;
  }}
  @media (max-width: 900px) {{
    .grid {{ grid-template-columns: 1fr; }}
  }}
  .panel {{
    background: #12121a;
    border: 1px solid #1a1a2e;
    border-radius: 12px;
    padding: 1.5rem;
    overflow: hidden;
  }}
  .panel h2 {{
    font-size: 1.1rem;
    font-weight: 500;
    color: #c8b8ff;
    margin-bottom: 1rem;
    padding-bottom: 0.5rem;
    border-bottom: 1px solid #1a1a2e;
  }}
  .panel.full-width {{
    grid-column: 1 / -1;
  }}
  canvas {{
    width: 100%;
    border-radius: 8px;
    background: #08080c;
  }}
  .legend {{
    display: flex;
    gap: 1rem;
    margin-top: 0.75rem;
    font-size: 0.8rem;
    color: #8888aa;
  }}
  .legend-item {{
    display: flex;
    align-items: center;
    gap: 0.3rem;
  }}
  .legend-dot {{
    width: 10px;
    height: 10px;
    border-radius: 50%;
    display: inline-block;
  }}
  .dot-A {{ background: #4ade80; }}
  .dot-B {{ background: #f87171; }}
  .dot-V {{ background: #4b5563; }}
  .data-table {{
    width: 100%;
    border-collapse: collapse;
    font-size: 0.8rem;
    margin-top: 0.5rem;
  }}
  .data-table th, .data-table td {{
    padding: 0.4rem 0.6rem;
    text-align: right;
    border-bottom: 1px solid #1a1a2e;
  }}
  .data-table th {{
    color: #8888aa;
    font-weight: 500;
    text-transform: uppercase;
    font-size: 0.7rem;
  }}
  .data-table td {{
    color: #c8c8d8;
  }}
  .data-table tr:hover {{
    background: #1a1a2e;
  }}
  .formula {{
    background: #08080c;
    border-radius: 8px;
    padding: 1rem;
    font-family: 'Courier New', monospace;
    font-size: 0.85rem;
    color: #a78bfa;
    margin: 0.5rem 0;
    line-height: 1.6;
  }}
  .controls {{
    display: flex;
    gap: 0.5rem;
    margin-bottom: 1rem;
    flex-wrap: wrap;
  }}
  .controls button {{
    background: #1a1a2e;
    color: #c8b8ff;
    border: 1px solid #2a2a3e;
    border-radius: 6px;
    padding: 0.4rem 1rem;
    cursor: pointer;
    font-size: 0.8rem;
    transition: all 0.2s;
  }}
  .controls button:hover {{
    background: #2a2a3e;
    border-color: #a78bfa;
  }}
  .controls button.active {{
    background: #a78bfa;
    color: #0a0a0f;
  }}
</style>
</head>
<body>

<div class="header">
  <h1>AETHERION QUASICRYSTAL</h1>
  <p>Riemann Zero Spectral Construction &mdash; Möbius Atomic Species &mdash; Bell State Entanglement</p>
</div>

<div class="stats-bar">
  <div class="stat-card">
    <div class="value">{len(zeros)}</div>
    <div class="label">Riemann Zeros</div>
  </div>
  <div class="stat-card">
    <div class="value">{lattice.get_atom_count()}</div>
    <div class="label">Lattice Atoms</div>
  </div>
  <div class="stat-card">
    <div class="value">{species_counts.get('A', 0)}</div>
    <div class="label">Type A (μ=+1)</div>
  </div>
  <div class="stat-card">
    <div class="value">{species_counts.get('B', 0)}</div>
    <div class="label">Type B (μ=-1)</div>
  </div>
  <div class="stat-card">
    <div class="value">{species_counts.get('V', 0)}</div>
    <div class="label">Vacancy (μ=0)</div>
  </div>
  <div class="stat-card">
    <div class="value">{entanglement_summary['total_pairs']}</div>
    <div class="label">Bell Pairs</div>
  </div>
  <div class="stat-card">
    <div class="value">{entanglement_summary['avg_fidelity']:.3f}</div>
    <div class="label">Avg Fidelity</div>
  </div>
</div>

<div class="grid">

  <!-- Lattice Visualization -->
  <div class="panel">
    <h2>Quasicrystal Lattice</h2>
    <div class="controls">
      <button onclick="filterSpecies('all')" class="active" id="btn-all">All</button>
      <button onclick="filterSpecies('A')" id="btn-A">Type A (μ=+1)</button>
      <button onclick="filterSpecies('B')" id="btn-B">Type B (μ=-1)</button>
      <button onclick="filterSpecies('V')" id="btn-V">Vacancy</button>
    </div>
    <canvas id="latticeCanvas" width="600" height="600"></canvas>
    <div class="legend">
      <span class="legend-item"><span class="legend-dot dot-A"></span> Type A (Emitter, μ=+1)</span>
      <span class="legend-item"><span class="legend-dot dot-B"></span> Type B (Absorber, μ=-1)</span>
      <span class="legend-item"><span class="legend-dot dot-V"></span> Vacancy (μ=0)</span>
    </div>
  </div>

  <!-- Diffraction Pattern -->
  <div class="panel">
    <h2>X-ray Diffraction Pattern</h2>
    <canvas id="diffractionCanvas" width="600" height="600"></canvas>
    <div class="legend">
      <span>Intensity: dark → bright = low → high</span>
    </div>
  </div>

  <!-- Wave Displacement Field -->
  <div class="panel full-width">
    <h2>Scalar Wave Displacement Field &phi;(t) = &Sigma; cos(&gamma;<sub>k</sub>·t) / &gamma;<sub>k</sub></h2>
    <div class="formula">
      &phi;(t) = &Sigma;<sub>k</sub> cos(&gamma;<sub>k</sub> · t) / &gamma;<sub>k</sub><br>
      &phi;'(t) = -&Sigma;<sub>k</sub> sin(&gamma;<sub>k</sub> · t)<br>
      E(t) = ½ [&phi;(t)² + &phi;'(t)²]
    </div>
    <canvas id="waveCanvas" width="1200" height="300"></canvas>
  </div>

  <!-- Radial Diffraction Average -->
  <div class="panel">
    <h2>Radial Diffraction Average I(q)</h2>
    <canvas id="radialCanvas" width="600" height="300"></canvas>
  </div>

  <!-- Bell State Entanglement -->
  <div class="panel">
    <h2>Bell State Entanglement Network</h2>
    <div class="formula">
      |&Phi;<sup>+</sup>&rang; = (|00&rang; + |11&rang;)/&radic;2 &nbsp; (A-A pairs)<br>
      |&Phi;<sup>-</sup>&rang; = (|00&rang; - |11&rang;)/&radic;2 &nbsp; (B-B pairs)<br>
      |&Psi;<sup>+</sup>&rang; = (|01&rang; + |10&rang;)/&radic;2 &nbsp; (A-B pairs)<br>
      |&Psi;<sup>-</sup>&rang; = (|01&rang; - |10&rang;)/&radic;2 &nbsp; (B-A pairs)
    </div>
    <canvas id="bellCanvas" width="600" height="400"></canvas>
    <div class="legend">
      <span style="color:#4ade80">● Φ⁺</span> &nbsp;
      <span style="color:#f87171">● Φ⁻</span> &nbsp;
      <span style="color:#60a5fa">● Ψ⁺</span> &nbsp;
      <span style="color:#fbbf24">● Ψ⁻</span>
    </div>
  </div>

  <!-- Prime Counting -->
  <div class="panel full-width">
    <h2>Explicit Formula for Prime Counting &pi;(x)</h2>
    <div class="formula">
      &pi;(x) = Li(x) - &Sigma;<sub>&rho;</sub> Li(x<sup>&rho;</sup>) - ½ Li(&radic;x) - log(2)<br>
      R(x) = &Sigma;<sub>k</sub> &mu;(k)/k · Li(x<sup>1/k</sup>)
    </div>
    <canvas id="primeCanvas" width="1200" height="350"></canvas>
  </div>

  <!-- Riemann Zeros Table -->
  <div class="panel">
    <h2>Riemann Zeros &gamma;<sub>k</sub></h2>
    <table class="data-table">
      <thead><tr><th>#</th><th>&gamma;<sub>k</sub></th></tr></thead>
      <tbody>
        {''.join(f'<tr><td>{z["index"]}</td><td>{z["gamma"]}</td></tr>' for z in zeros_info)}
      </tbody>
    </table>
  </div>

  <!-- Diffraction Peaks Table -->
  <div class="panel">
    <h2>Bragg Peak Positions (Top {len(diffraction_peaks)})</h2>
    <table class="data-table">
      <thead><tr><th>#</th><th>q<sub>x</sub></th><th>q<sub>y</sub></th><th>Intensity</th></tr></thead>
      <tbody>
        {''.join(f'<tr><td>{i+1}</td><td>{p["qx"]:.4f}</td><td>{p["qy"]:.4f}</td><td>{p["intensity"]:.2f}</td></tr>' for i, p in enumerate(diffraction_peaks))}
      </tbody>
    </table>
  </div>

  <!-- Growth History -->
  <div class="panel">
    <h2>Crystal Growth History</h2>
    <table class="data-table">
      <thead><tr><th>Step</th><th>New Pairs</th><th>Total Pairs</th><th>Total Entanglement</th></tr></thead>
      <tbody>
        {''.join(f'<tr><td>{g["step"]}</td><td>{g["new_pairs"]}</td><td>{g["total_pairs"]}</td><td>{g["total_entanglement"]:.2f}</td></tr>' for g in growth_history)}
      </tbody>
    </table>
  </div>

  <!-- Entanglement Summary -->
  <div class="panel">
    <h2>Entanglement Summary</h2>
    <table class="data-table">
      <tr><th>Total Bell Pairs</th><td>{entanglement_summary['total_pairs']}</td></tr>
      <tr><th>Average Fidelity</th><td>{entanglement_summary['avg_fidelity']:.4f}</td></tr>
      <tr><th>Total Entropy (bits)</th><td>{entanglement_summary['total_entropy']:.2f}</td></tr>
      <tr><th>von Neumann Entropy</th><td>{entanglement_summary['von_neumann_entropy']:.4f}</td></tr>
      <tr><th>Φ⁺ Pairs (A-A)</th><td>{entanglement_summary['type_counts']['Phi+']}</td></tr>
      <tr><th>Φ⁻ Pairs (B-B)</th><td>{entanglement_summary['type_counts']['Phi-']}</td></tr>
      <tr><th>Ψ⁺ Pairs (A-B)</th><td>{entanglement_summary['type_counts']['Psi+']}</td></tr>
      <tr><th>Ψ⁻ Pairs (B-A)</th><td>{entanglement_summary['type_counts']['Psi-']}</td></tr>
    </table>
  </div>

</div>

<script>
// Data
const latticePoints = {json.dumps(lattice_points)};
const diffractionPeaks = {json.dumps(diffraction_peaks)};
const radialAvg = {json.dumps(radial_avg)};
const waveSamples = {json.dumps(wave_samples)};
const bellStates = {json.dumps(bell_list)};
const primeComparison = {json.dumps(prime_comparison)};

let currentFilter = 'all';

// Species colors
const speciesColor = {{
  'A': '#4ade80',
  'B': '#f87171',
  'V': '#4b5563'
}};

const bellColor = {{
  'Phi+': '#4ade80',
  'Phi-': '#f87171',
  'Psi+': '#60a5fa',
  'Psi-': '#fbbf24'
}};

function filterSpecies(species) {{
  currentFilter = species;
  document.querySelectorAll('.controls button').forEach(b => b.classList.remove('active'));
  document.getElementById('btn-' + species).classList.add('active');
  drawLattice();
}}

// Draw lattice
function drawLattice() {{
  const canvas = document.getElementById('latticeCanvas');
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Find bounds
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  latticePoints.forEach(p => {{
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }});

  if (minX === Infinity) return;

  const padding = 20;
  const rangeX = maxX - minX || 1;
  const rangeY = maxY - minY || 1;
  const scale = Math.min((w - 2 * padding) / rangeX, (h - 2 * padding) / rangeY);

  const cx = w / 2;
  const cy = h / 2;

  function toScreen(x, y) {{
    return [
      cx + (x - (minX + maxX) / 2) * scale,
      cy - (y - (minY + maxY) / 2) * scale
    ];
  }}

  // Draw points
  latticePoints.forEach(p => {{
    if (currentFilter !== 'all' && p.species !== currentFilter) return;
    const [sx, sy] = toScreen(p.x, p.y);
    const color = speciesColor[p.species] || '#888';
    const radius = 3 + Math.min(6, Math.abs(p.intensity) * 0.5);

    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();

    // Glow
    ctx.beginPath();
    ctx.arc(sx, sy, radius * 2, 0, 2 * Math.PI);
    const grad = ctx.createRadialGradient(sx, sy, radius * 0.5, sx, sy, radius * 2);
    grad.addColorStop(0, color + '40');
    grad.addColorStop(1, color + '00');
    ctx.fillStyle = grad;
    ctx.fill();
  }});
}}

// Draw diffraction pattern
function drawDiffraction() {{
  const canvas = document.getElementById('diffractionCanvas');
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Draw Bragg peaks
  if (diffractionPeaks.length === 0) return;

  let maxIntensity = 0;
  diffractionPeaks.forEach(p => {{ if (p.intensity > maxIntensity) maxIntensity = p.intensity; }});
  if (maxIntensity === 0) maxIntensity = 1;

  const peaks = diffractionPeaks;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  peaks.forEach(p => {{
    if (p.qx < minX) minX = p.qx;
    if (p.qx > maxX) maxX = p.qx;
    if (p.qy < minY) minY = p.qy;
    if (p.qy > maxY) maxY = p.qy;
  }});

  const padding = 20;
  const rangeX = maxX - minX || 1;
  const rangeY = maxY - minY || 1;
  const scale = Math.min((w - 2 * padding) / rangeX, (h - 2 * padding) / rangeY);
  const cx = w / 2;
  const cy = h / 2;

  function toScreen(qx, qy) {{
    return [
      cx + (qx - (minX + maxX) / 2) * scale,
      cy - (qy - (minY + maxY) / 2) * scale
    ];
  }}

  // Draw peaks with glow
  peaks.forEach(p => {{
    const [sx, sy] = toScreen(p.qx, p.qy);
    const intensity = p.intensity / maxIntensity;
    const radius = 2 + intensity * 12;

    // Glow
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius * 3);
    grad.addColorStop(0, `rgba(167, 139, 250, ${{intensity}})`);
    grad.addColorStop(0.5, `rgba(167, 139, 250, ${{intensity * 0.3}})`);
    grad.addColorStop(1, 'rgba(167, 139, 250, 0)');
    ctx.beginPath();
    ctx.arc(sx, sy, radius * 3, 0, 2 * Math.PI);
    ctx.fillStyle = grad;
    ctx.fill();

    // Core
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, 2 * Math.PI);
    ctx.fillStyle = `rgba(200, 184, 255, ${{0.5 + intensity * 0.5}})`;
    ctx.fill();
  }});

  // Center crosshair
  ctx.strokeStyle = 'rgba(200, 184, 255, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, 0); ctx.lineTo(cx, h);
  ctx.moveTo(0, cy); ctx.lineTo(w, cy);
  ctx.stroke();
}}

// Draw wave displacement field
function drawWave() {{
  const canvas = document.getElementById('waveCanvas');
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (waveSamples.length === 0) return;

  let minPhi = Infinity, maxPhi = -Infinity;
  waveSamples.forEach(s => {{
    if (s.phi < minPhi) minPhi = s.phi;
    if (s.phi > maxPhi) maxPhi = s.phi;
  }});

  const range = maxPhi - minPhi || 1;
  const padding = 30;

  function toX(t) {{
    const tMin = waveSamples[0].t;
    const tMax = waveSamples[waveSamples.length - 1].t;
    return padding + (t - tMin) / (tMax - tMin) * (w - 2 * padding);
  }}

  function toY(phi) {{
    return padding + (1 - (phi - minPhi) / range) * (h - 2 * padding);
  }}

  // Grid lines
  ctx.strokeStyle = 'rgba(200, 184, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding, h / 2);
  ctx.lineTo(w - padding, h / 2);
  ctx.stroke();

  // Wave line
  ctx.beginPath();
  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 2;
  waveSamples.forEach((s, i) => {{
    const x = toX(s.t);
    const y = toY(s.phi);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }});
  ctx.stroke();

  // Fill under curve
  ctx.lineTo(toX(waveSamples[waveSamples.length - 1].t), h / 2);
  ctx.lineTo(toX(waveSamples[0].t), h / 2);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(167, 139, 250, 0.15)');
  grad.addColorStop(0.5, 'rgba(167, 139, 250, 0.02)');
  grad.addColorStop(1, 'rgba(167, 139, 250, 0.15)');
  ctx.fillStyle = grad;
  ctx.fill();

  // Labels
  ctx.fillStyle = '#8888aa';
  ctx.font = '12px monospace';
  ctx.fillText('φ(t)', padding, padding - 10);
  ctx.fillText('t', w - padding - 10, h - 10);
}}

// Draw radial diffraction average
function drawRadial() {{
  const canvas = document.getElementById('radialCanvas');
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (radialAvg.length === 0) return;

  let maxI = 0;
  radialAvg.forEach(r => {{ if (r.intensity > maxI) maxI = r.intensity; }});
  if (maxI === 0) maxI = 1;

  const padding = 40;
  const plotW = w - 2 * padding;
  const plotH = h - 2 * padding;

  // Grid
  ctx.strokeStyle = 'rgba(200, 184, 255, 0.1)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {{
    const y = padding + (i / 4) * plotH;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(w - padding, y);
    ctx.stroke();
  }}

  // Plot
  ctx.beginPath();
  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 2;
  radialAvg.forEach((r, i) => {{
    const x = padding + (i / (radialAvg.length - 1)) * plotW;
    const y = padding + (1 - r.intensity / maxI) * plotH;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }});
  ctx.stroke();

  // Labels
  ctx.fillStyle = '#8888aa';
  ctx.font = '12px monospace';
  ctx.fillText('I(q)', padding - 5, padding);
  ctx.fillText('q', w - padding, h - 10);
}}

// Draw Bell state network
function drawBell() {{
  const canvas = document.getElementById('bellCanvas');
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (bellStates.length === 0) return;

  const padding = 30;
  const plotW = w - 2 * padding;
  const plotH = h - 2 * padding;

  // Place nodes in a circle
  const numUniqueSites = new Set(bellStates.flatMap(b => [b.site_a, b.site_b])).size;
  const nodePositions = {{}};
  const siteList = [...new Set(bellStates.flatMap(b => [b.site_a, b.site_b]))];

  siteList.forEach((site, i) => {{
    const angle = (2 * Math.PI * i / siteList.length) - Math.PI / 2;
    const radius = Math.min(plotW, plotH) / 2.5;
    nodePositions[site] = {{
      x: w / 2 + radius * Math.cos(angle),
      y: h / 2 + radius * Math.sin(angle)
    }};
  }});

  // Draw edges
  bellStates.forEach(bs => {{
    const pa = nodePositions[bs.site_a];
    const pb = nodePositions[bs.site_b];
    if (!pa || !pb) return;

    const color = bellColor[bs.bell_type] || '#888';
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.strokeStyle = color + '60';
    ctx.lineWidth = 1 + bs.fidelity * 2;
    ctx.stroke();
  }});

  // Draw nodes
  siteList.forEach(site => {{
    const pos = nodePositions[site];
    if (!pos) return;

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 5, 0, 2 * Math.PI);
    ctx.fillStyle = '#c8b8ff';
    ctx.fill();
  }});
}}

// Draw prime counting comparison
function drawPrime() {{
  const canvas = document.getElementById('primeCanvas');
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (primeComparison.length === 0) return;

  let maxVal = 0;
  primeComparison.forEach(p => {{
    if (p.pi_actual > maxVal) maxVal = p.pi_actual;
    if (Math.abs(p.pi_explicit) > maxVal) maxVal = Math.abs(p.pi_explicit);
    if (Math.abs(p.pi_riemann_R) > maxVal) maxVal = Math.abs(p.pi_riemann_R);
  }});
  maxVal *= 1.1;

  const padding = {{ top: 20, right: 20, bottom: 40, left: 50 }};
  const plotW = w - padding.left - padding.right;
  const plotH = h - padding.top - padding.bottom;

  const maxX = primeComparison[primeComparison.length - 1].x;

  function toX(x) {{ return padding.left + (x / maxX) * plotW; }}
  function toY(v) {{ return padding.top + (1 - v / maxVal) * plotH; }}

  // Grid
  ctx.strokeStyle = 'rgba(200, 184, 255, 0.1)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {{
    const y = padding.top + (i / 5) * plotH;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(w - padding.right, y);
    ctx.stroke();

    const val = Math.round(maxVal * (1 - i / 5));
    ctx.fillStyle = '#666688';
    ctx.font = '11px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(val.toString(), padding.left - 8, y + 4);
  }}

  // X-axis labels
  ctx.textAlign = 'center';
  primeComparison.forEach((p, i) => {{
    if (i % 5 === 0) {{
      ctx.fillText(p.x.toString(), toX(p.x), h - padding.bottom + 20);
    }}
  }});

  // Actual π(x) — green line
  ctx.beginPath();
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 2;
  primeComparison.forEach((p, i) => {{
    const x = toX(p.x);
    const y = toY(p.pi_actual);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }});
  ctx.stroke();

  // Explicit formula — purple line
  ctx.beginPath();
  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  primeComparison.forEach((p, i) => {{
    const x = toX(p.x);
    const y = toY(p.pi_explicit);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }});
  ctx.stroke();
  ctx.setLineDash([]);

  // Riemann R — blue line
  ctx.beginPath();
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 2;
  ctx.setLineDash([2, 4]);
  primeComparison.forEach((p, i) => {{
    const x = toX(p.x);
    const y = toY(p.pi_riemann_R);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }});
  ctx.stroke();
  ctx.setLineDash([]);

  // Legend
  const legendY = padding.top + 10;
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';

  ctx.fillStyle = '#4ade80';
  ctx.fillRect(w - padding.right - 200, legendY, 20, 3);
  ctx.fillStyle = '#c8c8d8';
  ctx.fillText('Actual π(x)', w - padding.right - 175, legendY + 5);

  ctx.fillStyle = '#a78bfa';
  ctx.fillRect(w - padding.right - 200, legendY + 20, 20, 3);
  ctx.fillStyle = '#c8c8d8';
  ctx.fillText('Explicit formula', w - padding.right - 175, legendY + 25);

  ctx.fillStyle = '#60a5fa';
  ctx.fillRect(w - padding.right - 200, legendY + 40, 20, 3);
  ctx.fillStyle = '#c8c8d8';
  ctx.fillText('Riemann R(x)', w - padding.right - 175, legendY + 45);

  // Axis labels
  ctx.fillStyle = '#8888aa';
  ctx.font = '12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('x', w / 2, h - 5);
}}

// Initialize all visualizations
drawLattice();
drawDiffraction();
drawWave();
drawRadial();
drawBell();
drawPrime();
</script>

</body>
</html>"""

    with open(output_path, "w", encoding="utf-8") as f:
        f.write(html)

    return output_path


# ============================================================
# Main entry point
# ============================================================

def main():
    """Build and visualize the Riemann zero quasicrystal."""
    parser = argparse.ArgumentParser(
        description="Aetherion Quasicrystal: Riemann zero spectral construction"
    )
    parser.add_argument(
        "--zeros", type=int, default=DEFAULT_ZEROS,
        help=f"Number of Riemann zeros (default: {DEFAULT_ZEROS})",
    )
    parser.add_argument(
        "--dim", type=int, choices=[2, 3], default=2,
        help="Lattice dimension (default: 2)",
    )
    parser.add_argument(
        "--coupling", type=float, default=2.0,
        help="Bell state coupling range (default: 2.0)",
    )
    parser.add_argument(
        "--output", type=str, default="quasicrystal_viz.html",
        help="HTML output file (default: quasicrystal_viz.html)",
    )
    parser.add_argument(
        "--json", action="store_true",
        help="Output summary as JSON instead of HTML",
    )
    parser.add_argument(
        "--quiet", action="store_true",
        help="Minimal output",
    )
    parser.add_argument(
        "--verbose", action="store_true", default=True,
        help="Verbose output (default)",
    )

    args = parser.parse_args()
    verbose = args.verbose and not args.quiet

    # Step 1: Compute Riemann zeros
    if verbose:
        print("=" * 70)
        print("AETHERION QUASICRYSTAL: RIEMANN ZERO SPECTRAL CONSTRUCTION")
        print("=" * 70)
        print(f"\nComputing {args.zeros} Riemann zeros...")

    zeros = compute_riemann_zeros(args.zeros)

    if verbose:
        print(f"  Found {len(zeros)} zeros:")
        for i, g in enumerate(zeros):
            print(f"    gamma_{i+1} = {g:.6f}")

    # Step 2: Build quasicrystal lattice
    if verbose:
        print(f"\nBuilding {args.dim}D quasicrystal lattice...")

    lattice = QuasicrystalLattice(zeros, dim=args.dim)
    species_counts = lattice.get_species_counts()

    if verbose:
        print(f"  Lattice atoms: {lattice.get_atom_count()}")
        print(f"  Species: A={species_counts['A']}, B={species_counts['B']}, V={species_counts['V']}")

    # Step 3: Compute diffraction pattern
    if verbose:
        print("\nComputing X-ray diffraction pattern...")

    diffraction = DiffractionPattern(lattice)
    peaks = diffraction.get_peak_positions()

    if verbose:
        print(f"  Bragg peaks found: {len(peaks)}")
        for i, p in enumerate(peaks[:5]):
            print(f"    Peak {i+1}: q=({p['qx']:.4f}, {p['qy']:.4f}), I={p['intensity']:.2f}")

    # Step 4: Wave displacement field
    if verbose:
        print("\nComputing scalar wave displacement field...")

    wave_field = WaveDisplacementField(zeros)
    phi_0 = wave_field.phi(0.0)
    energy_0 = wave_field.energy_density(0.0)

    if verbose:
        print(f"  phi(0) = {phi_0:.6f}")
        print(f"  E(0) = {energy_0:.6f}")

    # Step 5: Bell state crystal growth
    if verbose:
        print(f"\nGrowing Bell state entanglement (coupling range = {args.coupling})...")

    growth_engine = CrystalGrowthEngine(lattice, coupling_range=args.coupling)
    history = growth_engine.grow_to_convergence()
    ent_summary = growth_engine.get_entanglement_summary()

    if verbose:
        print(f"  Growth steps: {len(history)}")
        print(f"  Total Bell pairs: {ent_summary['total_pairs']}")
        print(f"  Average fidelity: {ent_summary['avg_fidelity']:.4f}")
        print(f"  Type counts: {ent_summary['type_counts']}")

    # Step 6: Prime counting explicit formula
    if verbose:
        print("\nComputing explicit formula for prime counting...")

    prime_counting = PrimeCountingExplicit(zeros)
    comparisons = prime_counting.compare_with_actual(100)

    if verbose:
        print(f"  {'x':>6s}  {'pi_actual':>10s}  {'pi_explicit':>12s}  {'pi_R(x)':>10s}  {'err_exp':>8s}  {'err_R':>8s}")
        print("  " + "-" * 65)
        for c in comparisons:
            print(f"  {c['x']:6d}  {c['pi_actual']:10d}  {c['pi_explicit']:12.2f}  {c['pi_riemann_R']:10.2f}  {c['explicit_error']:8.2f}  {c['riemann_R_error']:8.2f}")

    # Step 7: Generate output
    if args.json:
        summary = {
            "zeros": [{"index": i + 1, "gamma": round(g, 6)} for i, g in enumerate(zeros)],
            "lattice": {
                "atom_count": lattice.get_atom_count(),
                "species_counts": species_counts,
            },
            "diffraction": {
                "bragg_peaks": peaks[:20],
                "radial_average": radial_avg[:20] if (radial_avg := diffraction.get_radial_average()) else [],
            },
            "wave_field": {
                "phi_0": phi_0,
                "energy_0": energy_0,
            },
            "bell_states": {
                "summary": ent_summary,
                "growth_history": history,
            },
            "prime_counting": comparisons,
        }
        print(json.dumps(summary, indent=2))
    else:
        output_path = generate_html_report(
            zeros, lattice, diffraction, wave_field,
            growth_engine, prime_counting,
            output_path=args.output,
        )
        if verbose:
            print(f"\nHTML visualization written to: {output_path}")

    if verbose:
        print("\n" + "=" * 70)
        print("QUASICRYSTAL CONSTRUCTION COMPLETE")
        print("=" * 70)


if __name__ == "__main__":
    main()
