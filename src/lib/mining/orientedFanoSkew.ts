/** Oriented Fano skew S (√7 spectrum) — mirrors scripts/scalarwaze_poc.py */
const FANO_LINES: ReadonlyArray<readonly [number, number, number]> = [
  [0, 1, 3],
  [1, 2, 4],
  [2, 3, 5],
  [3, 4, 6],
  [4, 5, 0],
  [5, 6, 1],
  [6, 0, 2],
];

const DIM = 7;
export const ORIENTED_FANO_SKEW: number[][] = Array.from({ length: DIM }, () =>
  Array(DIM).fill(0),
);

for (const [a, b, c] of FANO_LINES) {
  ORIENTED_FANO_SKEW[a]![b]! += 1;
  ORIENTED_FANO_SKEW[b]![c]! += 1;
  ORIENTED_FANO_SKEW[c]![a]! += 1;
  ORIENTED_FANO_SKEW[b]![a]! -= 1;
  ORIENTED_FANO_SKEW[c]![b]! -= 1;
  ORIENTED_FANO_SKEW[a]![c]! -= 1;
}
