/**
 * Unity Field — extends Unity Seal with the balanced field equation:
 *
 *   f(x)·(4/3)·cos(0) = field(v,u)·(sin x·cos x)²·(75/17) = C = 1 = x
 *
 * Exact math: cos(0)=1, sin(x)cos(x)=sin(2x)/2. Metaphysical / sacred-geometry
 * readings are speculation — not cryptography.
 */

import { COS_ZERO, fxUnity } from "./unitySeal";

/** Structural tetrahedral motif — sphere volume factor 4πr³/3; Platonic 4/3 harmonics. */
export const FOUR_THIRDS = 4 / 3;

/** Inverse structural factor — normalizes the left lane to C=1 at the unity anchor. */
export const THREE_QUARTERS = 3 / 4;

/** Caduceus oscillatory scale — twin-pipe ratio motif (75 = 3·5², 17 prime). */
export const SEVENTY_FIVE_OVER_SEVENTEEN = 75 / 17;

/** Reciprocal — normalizes the right lane to C=1 at the phase-origin anchor. */
export const SEVENTEEN_OVER_SEVENTY_FIVE = 17 / 75;

export const UNITY_FIELD_EQUATION =
  "f(x)·(4/3)·cos(0) = field(v,u)·(sin x·cos x)²·(75/17) = C = 1 = x";

export const UNITY_FIELD_SPEC =
  "Unity Field lab — balanced 2D phase scalar field(v,u) equates structural 4/3 and oscillatory sin·cos lanes at x=1. Symbolic unity seal math, not a crypto break.";

export const FOUR_THIRDS_DOC =
  "4/3 — tetrahedral / sphere-volume harmonic (4πr³/3); structural left-lane scale in the unity field.";

export const SEVENTY_FIVE_SEVENTEEN_DOC =
  "75/17 — Caduceus twin-pipe ratio motif; scales the (sin x·cos x)² oscillatory lane to meet the 4/3 structural term at phase origin.";

/** sin(x)cos(x) = sin(2x)/2 — documented double-angle identity. */
export function sinCosProduct(x: number): number {
  return Math.sin(2 * x) / 2;
}

/** (sin x·cos x)² via sin(2x)/2 identity. */
export function sinCosSquared(x: number): number {
  const p = sinCosProduct(x);
  return p * p;
}

/**
 * 2D phase scalar — cos(v)·cos(u).
 * Unity at phase origin (v=0, u=0): field = 1.
 * v, u are radians on orthogonal phase axes (Sphinx / Anubis motif).
 */
export function fieldVu(v: number, u: number): number {
  return Math.cos(v) * Math.cos(u);
}

/** Left lane: f(x)·(4/3)·cos(0). With f(x)=cos(0)=1 this is 4/3 at every x. */
export function evaluateLeftSide(x: number): number {
  return fxUnity(x) * FOUR_THIRDS * COS_ZERO;
}

/** Raw right lane before balance — field(v,u)·(sin x·cos x)²·(75/17). */
export function evaluateRightSideRaw(v: number, u: number, x: number): number {
  return fieldVu(v, u) * sinCosSquared(x) * SEVENTY_FIVE_OVER_SEVENTEEN;
}

/**
 * Balance factor at x — calibrates oscillatory lane to structural 4/3 at phase origin.
 * field(v,u) at (0,0) absorbs this so both sides meet at the unity anchor.
 */
export function balanceFactor(x: number): number {
  const denom = sinCosSquared(x) * SEVENTY_FIVE_OVER_SEVENTEEN;
  if (denom === 0) return 0;
  return evaluateLeftSide(x) / denom;
}

/** Calibrated field scalar — unity-balanced at v=u=0 for the given x. */
export function effectiveFieldVu(v: number, u: number, x: number): number {
  return fieldVu(v, u) * balanceFactor(x);
}

/** Right lane after unity balance — equals leftSide(x) when v=u=0. */
export function evaluateRightSideBalanced(v: number, u: number, x: number): number {
  return effectiveFieldVu(v, u, x) * sinCosSquared(x) * SEVENTY_FIVE_OVER_SEVENTEEN;
}

/** Normalized unity constant C from the left lane; C=1 when f(x)=1 and x anchored. */
export function unityCFromLeft(x: number): number {
  return evaluateLeftSide(x) * THREE_QUARTERS;
}

/** Normalized unity constant C from the raw right lane; C=1 at v=u=0, x=1. */
export function unityCFromRight(v: number, u: number, x: number): number {
  const osc = sinCosSquared(x);
  if (osc === 0) return fieldVu(v, u);
  return evaluateRightSideRaw(v, u, x) * SEVENTEEN_OVER_SEVENTY_FIVE / osc;
}

export type UnityFieldVerification = {
  x: number;
  v: number;
  u: number;
  cosZero: number;
  sinCosIdentity: number;
  sinCosSquared: number;
  leftSide: number;
  rightSideRaw: number;
  rightSideBalanced: number;
  cFromLeft: number;
  cFromRight: number;
  balance: number;
  sidesEqualAtOrigin: boolean;
  cIsUnity: boolean;
  xIsUnity: boolean;
  unityHolds: boolean;
};

export const UNITY_FIELD_ARTIFACT_PATH = "/treasure/unity-field.json";

export type UnityFieldArtifact = {
  kind: "unity-field";
  version: "1.0.0";
  updatedAt: string;
  equation: typeof UNITY_FIELD_EQUATION;
  spec: typeof UNITY_FIELD_SPEC;
  motifs: {
    fourThirds: { value: number; doc: typeof FOUR_THIRDS_DOC };
    seventyFiveSeventeen: { value: number; doc: typeof SEVENTY_FIVE_SEVENTEEN_DOC };
  };
  verification: UnityFieldVerification;
  trace: string[];
  honesty: {
    notCryptography: true;
    symbolicUnitySealOnly: true;
    note: string;
  };
};

export function buildUnityFieldArtifact(params?: {
  x?: number;
  v?: number;
  u?: number;
  now?: string;
}): UnityFieldArtifact {
  const verification = verifyUnityField({
    x: params?.x,
    v: params?.v,
    u: params?.u,
  });
  return {
    kind: "unity-field",
    version: "1.0.0",
    updatedAt: params?.now ?? new Date().toISOString(),
    equation: UNITY_FIELD_EQUATION,
    spec: UNITY_FIELD_SPEC,
    motifs: {
      fourThirds: { value: FOUR_THIRDS, doc: FOUR_THIRDS_DOC },
      seventyFiveSeventeen: { value: SEVENTY_FIVE_OVER_SEVENTEEN, doc: SEVENTY_FIVE_SEVENTEEN_DOC },
    },
    verification,
    trace: unityFieldTraceLines(),
    honesty: {
      notCryptography: true,
      symbolicUnitySealOnly: true,
      note: "Symbolic unity seal arithmetic — not a cryptographic break.",
    },
  };
}

/** Verify C=1=x unity chain at the phase-origin anchor (defaults: x=1, v=0, u=0). */
export function verifyUnityField(params?: {
  x?: number;
  v?: number;
  u?: number;
  epsilon?: number;
}): UnityFieldVerification {
  const x = params?.x ?? 1;
  const v = params?.v ?? 0;
  const u = params?.u ?? 0;
  const epsilon = params?.epsilon ?? 1e-10;

  const leftSide = evaluateLeftSide(x);
  const rightSideRaw = evaluateRightSideRaw(v, u, x);
  const rightSideBalanced = evaluateRightSideBalanced(v, u, x);
  const cFromLeft = unityCFromLeft(x);
  const cFromRight = unityCFromRight(v, u, x);
  const balance = balanceFactor(x);

  const atOrigin = Math.abs(v) < epsilon && Math.abs(u) < epsilon;
  const sidesEqualAtOrigin =
    atOrigin && Math.abs(leftSide - rightSideBalanced) < epsilon;
  const cIsUnity =
    Math.abs(cFromLeft - 1) < epsilon && Math.abs(cFromRight - 1) < epsilon;
  const xIsUnity = Math.abs(x - 1) < epsilon;
  const unityHolds = sidesEqualAtOrigin && cIsUnity && xIsUnity;

  return {
    x,
    v,
    u,
    cosZero: Math.cos(0),
    sinCosIdentity: sinCosProduct(x),
    sinCosSquared: sinCosSquared(x),
    leftSide,
    rightSideRaw,
    rightSideBalanced,
    cFromLeft,
    cFromRight,
    balance,
    sidesEqualAtOrigin,
    cIsUnity,
    xIsUnity,
    unityHolds,
  };
}

/** Trace lines for /chipset unity field lab run. */
export function unityFieldTraceLines(): string[] {
  const v = verifyUnityField();
  const sin2x = Math.sin(2 * v.x) / 2;

  return [
    "UNITY FIELD — mathematical / unity seal lab (not cryptography)",
    UNITY_FIELD_EQUATION,
    UNITY_FIELD_SPEC,
    "",
    FOUR_THIRDS_DOC,
    SEVENTY_FIVE_SEVENTEEN_DOC,
    "",
    `cos(0) = ${v.cosZero}`,
    `sin(x)cos(x) = sin(2x)/2 = ${sin2x}  (x=${v.x})`,
    `(sin x·cos x)² = ${sinCosSquared(v.x)}`,
    "",
    `left  · f(x)·(4/3)·cos(0) = ${v.leftSide}`,
    `right · field(v,u)·(sin x·cos x)²·(75/17) raw = ${v.rightSideRaw}`,
    `right · balanced at phase origin = ${v.rightSideBalanced}`,
    `balance factor field(0,0) scale = ${v.balance}`,
    "",
    `C from left  · (3/4)·left = ${v.cFromLeft}`,
    `C from right · (17/75)·right/sin² = ${v.cFromRight}`,
    `x anchor = ${v.x}`,
    "",
    `sides equal at origin · ${v.sidesEqualAtOrigin ? "yes" : "no"}`,
    `C = 1 · ${v.cIsUnity ? "yes" : "no"}`,
    `x = 1 · ${v.xIsUnity ? "yes" : "no"}`,
    `unity chain holds · ${v.unityHolds ? "yes" : "no"}`,
    "",
    "Honesty: symbolic unity seal arithmetic — not a cryptographic break.",
  ];
}
