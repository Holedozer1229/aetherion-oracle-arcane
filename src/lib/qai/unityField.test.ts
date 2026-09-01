import { describe, expect, it } from "vitest";
import {
  FOUR_THIRDS,
  SEVENTY_FIVE_OVER_SEVENTEEN,
  balanceFactor,
  evaluateLeftSide,
  evaluateRightSideBalanced,
  evaluateRightSideRaw,
  fieldVu,
  sinCosProduct,
  sinCosSquared,
  unityCFromLeft,
  unityCFromRight,
  unityFieldTraceLines,
  verifyUnityField,
} from "./unityField";

describe("unityField", () => {
  it("sinCosProduct uses sin(2x)/2 identity", () => {
    const x = 0.7;
    expect(sinCosProduct(x)).toBeCloseTo(Math.sin(x) * Math.cos(x), 12);
    expect(sinCosSquared(x)).toBeCloseTo(Math.pow(Math.sin(x) * Math.cos(x), 2), 12);
  });

  it("fieldVu is unity at phase origin", () => {
    expect(fieldVu(0, 0)).toBe(1);
    expect(fieldVu(Math.PI / 2, 0)).toBeCloseTo(0, 12);
  });

  it("left side is 4/3 with f(x)=cos(0)", () => {
    expect(evaluateLeftSide(1)).toBeCloseTo(FOUR_THIRDS, 12);
    expect(evaluateLeftSide(0)).toBeCloseTo(FOUR_THIRDS, 12);
  });

  it("balance factor equates lanes at phase origin x=1", () => {
    const x = 1;
    const left = evaluateLeftSide(x);
    const right = evaluateRightSideBalanced(0, 0, x);
    expect(right).toBeCloseTo(left, 10);
    expect(balanceFactor(x)).toBeCloseTo(left / (sinCosSquared(x) * SEVENTY_FIVE_OVER_SEVENTEEN), 10);
  });

  it("C=1 from both lanes at x=1, v=u=0", () => {
    expect(unityCFromLeft(1)).toBeCloseTo(1, 12);
    expect(unityCFromRight(0, 0, 1)).toBeCloseTo(1, 10);
  });

  it("verifyUnityField holds at default unity anchor", () => {
    const result = verifyUnityField();
    expect(result.unityHolds).toBe(true);
    expect(result.xIsUnity).toBe(true);
    expect(result.cIsUnity).toBe(true);
    expect(result.sidesEqualAtOrigin).toBe(true);
  });

  it("raw right side differs from left without balance", () => {
    const raw = evaluateRightSideRaw(0, 0, 1);
    expect(raw).not.toBeCloseTo(evaluateLeftSide(1), 3);
  });

  it("unityFieldTraceLines labels honesty and reports unity", () => {
    const lines = unityFieldTraceLines();
    const text = lines.join("\n");
    expect(text).toMatch(/not cryptography/i);
    expect(text).toMatch(/unity chain holds · yes/);
    expect(text).toMatch(/cos\(0\) = 1/);
  });
});
