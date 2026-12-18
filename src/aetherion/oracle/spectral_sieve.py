"""spectral_sieve.py — Cos(0) Identity & Roots-of-Unity Spectral Eratosthenes Sieve.

Mathematical model:
    delta_p(n) = (1 / p) * sum_{k=0}^{p-1} exp(2*pi*i * k * n / p)
               = 1 if p divides n, and 0 for all other residues.

With periodic phase-comb masking starting at p^2:
    survives(n) = prod_{prime p <= sqrt(N)} (1 - delta_p^(p^2)(n))

For 2 <= n <= N, survives(n) = 1 iff n is prime. 1 is excluded separately.

Note:
    Production sieving uses exact bitset marking rather than floating-point complex
    sums to avoid numerical-rounding errors. This is a spectral reformulation of the
    Sieve of Eratosthenes, not a demonstrated faster sieve or cryptographic attack.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Sequence

RIEMANN_ZEROS_30: tuple[float, ...] = (
    14.134725, 21.022040, 25.010858, 30.424876, 32.935062,
    37.586178, 40.918719, 43.327073, 48.005151, 49.773832,
    52.970321, 56.446248, 59.347044, 60.831779, 65.112544,
    67.079811, 69.546402, 72.067158, 75.704691, 77.144840,
    79.337375, 82.910381, 84.735493, 87.425275, 88.809111,
    92.491899, 94.651344, 95.870634, 98.831194, 101.317851,
)


@dataclass(frozen=True)
class CosZeroIdentityReport:
    cos_zero: float
    phi_zero: float
    zero_count: int
    valid: bool
    formatted_report: str


@dataclass(frozen=True)
class SpectralSieveResult:
    limit: int
    primes: list[int]
    prime_count: int
    base_primes_used: list[int]
    bitset_bytes: int
    note: str


def verify_cos_zero_identity(
    zeros: Sequence[float] = RIEMANN_ZEROS_30,
) -> CosZeroIdentityReport:
    """Verify cos(0) = 1.0 and phi(0) = sum(1 / gamma_k) > 0."""
    cos_zero = math.cos(0.0)
    phi_zero = sum(1.0 / g for g in zeros)
    valid = cos_zero == 1.0 and phi_zero > 0.0 and math.isfinite(phi_zero)

    c_mark = "✓" if cos_zero == 1.0 else "✗"
    p_mark = "✓" if phi_zero > 0.0 else "✗"
    report = "\n".join(
        [
            "  [Cos(0) Identity]",
            f"  {c_mark} cos(0) = {cos_zero:.1f} (identity operator eigenvalue)",
            f"  {p_mark} φ(0) = Σ 1/γₖ = {phi_zero:.6f} > 0",
        ]
    )
    return CosZeroIdentityReport(
        cos_zero=cos_zero,
        phi_zero=phi_zero,
        zero_count=len(zeros),
        valid=valid,
        formatted_report=report,
    )


def roots_of_unity_delta(p: int, n: int) -> float:
    """Direct real-part roots-of-unity indicator delta_p(n) for small-N inspection."""
    if p <= 0:
        raise ValueError("Modulus p must be a positive integer.")
    return sum(math.cos(2.0 * math.pi * k * n / p) for k in range(p)) / p


def spectral_sieve_primes(limit: int) -> SpectralSieveResult:
    """Sieve primes in [2, limit] using an exact bitset phase-comb mask starting at p^2."""
    if limit < 0:
        raise ValueError("Sieve limit N must be non-negative.")

    note = (
        "Spectral reformulation of Eratosthenes using roots-of-unity phase-comb masks "
        "starting at p^2 (exact bitset marking avoids floating-point rounding drift)."
    )

    if limit < 2:
        return SpectralSieveResult(
            limit=limit,
            primes=[],
            prime_count=0,
            base_primes_used=[],
            bitset_bytes=0,
            note=note,
        )

    byte_len = (limit >> 3) + 1
    alive = bytearray([0xFF] * byte_len)
    # Exclude 0 and 1 separately
    alive[0] &= ~0b00000011

    sqrt_limit = math.isqrt(limit)
    base_primes_used: list[int] = []

    for p in range(2, sqrt_limit + 1):
        if alive[p >> 3] & (1 << (p & 7)):
            base_primes_used.append(p)
            for m in range(p * p, limit + 1, p):
                alive[m >> 3] &= ~(1 << (m & 7))

    primes = [
        n for n in range(2, limit + 1) if alive[n >> 3] & (1 << (n & 7))
    ]
    return SpectralSieveResult(
        limit=limit,
        primes=primes,
        prime_count=len(primes),
        base_primes_used=base_primes_used,
        bitset_bytes=byte_len,
        note=note,
    )


def spectral_survives(
    n: int, limit: int, base_primes: Sequence[int] | None = None
) -> int:
    """Evaluate survives(n) = prod_{p <= sqrt(N)} (1 - delta_p^(p^2)(n)) in {0, 1}."""
    if n < 2 or n > limit:
        return 0
    sqrt_limit = math.isqrt(limit)
    primes = (
        base_primes
        if base_primes is not None
        else spectral_sieve_primes(sqrt_limit).primes
    )
    for p in primes:
        if p > sqrt_limit:
            break
        if n >= p * p and n % p == 0:
            return 0
    return 1
