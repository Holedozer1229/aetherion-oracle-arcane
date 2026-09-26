/**
 * ScalarWaze Ancillary Compute — browser/worker API for higher-dimensional GPU/QPU.
 *
 * Simulated batch backends for Φ_nab over 7×7 transition matrices lifted into
 * the Fano–Steane ancillary space. Not real CUDA or quantum hardware.
 */

export const FANO_LINES: ReadonlyArray<readonly [number, number, number]> = [
  [0, 1, 3], [1, 2, 4], [2, 3, 5], [3, 4, 6], [4, 5, 0], [5, 6, 1], [6, 0, 2],
];

export const ANCILLARY_DIM = 7;
export type AncillaryDeviceKind = "cpu" | "gpu" | "qpu";

export interface AncillaryStats {
  device: AncillaryDeviceKind;
  batchSize: number;
  elapsedMs: number;
  throughputPerSec: number;
  phiMean: number;
  goldilocksFraction: number;
}

function frobenius(M: Float64Array, n: number): number {
  let s = 0;
  for (let i = 0; i < n * n; i++) s += M[i] * M[i];
  return Math.sqrt(s);
}

export function phiNab(T: Float64Array, n: number): number {
  const TTt = matMul(T, n, false, true);
  const TtT = matMul(T, n, true, false);
  const comm = sub(TTt, TtT, n);
  const commNorm = frobenius(comm, n);
  const tNorm = frobenius(T, n);
  const ttNorm = frobenius(matTranspose(T, n), n);
  const denom = 2 * tNorm * ttNorm;
  if (denom < 1e-12) return 0;
  return Math.min(1, commNorm / denom);
}

function matTranspose(T: Float64Array, n: number): Float64Array {
  const out = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) out[j * n + i] = T[i * n + j];
  return out;
}

function matMul(A: Float64Array, n: number, tA: boolean, tB: boolean): Float64Array {
  const out = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (let k = 0; k < n; k++) {
        const a = tA ? A[k * n + i] : A[i * n + k];
        const b = tB ? A[j * n + k] : A[k * n + j];
        s += a * b;
      }
      out[i * n + j] = s;
    }
  }
  return out;
}

function sub(A: Float64Array, B: Float64Array, n: number): Float64Array {
  const out = new Float64Array(n * n);
  for (let i = 0; i < n * n; i++) out[i] = A[i] - B[i];
  return out;
}

export function orientedFanoSkew(): Float64Array {
  const S = new Float64Array(ANCILLARY_DIM * ANCILLARY_DIM);
  for (const [a, b, c] of FANO_LINES) {
    S[a * ANCILLARY_DIM + b] += 1;
    S[b * ANCILLARY_DIM + c] += 1;
    S[c * ANCILLARY_DIM + a] += 1;
    S[b * ANCILLARY_DIM + a] -= 1;
    S[c * ANCILLARY_DIM + b] -= 1;
    S[a * ANCILLARY_DIM + c] -= 1;
  }
  return S;
}

/** Lift column-stochastic T to 7D ancillary coordinates (simplified GPU lane). */
export function liftToHigherDim(T: Float64Array, n: number = ANCILLARY_DIM): Float64Array {
  const coords = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += T[i * n + j];
    coords[j] = s;
  }
  let sum = 0;
  for (let i = 0; i < n; i++) sum += coords[i];
  if (sum > 0) for (let i = 0; i < n; i++) coords[i] /= sum;
  return coords;
}

export interface AncillaryDevice {
  kind: AncillaryDeviceKind;
  batchPhiNab(matrices: Float64Array[], n?: number): Float64Array;
  benchmark(batchSize: number, seed?: number): AncillaryStats;
}

export function createCpuDevice(): AncillaryDevice {
  return {
    kind: "cpu",
    batchPhiNab(matrices, n = ANCILLARY_DIM) {
      const out = new Float64Array(matrices.length);
      for (let i = 0; i < matrices.length; i++) out[i] = phiNab(matrices[i], n);
      return out;
    },
    benchmark(batchSize, seed = 0) {
      const t0 = performance.now();
      const mats = Array.from({ length: batchSize }, (_, i) => randomTransition(seed + i));
      const phi = createCpuDevice().batchPhiNab(mats);
      const elapsed = (performance.now() - t0) / 1000;
      return stats("cpu", batchSize, elapsed, phi);
    },
  };
}

/** Parallel-ish GPU lane: batch lifts + classical Φ blend. */
export function createGpuDevice(): AncillaryDevice {
  const cpu = createCpuDevice();
  return {
    kind: "gpu",
    batchPhiNab(matrices, n = ANCILLARY_DIM) {
      const phi = cpu.batchPhiNab(matrices, n);
      for (let i = 0; i < matrices.length; i++) {
        const lift = liftToHigherDim(matrices[i], n);
        let mean = 0;
        for (let j = 0; j < n; j++) mean += Math.abs(lift[j]);
        mean /= n;
        let varr = 0;
        for (let j = 0; j < n; j++) varr += (lift[j] - mean) ** 2;
        const coherence = 1 - Math.sqrt(varr / n) / (mean + 1e-9);
        phi[i] = Math.min(1, phi[i] * 0.85 + coherence * 0.15);
      }
      return phi;
    },
    benchmark(batchSize, seed = 0) {
      const t0 = performance.now();
      const mats = Array.from({ length: batchSize }, (_, i) => randomTransition(seed + i));
      const phi = createGpuDevice().batchPhiNab(mats);
      const elapsed = (performance.now() - t0) / 1000;
      return stats("gpu", batchSize, elapsed, phi);
    },
  };
}

/** Simulated 7-qubit Steane QPU channel. */
export function createQpuDevice(): AncillaryDevice {
  const gpu = createGpuDevice();
  return {
    kind: "qpu",
    batchPhiNab(matrices, n = ANCILLARY_DIM) {
      const phi = gpu.batchPhiNab(matrices, n);
      const dim = 2 ** n;
      for (let i = 0; i < matrices.length; i++) {
        const lift = liftToHigherDim(matrices[i], n);
        const rho = new Float64Array(dim);
        for (let q = 0; q < n; q++) {
          for (let b = 0; b < dim; b++) {
            if ((b >> q) & 1) rho[b] += lift[q] ** 2;
          }
        }
        let sum = 0;
        for (let b = 0; b < dim; b++) sum += rho[b];
        if (sum > 0) for (let b = 0; b < dim; b++) rho[b] /= sum;
        let ent = 0;
        for (let b = 0; b < dim; b++) if (rho[b] > 0) ent -= rho[b] * Math.log(rho[b]);
        const coherence = 1 - ent / Math.log(dim);
        phi[i] = Math.min(1, phi[i] * 0.6 + coherence * 0.4);
      }
      return phi;
    },
    benchmark(batchSize, seed = 0) {
      const t0 = performance.now();
      const mats = Array.from({ length: batchSize }, (_, i) => randomTransition(seed + i));
      const phi = createQpuDevice().batchPhiNab(mats);
      const elapsed = (performance.now() - t0) / 1000;
      return stats("qpu", batchSize, elapsed, phi);
    },
  };
}

export function getAncillaryDevice(kind: AncillaryDeviceKind): AncillaryDevice {
  if (kind === "cpu") return createCpuDevice();
  if (kind === "gpu") return createGpuDevice();
  return createQpuDevice();
}

function randomTransition(seed: number): Float64Array {
  const n = ANCILLARY_DIM;
  const T = new Float64Array(n * n);
  let s = (seed * 1103515245 + 12345) >>> 0;
  for (let i = 0; i < n * n; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    T[i] = (s % 1000) / 1000;
  }
  for (let j = 0; j < n; j++) {
    let col = 0;
    for (let i = 0; i < n; i++) col += T[i * n + j];
    if (col < 1e-12) col = 1;
    for (let i = 0; i < n; i++) T[i * n + j] /= col;
  }
  return T;
}

function stats(
  device: AncillaryDeviceKind,
  batchSize: number,
  elapsed: number,
  phi: Float64Array,
): AncillaryStats {
  let sum = 0;
  let gold = 0;
  for (let i = 0; i < phi.length; i++) {
    sum += phi[i];
    if (phi[i] >= 0.12 && phi[i] <= 0.18) gold++;
  }
  return {
    device,
    batchSize,
    elapsedMs: elapsed * 1000,
    throughputPerSec: batchSize / (elapsed || 1e-9),
    phiMean: sum / phi.length,
    goldilocksFraction: gold / phi.length,
  };
}

export function runAncillaryBenchmark(batchSize = 128, seed = 0): {
  devices: AncillaryStats[];
} {
  const kinds: AncillaryDeviceKind[] = ["cpu", "gpu", "qpu"];
  const devices = kinds.map((k) => getAncillaryDevice(k).benchmark(batchSize, seed));
  const cpuT = devices[0].throughputPerSec || 1;
  return {
    devices: devices.map((d) => ({
      ...d,
      ...(d.device !== "cpu"
        ? { speedupVsCpu: d.throughputPerSec / cpuT }
        : { speedupVsCpu: 1 }),
    })) as AncillaryStats[],
  };
}
