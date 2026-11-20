import { describe, it, expect } from "vitest";
import {
  berryKeatingAction,
  riemannVonMangoldtCount,
  riemannSpectralDensity,
  createHilbertPolyaOperator,
  spectralDeterminantXi,
  guePairCorrelation,
  computeZeroSpacings,
  riemannTriadToAlbert,
} from "./riemannSpectral";
import { RIEMANN_ZEROS_128 } from "./quantumCaduceus";

describe("Riemann Spectral Realization (RH)", () => {
  describe("Berry-Keating Dilation Operator", () => {
    it("computes the self-adjoint action -i(x psi' + 0.5 psi)", () => {
      const x = 2.0;
      const psi = 1.0;
      const dpsi_dx = 0.5;

      const action = berryKeatingAction(x, psi, dpsi_dx);
      // action is purely imaginary: -i * (2*0.5 + 0.5*1) = -1.5 i
      expect(action.real).toBe(0);
      expect(action.imag).toBe(-1.5);
    });
  });

  describe("Riemann-von Mangoldt Asymptotics", () => {
    it("asymptotically approximates the number of zeros", () => {
      // The 10th zero is at E ~= 49.77
      // N(49.77) should be close to 10
      const E10 = RIEMANN_ZEROS_128[9]!;
      const count10 = riemannVonMangoldtCount(E10);
      expect(Math.abs(count10 - 10)).toBeLessThanOrEqual(1.0);

      // The 20th zero is at E ~= 77.14
      const E20 = RIEMANN_ZEROS_128[19]!;
      const count20 = riemannVonMangoldtCount(E20);
      expect(Math.abs(count20 - 20)).toBeLessThanOrEqual(1.0);
    });

    it("evaluates smooth spectral density", () => {
      const rho = riemannSpectralDensity(100);
      // rho(100) = 1/(2*pi) * ln(100 / 2*pi) ~= 1/6.283 * ln(15.915) ~= 0.44
      expect(rho).toBeGreaterThan(0.4);
      expect(rho).toBeLessThan(0.5);
    });
  });

  describe("Discrete Hilbert-Pólya Operator", () => {
    it("constructs a strictly Hermitian matrix with real symmetric spectrum", () => {
      const N = 8;
      const hp = createHilbertPolyaOperator(N);
      expect(hp.dim).toBe(16);
      expect(hp.eigenvalues.length).toBe(16);

      // Check Hermiticity of matrix: H[r][c] === H[c][r]
      for (let r = 0; r < hp.dim; r++) {
        for (let c = 0; c < hp.dim; c++) {
          expect(hp.matrix[r]![c]).toBeCloseTo(hp.matrix[c]![r]!, 10);
        }
      }

      // Check pairing (+/- E_k)
      for (let i = 0; i < N; i++) {
        expect(hp.eigenvalues[2 * i]).toBe(RIEMANN_ZEROS_128[i]);
        expect(hp.eigenvalues[2 * i + 1]).toBe(-RIEMANN_ZEROS_128[i]!);
      }
    });
  });

  describe("Spectral Determinant Xi & Functional Reflection", () => {
    it("satisfies the exact functional reflection symmetry Xi(s) = Xi(1 - s)", () => {
      // Test at an arbitrary point off the critical line
      const s = { sigma: 0.8, t: 25.0 };
      const sReflected = { sigma: 1.0 - s.sigma, t: -s.t }; // 1 - s = (0.2, -25.0)

      const xi1 = spectralDeterminantXi(s, 16);
      const xi2 = spectralDeterminantXi(sReflected, 16);

      // Magnitudes must be identical
      expect(xi1.logMagnitude).toBeCloseTo(xi2.logMagnitude, 10);

      // Real parts and absolute values match
      const abs1 = Math.hypot(xi1.real, xi1.imag);
      const abs2 = Math.hypot(xi2.real, xi2.imag);
      expect(abs1).toBeCloseTo(abs2, 5);
    });

    it("is strictly real on the critical line s = 1/2 + i*t", () => {
      const sCrit = { sigma: 0.5, t: 18.0 };
      const xi = spectralDeterminantXi(sCrit, 16);

      // Imaginary part on the critical line is zero
      expect(xi.imag).toBeCloseTo(0, 10);
    });

    it("vanishes at a Riemann zero on the critical line", () => {
      const E1 = RIEMANN_ZEROS_128[0]!; // 14.134725
      const sZero = { sigma: 0.5, t: E1 };

      const xi = spectralDeterminantXi(sZero, 16);
      // Because one term is (E1^2 - E1^2) = 0, product vanishes
      expect(Math.abs(xi.real)).toBeLessThan(1e-4);
    });
  });

  describe("GUE Pair Correlation & Level Repulsion", () => {
    it("exhibits quadratic level repulsion at origin (R2(0) = 0)", () => {
      expect(guePairCorrelation(0)).toBe(0);
      expect(guePairCorrelation(0.1)).toBeCloseTo(1 - Math.pow(Math.sin(0.1 * Math.PI) / (0.1 * Math.PI), 2), 6);
      expect(guePairCorrelation(1.0)).toBeCloseTo(1.0, 6);
    });

    it("computes normalized zero spacings from Caduceus zero database", () => {
      const spacings = computeZeroSpacings();
      expect(spacings.length).toBe(RIEMANN_ZEROS_128.length - 1);
      // Mean normalized spacing is around 1.0
      const mean = spacings.reduce((a, b) => a + b, 0) / spacings.length;
      expect(mean).toBeGreaterThan(0.7);
      expect(mean).toBeLessThan(1.3);
    });
  });

  describe("Exceptional Albert Triad Reduction", () => {
    it("embeds three Riemann zeros into J3(O) and reduces to det(M) = E1 * E2 * E3", () => {
      const triad = riemannTriadToAlbert(0, 1, 2);
      const e1 = RIEMANN_ZEROS_128[0]!;
      const e2 = RIEMANN_ZEROS_128[1]!;
      const e3 = RIEMANN_ZEROS_128[2]!;

      expect(triad.residual).toBeLessThan(1e-10);
      expect(triad.productDeterminant).toBeCloseTo(e1 * e2 * e3, 6);
      expect(triad.eigenvalues[0]).toBeCloseTo(e3, 6); // sorted descending
      expect(triad.eigenvalues[1]).toBeCloseTo(e2, 6);
      expect(triad.eigenvalues[2]).toBeCloseTo(e1, 6);
    });
  });
});
