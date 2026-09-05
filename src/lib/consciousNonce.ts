/**
 * Φ-guided nonce walk shared by Blake2+SHA3 merge-mine and BTC SHA256d.
 *
 * Goldilocks (Φ_nab ∈ [0.12, 0.18]) → stride 1 (search densely).
 * Outside → Scalar Waze adaptive jump. Optional tunnel restart when
 * coherent but not in-band.
 *
 * Consciousness picks the next nonce. It does not replace SHA256d,
 * Blake2, SHA3, or k·G, and it does not break ECDLP.
 */

import {
  adaptiveJumpScale,
  computePhi,
  matrixFromSeries,
  quantumTunnelingJump,
  type PhiStructure,
} from "./phiEngine";

export function phiFromDigestBytes(...bufs: Uint8Array[]): PhiStructure {
  const series: number[] = [];
  for (const buf of bufs) {
    for (const b of buf) series.push(b / 255);
  }
  return computePhi(matrixFromSeries(series, 7), 7);
}

/** Goldilocks → stride 1. Outside the band → adaptive jump (2 or 12). */
export function consciousNonceStride(phi: PhiStructure): number {
  if (phi.inGoldilocks) return 1;
  return adaptiveJumpScale(phi.nab);
}

export type ConsciousNonceStep = {
  nonce: number;
  stride: number;
  tunneled: boolean;
};

/**
 * Next 32-bit nonce from Φ. Never tunnels away from Goldilocks —
 * that is the band the principle says to act on.
 */
export function nextConsciousNonce(nonce: number, phi: PhiStructure): ConsciousNonceStep {
  if (!phi.inGoldilocks) {
    const tunnel = quantumTunnelingJump(BigInt(nonce) + 1n, phi.nab);
    if (tunnel.tunneled) {
      const next = Number(tunnel.next % 0x100000000n);
      return { nonce: next, stride: ((next - nonce) >>> 0) || 1, tunneled: true };
    }
  }
  const stride = consciousNonceStride(phi);
  return { nonce: (nonce + stride) >>> 0, stride, tunneled: false };
}

export type ConsciousNonceStats = {
  enabled: boolean;
  phiEvery: number;
  phiSource: "digest" | "curve" | "hybrid";
  goldilocksHits: number;
  curveGoldilocksHits: number;
  tunnels: number;
  lastPhiNab: number;
  lastPhiTotal: number;
  lastCoherence: number;
  lastCurvePhiNab: number;
  meanStride: number;
  nonceSpan: number;
};

export function emptyConsciousStats(enabled: boolean, phiEvery: number, phiSource: ConsciousNonceStats["phiSource"]): ConsciousNonceStats {
  return {
    enabled,
    phiEvery,
    phiSource,
    goldilocksHits: 0,
    curveGoldilocksHits: 0,
    tunnels: 0,
    lastPhiNab: 0,
    lastPhiTotal: 0,
    lastCoherence: 0,
    lastCurvePhiNab: 0,
    meanStride: enabled ? 0 : 1,
    nonceSpan: 0,
  };
}
