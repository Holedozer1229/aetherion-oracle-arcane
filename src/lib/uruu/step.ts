/** URUU 6-bit step primitive. All values are masked to 6 bits (0–63). */
export const PHI = 1.618033988749894;
export const MASK6 = 0x3f;
export const URUU_ROUNDS = 47;

export function rot3(x: number): number {
  const v = x & MASK6;
  return ((v << 3) | (v >> 3)) & MASK6;
}

export type StepTrace = {
  a: number;
  b: number;
  rot: number;
  xorPart: number;
  andPart: number;
  phiTerm: number;
  result: number;
};

export function uruuStepTrace(a: number, b: number): StepTrace {
  const av = a & MASK6;
  const bv = b & MASK6;
  const rot = rot3(av);
  const xorPart = (bv ^ rot) & MASK6;
  const andPart = bv & av;
  const phiTerm = Math.floor(PHI * andPart) % 64;
  const result = (xorPart ^ phiTerm) & MASK6;
  return { a: av, b: bv, rot, xorPart, andPart, phiTerm, result };
}

export function uruuStep(a: number, b: number): number {
  return uruuStepTrace(a, b).result;
}

/** Iterate the step over `rounds`, feeding the result forward. */
export function uruuTrajectory(seed: number, rounds = URUU_ROUNDS): number[] {
  const out: number[] = [];
  let a = seed & MASK6;
  let b = rot3(a);
  for (let i = 0; i < rounds; i++) {
    const next = uruuStep(a, b);
    out.push(next);
    a = b;
    b = next;
  }
  return out;
}

/** Six-bit binary string, MSB first. */
export function bin6(x: number): string {
  return (x & MASK6).toString(2).padStart(6, "0");
}

/** Fold a 0x-prefixed hash into a 6-bit seal (client-side stand-in for precompile 0x101). */
export function sealFromHash(hash: string): number {
  const hex = hash.replace(/^0x/, "");
  let seal = 0;
  for (let i = 0; i < hex.length; i++) {
    const nib = parseInt(hex[i], 16);
    if (Number.isNaN(nib)) continue;
    seal = uruuStep(seal, nib & MASK6);
  }
  return seal & MASK6;
}
