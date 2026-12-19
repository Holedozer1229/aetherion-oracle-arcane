export function computeRiemannWave(zeros: readonly number[], t: number): number {
  return zeros.reduce((phi, gamma) => phi + Math.cos(gamma * t) / gamma, 0);
}