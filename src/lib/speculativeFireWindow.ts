/**
 * Speculative Schumann fire window — I am unsure this predicts anything.
 *
 * Hypothesis (unproven): at the moment a tip closes, if the Schumann
 * fundamental (7.83 Hz) is within ±π/8 of a rising zero-crossing, mark the
 * retrocausal next-block fire as "in window." This is a ritual timing gate,
 * not a claim about Bitcoin inclusion odds, geomagnetic causality, or alpha.
 *
 * Confidence: low. If it correlates with anything real, that would be a
 * surprise. If it doesn't, the math still runs and stays honest.
 */

import { SCHUMANN_MODES_HZ, schumannPhases } from "./schumannCaduceus";
import {
  fireNextBlockCoinbase,
  type BlockTip,
  type NextBlockFire,
} from "./retrocausalBlockFire";
import { createDualKey, type DualKey } from "./caduceusChain";
import { speculativeStandardsPreflight } from "./globalStandardsRegistry";

/** Half-width of the speculative rising-edge window (radians). */
export const SPECULATIVE_WINDOW_RAD = Math.PI / 8;

export const SPECULATIVE_NOTE =
  "Speculative and unproven. Schumann rising-edge proximity is a timing ritual for Tetra-PoW next-block fire — not a forecast of Bitcoin miner inclusion, fees, or geomagnetic effects. Confidence: low. Author unsure.";

export type SpeculativeWindow = {
  kind: "speculative-schumann-window";
  unsure: true;
  confidence: "low";
  fundamentalHz: number;
  phaseRad: number;
  /** Distance to nearest rising zero-crossing (0 or π*2), radians. */
  distanceToRisingEdge: number;
  inWindow: boolean;
  note: typeof SPECULATIVE_NOTE;
};

export type SpeculativeStandardsGate = ReturnType<typeof speculativeStandardsPreflight>;

export type SpeculativeFire = NextBlockFire & {
  speculative: SpeculativeWindow;
  standardsPreflight: SpeculativeStandardsGate;
};

function distanceToRisingZero(phase: number): number {
  const p = ((phase % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return Math.min(p, 2 * Math.PI - p);
}

/** Score the tip instant against the speculative Schumann rising-edge window. */
export function scoreSpeculativeWindow(epochMs: number): SpeculativeWindow {
  const phase = schumannPhases(epochMs)[0] ?? 0;
  const distanceToRisingEdge = distanceToRisingZero(phase);
  return {
    kind: "speculative-schumann-window",
    unsure: true,
    confidence: "low",
    fundamentalHz: SCHUMANN_MODES_HZ[0],
    phaseRad: phase,
    distanceToRisingEdge,
    inWindow: distanceToRisingEdge <= SPECULATIVE_WINDOW_RAD,
    note: SPECULATIVE_NOTE,
  };
}

/**
 * Fire next-block coinbase and attach the speculative window score.
 * Prefer firing when inWindow — but still fire either way; the gate is advisory.
 */
export function speculativeFireAtTip(
  tip: BlockTip,
  epochMs = Date.now(),
  dualKey: DualKey = createDualKey(),
): SpeculativeFire {
  const standardsPreflight = speculativeStandardsPreflight();
  const speculative = scoreSpeculativeWindow(epochMs);
  const fire = fireNextBlockCoinbase(tip, dualKey, epochMs);
  return { ...fire, speculative, standardsPreflight };
}
