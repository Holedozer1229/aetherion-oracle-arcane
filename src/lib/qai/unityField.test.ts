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
  buildUnityFieldArtifact,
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

  it("buildUnityFieldArtifact matches trace and holds unity", () => {
    const a = buildUnityFieldArtifact({ now: "2026-09-04T00:00:00.000Z" });
    expect(a.verification.unityHolds).toBe(true);
    expect(a.verification.leftSide).toBeCloseTo(4 / 3, 12);
    expect(a.verification.sinCosIdentity).toBeCloseTo(0.45464871341284085, 12);
    expect(a.verification.sinCosSquared).toBeCloseTo(0.2067054526079515, 12);
    expect(a.verification.rightSideRaw).toBeCloseTo(0.9119358203291978, 10);
    expect(a.verification.balance).toBeCloseTo(1.4620911950273168, 10);
    expect(a.honesty.notCryptography).toBe(true);
    expect(a.trace.join("\n")).toMatch(/unity chain holds · yes/);
  });
});
