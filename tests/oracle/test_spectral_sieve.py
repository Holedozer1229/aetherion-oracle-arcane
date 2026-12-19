"""Tests for Cos(0) Identity and Spectral Eratosthenes Sieve."""

import unittest

from src.aetherion.oracle.spectral_sieve import (
    roots_of_unity_delta,
    spectral_sieve_primes,
    spectral_survives,
    verify_cos_zero_identity,
)


class TestSpectralSieve(unittest.TestCase):
    def test_cos_zero_identity(self):
        report = verify_cos_zero_identity()
        self.assertEqual(report.cos_zero, 1.0)
        self.assertAlmostEqual(report.phi_zero, 0.602113, places=6)
        self.assertGreater(report.phi_zero, 0.0)
        self.assertTrue(report.valid)
        self.assertIn("[Cos(0) Identity]", report.formatted_report)
        self.assertIn("cos(0) = 1.0 (identity operator eigenvalue)", report.formatted_report)
        self.assertIn("φ(0) = Σ 1/γₖ = 0.602113 > 0", report.formatted_report)

    def test_sieve_edge_cases_and_small_primes(self):
        self.assertEqual(spectral_sieve_primes(0).primes, [])
        self.assertEqual(spectral_sieve_primes(1).primes, [])
        self.assertEqual(spectral_sieve_primes(2).primes, [2])
        self.assertEqual(spectral_sieve_primes(3).primes, [2, 3])
        self.assertEqual(
            spectral_sieve_primes(30).primes,
            [2, 3, 5, 7, 11, 13, 17, 19, 23, 29],
        )

    def test_prime_counting_milestones(self):
        self.assertEqual(spectral_sieve_primes(100).prime_count, 25)
        self.assertEqual(spectral_sieve_primes(1000).prime_count, 168)
        self.assertEqual(spectral_sieve_primes(10000).prime_count, 1229)

    def test_roots_of_unity_equivalence(self):
        limit = 60
        result = spectral_sieve_primes(limit)
        prime_set = set(result.primes)

        self.assertEqual(spectral_survives(1, limit, result.base_primes_used), 0)

        for n in range(2, limit + 1):
            trig_product = 1
            for p in result.base_primes_used:
                delta = round(roots_of_unity_delta(p, n)) if n >= p * p else 0
                trig_product *= 1 - delta
            exact = spectral_survives(n, limit, result.base_primes_used)
            self.assertEqual(exact, trig_product)
            self.assertEqual(exact == 1, n in prime_set)
