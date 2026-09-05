/**
 * POC bridge — mirrors scripts/scalarwaze_poc.py for TypeScript volition miner.
 */
import { ORIENTED_FANO_SKEW } from "./orientedFanoSkew";

export const POC_GOLDILOCKS_MIN = 0.26;
export const POC_GOLDILOCKS_MAX = 0.34;

type TelemetryEntry = { hashrate?: number } | number;

export function computePoc(telemetryHistory: TelemetryEntry[]): number {
  const DIM = 7;
  if (telemetryHistory.length < DIM) return 0;

  const rates: number[] = [];
  for (const entry of telemetryHistory.slice(-DIM)) {
    if (typeof entry === "number") rates.push(entry);
    else rates.push(Number(entry.hashrate ?? 0));
  }

  const h = rates;
  const hMin = Math.min(...h);
  const hMax = Math.max(...h);
  const norm = h.map((x) => (x - hMin) / (hMax - hMin + 1e-9));
  const T: number[][] = norm.map((hi) => norm.map((hj) => hi * hj));
  const S = ORIENTED_FANO_SKEW;

  const matMul = (A: number[][], B: number[][]): number[][] => {
    const n = A.length;
    const out = Array.from({ length: n }, () => Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        let s = 0;
        for (let k = 0; k < n; k++) s += A[i]![k]! * B[k]![j]!;
        out[i]![j] = s;
      }
    }
    return out;
  };

  const frob = (M: number[][]): number =>
    Math.sqrt(M.reduce((acc, row) => acc + row.reduce((a, v) => a + v * v, 0), 0));

  const TS = matMul(T, S);
  const ST = matMul(S, T);
  const C = TS.map((row, i) => row.map((_, j) => TS[i]![j]! - ST[i]![j]!));
  const denom = frob(T) * frob(S) + 1e-9;
  return Math.min(1, frob(C) / denom);
}

export function inPocGoldilocks(
  poc: number,
  lo = POC_GOLDILOCKS_MIN,
  hi = POC_GOLDILOCKS_MAX,
): boolean {
  return lo <= poc && poc <= hi;
}
