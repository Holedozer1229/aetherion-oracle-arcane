import { describe, expect, it } from "vitest";
import {
  ANCILLARY_DIM,
  createGpuDevice,
  createQpuDevice,
  getAncillaryDevice,
  liftToHigherDim,
  phiNab,
  runAncillaryBenchmark,
} from "./scalarwazeAncillary";

describe("scalarwazeAncillary", () => {
  it("phiNab is bounded", () => {
    const T = new Float64Array(ANCILLARY_DIM * ANCILLARY_DIM);
    for (let i = 0; i < ANCILLARY_DIM; i++) T[i * ANCILLARY_DIM + i] = 1;
    const nab = phiNab(T, ANCILLARY_DIM);
    expect(nab).toBeGreaterThanOrEqual(0);
    expect(nab).toBeLessThanOrEqual(1);
  });

  it("liftToHigherDim normalizes", () => {
    const T = new Float64Array(ANCILLARY_DIM * ANCILLARY_DIM).fill(1);
    const lift = liftToHigherDim(T);
    const sum = lift.reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 5);
  });

  it("gpu and qpu devices batch phi", () => {
    const mats = [new Float64Array(ANCILLARY_DIM * ANCILLARY_DIM).fill(1 / ANCILLARY_DIM)];
    const gpu = createGpuDevice().batchPhiNab(mats);
    const qpu = createQpuDevice().batchPhiNab(mats);
    expect(gpu.length).toBe(1);
    expect(qpu.length).toBe(1);
  });

  it("benchmark returns three devices", () => {
    const { devices } = runAncillaryBenchmark(32, 0);
    expect(devices).toHaveLength(3);
    expect(getAncillaryDevice("qpu").kind).toBe("qpu");
  });
});
