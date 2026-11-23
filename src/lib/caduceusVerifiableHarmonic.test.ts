import { describe, expect, it } from "vitest";
import {
  computeCaduceusHarmonic,
  expandTernaryKernel,
  phoneticHarmonicTransform,
} from "./caduceusVerifiableHarmonic";

describe("Caduceus verifiable harmonic adapter", () => {
  it("expands macro 3 as the ordered ternary vector, not integer three", () => {
    expect(expandTernaryKernel([-1, 0, 1, 3])).toEqual([-1, 0, 1, -1, 0, 1]);
  });

  it("rejects values outside the four-symbol grammar", () => {
    expect(() => expandTernaryKernel([2])).toThrow();
    expect(() => expandTernaryKernel([4])).toThrow();
  });

  it("produces an eight-bin fixed-point harmonic transform", () => {
    const a = phoneticHarmonicTransform(["K", "AE1", "D"]);
    expect(a.spectrum).toHaveLength(8);
    expect(a).toEqual(phoneticHarmonicTransform(["K", "AE1", "D"]));
    const modulated = phoneticHarmonicTransform(["K", "AE1", "D"], [-1, 0, 1]);
    expect(modulated.modulatedInput).not.toEqual(a.modulatedInput);
  });

  it("is deterministic and commits the complete result", () => {
    const input = { text: "Aetherion truth", kernel: [-1, 0, 1, 3] as const };
    const first = computeCaduceusHarmonic(input);
    const second = computeCaduceusHarmonic(input);
    expect(first.resultSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(first.resultSha256).toBe(second.resultSha256);
    expect(first.iching).toEqual(second.iching);
    expect(first.riemannReference.dataset).toBe("RIEMANN_ZEROS_128");
    expect(first.interpretationStatus).toBe("symbolic-hypothesis-only");
  });

  it("changes the commitment when the kernel changes", () => {
    const a = computeCaduceusHarmonic({ text: "Aetherion", kernel: [-1, 0, 1] });
    const b = computeCaduceusHarmonic({ text: "Aetherion", kernel: [-1, 0, 1, 3] });
    expect(a.resultSha256).not.toBe(b.resultSha256);
  });
});
