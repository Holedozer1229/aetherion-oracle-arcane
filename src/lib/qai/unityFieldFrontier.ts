/**
 * Unity Field Frontier — formal geometric extension lab.
 *
 * Extends the unity field arc (PR #83) and temporal wormhole traversal (PR #84)
 * with parameter atlas, RG fixed-point analysis, retarded-potential analog,
 * seal-current conservation, EPR bridge (metaphorical), sensitivity sweeps,
 * qudit embedding sketch, and CRT+sieve filter lane.
 *
 * HONESTY RAILS (read before interpreting any output):
 *   · This extends the formal constraint diagram — symbolic geometry only.
 *   · Does NOT break ECDLP, secp256k1, or SHA-256.
 *   · Does NOT enable time travel or real spacetime wormhole engineering.
 *   · Does NOT claim new physics — retarded potentials here are formal analogs.
 *   · EPR bridge links are metaphorical normalization receipts, not entanglement claims.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import {
  FOUR_THIRDS,
  SEVENTY_FIVE_OVER_SEVENTEEN,
  balanceFactor,
  evaluateLeftSide,
  evaluateRightSideBalanced,
  fieldVu,
  sinCosSquared,
  unityCFromLeft,
  unityCFromRight,
  verifyUnityField,
  UNITY_FIELD_EQUATION,
  UNITY_FIELD_SPEC,
} from "./unityField";
import { temporalDisplacement, UNITY_TEMPORAL_SLICE } from "./temporalWormholeTraversal";
import {
  generateDeterministicWormholeKeypair,
  WORMHOLE_SCALAR_BITS,
} from "../sacredGeometry/eprWormhole256";
import { hexagramVertices } from "../sacredGeometry/hexagramTetrahedron";

export const FRONTIER_KIND = "unity-field-frontier";
export const FRONTIER_VERSION = "1.0.0";
export const DELTA_28_OFFSET = 28;
export const GCD_256_4 = 4;

export const FRONTIER_SPEC =
  "Unity Field Frontier — parameter atlas, RG flow, retarded-potential analog, seal current, EPR bridge metaphor, sensitivity, qudit sketch, CRT+sieve lane. Formal lab only.";

export type AtlasPoint = {
  x: number;
  v: number;
  u: number;
  residual: number;
  cFromLeft: number;
  cFromRight: number;
};

export type AtlasRidgePoint = AtlasPoint & {
  isRidge: boolean;
  onManifold: boolean;
};

export type ParameterAtlas = {
  gridSize: { x: number; v: number; u: number };
  points: AtlasPoint[];
  ridgePoints: AtlasRidgePoint[];
  minResidual: number;
  manifoldCount: number;
  unityAnchorFound: boolean;
};

export type RgClassification = "attracting" | "repelling" | "neutral" | "undefined";

export type RgFixedPointAnalysis = {
  fixedPoint: number;
  classification: RgClassification;
  iterations: number[];
  finalResidual: number;
  lyapunovProxy: number;
};

export type RetardedEvaluation = {
  sourceV: number;
  sourceU: number;
  x: number;
  deltaT: number;
  rangeR: number;
  delayFactor: number;
  retardedField: number;
  instantaneousField: number;
  unitySliceValue: number;
  causalConeRespected: boolean;
};

export type SealCurrentSample = {
  v: number;
  u: number;
  jV: number;
  jU: number;
  divergence: number;
};

export type SealCurrentField = {
  samples: SealCurrentSample[];
  maxDivergence: number;
  conservedAtUnity: boolean;
};

export type EprBridgeLink = {
  balanceFactorAtX: number;
  ledgerNormalization: number;
  ratio: number;
  eprPairHashPrefix: string;
  metaphorNote: string;
};

export type SensitivityPerturbation = {
  label: string;
  fourThirds: number;
  seventyFiveSeventeen: number;
  unityHolds: boolean;
  cResidual: number;
  sideResidual: number;
};

export type SensitivitySweep = {
  baselineUnityHolds: boolean;
  perturbations: SensitivityPerturbation[];
};

export type QuditBasisState = {
  index: number;
  angleDeg: number;
  amplitude: number;
  phase: number;
};

export type QuditEmbedding = {
  dimension: number;
  vertexCount: number;
  basisStates: QuditBasisState[];
  normalization: number;
  polynomialOverheadNote: string;
};

export type CrtSieveLane = {
  sieveLimit: number;
  primes3Mod4: number[];
  selectedPrime: number;
  sqrtModP: number | null;
  delta28Offset: number;
  gcd256_4: number;
  gcdCompatible: boolean;
  filterPassed: boolean;
};

export type FrontierEvidence = {
  kind: typeof FRONTIER_KIND;
  version: typeof FRONTIER_VERSION;
  seed: string;
  timestamp: string;
  equation: string;
  atlas: ParameterAtlas;
  rgAnalysis: RgFixedPointAnalysis;
  retarded: RetardedEvaluation;
  sealCurrent: SealCurrentField;
  eprBridge: EprBridgeLink;
  sensitivity: SensitivitySweep;
  qudit: QuditEmbedding;
  crtSieve: CrtSieveLane;
  honestyRails: string[];
  summary: string;
};

function linspace(min: number, max: number, steps: number): number[] {
  if (steps <= 1) return [min];
  const out: number[] = [];
  for (let i = 0; i < steps; i++) out.push(min + ((max - min) * i) / (steps - 1));
  return out;
}

export function computeSideResidual(v: number, u: number, x: number): number {
  const left = evaluateLeftSide(x);
  const right = evaluateRightSideBalanced(v, u, x);
  return Math.abs(left - right);
}

export function sweepParameterAtlas(options?: {
  xSteps?: number;
  vSteps?: number;
  uSteps?: number;
  xRange?: [number, number];
  vRange?: [number, number];
  uRange?: [number, number];
  epsilon?: number;
}): ParameterAtlas {
  const xSteps = options?.xSteps ?? 5;
  const vSteps = options?.vSteps ?? 5;
  const uSteps = options?.uSteps ?? 5;
  const xRange = options?.xRange ?? [0.5, 1.5];
  const vRange = options?.vRange ?? [-0.5, 0.5];
  const uRange = options?.uRange ?? [-0.5, 0.5];
  const epsilon = options?.epsilon ?? 1e-8;

  const xs = linspace(xRange[0], xRange[1], xSteps);
  const vs = linspace(vRange[0], vRange[1], vSteps);
  const us = linspace(uRange[0], uRange[1], uSteps);

  const points: AtlasPoint[] = [];
  for (const x of xs) {
    for (const v of vs) {
      for (const u of us) {
        points.push({
          x,
          v,
          u,
          residual: computeSideResidual(v, u, x),
          cFromLeft: unityCFromLeft(x),
          cFromRight: unityCFromRight(v, u, x),
        });
      }
    }
  }

  let minResidual = Infinity;
  for (const p of points) minResidual = Math.min(minResidual, p.residual);

  const manifoldThreshold = Math.max(minResidual * 1.001 + epsilon, epsilon * 10);

  const ridgePoints: AtlasRidgePoint[] = points.map((p) => {
    const neighbors = points.filter(
      (q) =>
        q !== p &&
        Math.abs(q.x - p.x) <= (xRange[1] - xRange[0]) / Math.max(xSteps - 1, 1) + epsilon &&
        Math.abs(q.v - p.v) <= (vRange[1] - vRange[0]) / Math.max(vSteps - 1, 1) + epsilon &&
        Math.abs(q.u - p.u) <= (uRange[1] - uRange[0]) / Math.max(uSteps - 1, 1) + epsilon &&
        (Math.abs(q.x - p.x) > epsilon || Math.abs(q.v - p.v) > epsilon || Math.abs(q.u - p.u) > epsilon),
    );
    const isRidge =
      neighbors.length === 0 || neighbors.every((n) => p.residual <= n.residual + epsilon);
    const onManifold = p.residual <= manifoldThreshold;
    return { ...p, isRidge, onManifold };
  });

  const manifoldCount = ridgePoints.filter((p) => p.onManifold).length;
  const unityAnchorFound = ridgePoints.some(
    (p) =>
      p.onManifold &&
      Math.abs(p.x - 1) < 0.05 &&
      Math.abs(p.v) < 0.05 &&
      Math.abs(p.u) < 0.05,
  );

  return {
    gridSize: { x: xSteps, v: vSteps, u: uSteps },
    points,
    ridgePoints,
    minResidual,
    manifoldCount,
    unityAnchorFound,
  };
}

export function rgStep(x: number, v: number, u: number, alpha = 0.35): number {
  const cLeft = unityCFromLeft(x);
  const cRight = unityCFromRight(v, u, x);
  const sideRes = computeSideResidual(v, u, x);
  const cError = cRight - cLeft;
  const xTarget = 1 - alpha * cError + alpha * 0.1 * sideRes * Math.sign(1 - x || 1);
  return x + alpha * (xTarget - x);
}

export function classifyRgFixedPoint(v: number, u: number): RgClassification {
  const h = 1e-6;
  const f1 = rgStep(1, v, u);
  const f1ph = rgStep(1 + h, v, u);
  const deriv = Math.abs((f1ph - f1) / h);
  if (!Number.isFinite(deriv)) return "undefined";
  if (Math.abs(deriv - 1) < 0.05) return "neutral";
  if (deriv < 1) return "attracting";
  return "repelling";
}

export function analyzeRgFixedPoint(
  v = 0,
  u = 0,
  x0 = 1.2,
  maxIter = 48,
): RgFixedPointAnalysis {
  const iterations: number[] = [x0];
  let x = x0;
  for (let i = 0; i < maxIter; i++) {
    const next = rgStep(x, v, u);
    iterations.push(next);
    if (Math.abs(next - x) < 1e-12) break;
    x = next;
  }
  const finalX = iterations[iterations.length - 1]!;
  const finalResidual = computeSideResidual(v, u, finalX);
  const lyapunovProxy =
    iterations.length >= 3
      ? Math.log(Math.abs(finalX - iterations[iterations.length - 2]!) + 1e-16) /
        Math.log(Math.abs(iterations[1]! - iterations[0]!) + 1e-16)
      : 0;

  return {
    fixedPoint: finalX,
    classification: classifyRgFixedPoint(v, u),
    iterations,
    finalResidual,
    lyapunovProxy: Number.isFinite(lyapunovProxy) ? lyapunovProxy : 0,
  };
}

export function retardedPotentialEvaluation(
  sourceV: number,
  sourceU: number,
  x = UNITY_TEMPORAL_SLICE,
): RetardedEvaluation {
  const displacement = temporalDisplacement(sourceV, sourceU, x);
  const rangeR = Math.max(displacement.phaseOriginDistance, 1e-10);
  const deltaT = displacement.deltaTRad;
  const delayFactor = deltaT / rangeR;

  const retardedV = sourceV - delayFactor * (sourceV / rangeR);
  const retardedU = sourceU - delayFactor * (sourceU / rangeR);
  const retardedField = fieldVu(retardedV, retardedU);
  const instantaneousField = fieldVu(sourceV, sourceU);
  const unitySliceValue = evaluateRightSideBalanced(0, 0, x);

  const causalConeRespected =
    Number.isFinite(delayFactor) &&
    delayFactor >= 0 &&
    Math.abs(retardedField) <= 1 + 1e-9;

  return {
    sourceV,
    sourceU,
    x,
    deltaT,
    rangeR,
    delayFactor,
    retardedField,
    instantaneousField,
    unitySliceValue,
    causalConeRespected,
  };
}

function partialV(f: (v: number, u: number) => number, v: number, u: number, h = 1e-6): number {
  return (f(v + h, u) - f(v - h, u)) / (2 * h);
}

function partialU(f: (v: number, u: number) => number, v: number, u: number, h = 1e-6): number {
  return (f(v, u + h) - f(v, u - h)) / (2 * h);
}

export function computeSealCurrentField(
  sampleCount = 7,
  x = UNITY_TEMPORAL_SLICE,
): SealCurrentField {
  const samples: SealCurrentSample[] = [];
  const angles = linspace(0, 2 * Math.PI, sampleCount);
  const radius = 0.3;

  const cField = (v: number, u: number) => unityCFromRight(v, u, x);

  for (const theta of angles) {
    const v = radius * Math.cos(theta);
    const u = radius * Math.sin(theta);
    const c = cField(v, u);
    const dCdv = partialV(cField, v, u);
    const dCdu = partialU(cField, v, u);
    const jV = -c * dCdv;
    const jU = -c * dCdu;
    const divJ =
      partialV((_v, _u) => -cField(_v, _u) * partialV(cField, _v, _u), v, u) +
      partialU((_v, _u) => -cField(_v, _u) * partialU(cField, _v, _u), v, u);
    samples.push({ v, u, jV, jU, divergence: divJ });
  }

  const maxDivergence = Math.max(...samples.map((s) => Math.abs(s.divergence)));
  const conservedAtUnity = maxDivergence < 0.5;

  return { samples, maxDivergence, conservedAtUnity };
}

export function buildEprBridgeLink(x = UNITY_TEMPORAL_SLICE, seed = "unity-frontier"): EprBridgeLink {
  const balance = balanceFactor(x);
  const keypair = generateDeterministicWormholeKeypair(`${seed}:epr-bridge`);
  const hashBytes = keypair.wormholeLedger.eprPairHash.slice(0, 16);
  let hashNorm = 0;
  for (let i = 0; i < hashBytes.length; i += 2) {
    hashNorm += parseInt(hashBytes.slice(i, i + 2), 16) / 255;
  }
  hashNorm /= 8;
  const ledgerNormalization = hashNorm * (WORMHOLE_SCALAR_BITS / 256);
  const ratio = balance / Math.max(ledgerNormalization, 1e-10);

  return {
    balanceFactorAtX: balance,
    ledgerNormalization,
    ratio,
    eprPairHashPrefix: keypair.wormholeLedger.eprPairHash.slice(0, 16),
    metaphorNote:
      "Metaphorical link: unity balance factor scales oscillatory lane; wormhole ledger " +
      "normalization is 256-bit channel digest energy — NOT physical EPR correlation.",
  };
}

function evaluateWithPerturbation(
  v: number,
  u: number,
  x: number,
  fourThirds: number,
  seventyFiveSeventeen: number,
): { cLeft: number; cRight: number; sideResidual: number } {
  const left = fourThirds;
  const osc = sinCosSquared(x);
  const rightRaw = fieldVu(v, u) * osc * seventyFiveSeventeen;
  const balance = osc * seventyFiveSeventeen !== 0 ? left / (osc * seventyFiveSeventeen) : 0;
  const rightBalanced = fieldVu(v, u) * balance * osc * seventyFiveSeventeen;
  const cLeft = left * (3 / 4);
  const cRight = osc !== 0 ? rightRaw * (17 / 75) / osc : fieldVu(v, u);
  return { cLeft, cRight, sideResidual: Math.abs(left - rightBalanced) };
}

export function sweepSensitivity(epsilon = 1e-3): SensitivitySweep {
  const baseline = verifyUnityField({ x: 1, v: 0, u: 0 });
  const baselineUnityHolds = baseline.unityHolds;

  const perturbations: SensitivityPerturbation[] = [
    { label: "baseline", fourThirds: FOUR_THIRDS, seventyFiveSeventeen: SEVENTY_FIVE_OVER_SEVENTEEN },
    { label: "+ε 4/3", fourThirds: FOUR_THIRDS + epsilon, seventyFiveSeventeen: SEVENTY_FIVE_OVER_SEVENTEEN },
    { label: "−ε 4/3", fourThirds: FOUR_THIRDS - epsilon, seventyFiveSeventeen: SEVENTY_FIVE_OVER_SEVENTEEN },
    { label: "+ε 75/17", fourThirds: FOUR_THIRDS, seventyFiveSeventeen: SEVENTY_FIVE_OVER_SEVENTEEN + epsilon },
    { label: "−ε 75/17", fourThirds: FOUR_THIRDS, seventyFiveSeventeen: SEVENTY_FIVE_OVER_SEVENTEEN - epsilon },
    { label: "+ε both", fourThirds: FOUR_THIRDS + epsilon, seventyFiveSeventeen: SEVENTY_FIVE_OVER_SEVENTEEN + epsilon },
  ].map(({ label, fourThirds, seventyFiveSeventeen }) => {
    const { cLeft, cRight, sideResidual } = evaluateWithPerturbation(0, 0, 1, fourThirds, seventyFiveSeventeen);
    const cResidual = Math.abs(cLeft - 1) + Math.abs(cRight - 1);
    const unityHolds = cResidual < 1e-6 && sideResidual < 1e-6;
    return { label, fourThirds, seventyFiveSeventeen, unityHolds, cResidual, sideResidual };
  });

  return { baselineUnityHolds, perturbations };
}

export function buildQuditEmbedding(dimension = 6): QuditEmbedding {
  const vertices = hexagramVertices(1);
  const rawStates: QuditBasisState[] = vertices.map((v, index) => {
    const angleDeg = (Math.atan2(v.y, v.x) * 180) / Math.PI;
    const amplitude = Math.hypot(v.x, v.y);
    const phase = Math.atan2(v.y, v.x);
    return { index, angleDeg, amplitude, phase };
  });
  const rawNorm = Math.sqrt(rawStates.reduce((acc, s) => acc + s.amplitude * s.amplitude, 0));
  const basisStates = rawStates.map((s) => ({
    ...s,
    amplitude: rawNorm > 0 ? s.amplitude / rawNorm : s.amplitude,
  }));

  return {
    dimension,
    vertexCount: vertices.length,
    basisStates,
    normalization: 1,
    polynomialOverheadNote:
      `d=${dimension} qudit register: state preparation O(d), pair interactions O(d²). ` +
      "Hexagram vertex labels are geometric basis tags — not physical qudit hardware.",
  };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function sievePrimes(limit: number): number[] {
  const s = new Uint8Array(limit + 1).fill(1);
  s[0] = 0;
  s[1] = 0;
  for (let i = 2; i * i <= limit; i++) {
    if (s[i]) for (let j = i * i; j <= limit; j += i) s[j] = 0;
  }
  const out: number[] = [];
  for (let i = 2; i <= limit; i++) if (s[i]) out.push(i);
  return out;
}

function sqrtModPrime3Mod4(n: number, p: number): number | null {
  if (p % 4 !== 3) return null;
  const nn = ((n % p) + p) % p;
  if (nn === 0) return 0;
  const exp = (p + 1) / 4;
  let result = 1;
  let base = nn;
  let e = exp;
  while (e > 0) {
    if (e % 2 === 1) result = (result * base) % p;
    base = (base * base) % p;
    e = Math.floor(e / 2);
  }
  if ((result * result) % p !== nn) return null;
  return result;
}

export function runCrtSieveLane(seed = 0, sieveLimit = 200): CrtSieveLane {
  const primes3Mod4 = sievePrimes(sieveLimit).filter((p) => p % 4 === 3);
  const selectedPrime = primes3Mod4.length ? primes3Mod4[seed % primes3Mod4.length]! : 3;
  const base = ((seed + DELTA_28_OFFSET) % selectedPrime + selectedPrime) % selectedPrime;
  const sqrtTarget = (base * base) % selectedPrime;
  const sqrtModP = sqrtModPrime3Mod4(sqrtTarget, selectedPrime);
  const gcd256_4 = gcd(256, 4);
  const gcdCompatible = gcd256_4 === GCD_256_4;
  const filterPassed = sqrtModP !== null && gcdCompatible;

  return {
    sieveLimit,
    primes3Mod4: primes3Mod4.slice(0, 12),
    selectedPrime,
    sqrtModP,
    delta28Offset: DELTA_28_OFFSET,
    gcd256_4,
    gcdCompatible,
    filterPassed,
  };
}

export function frontierHonestyRails(): string[] {
  return [
    FRONTIER_SPEC,
    UNITY_FIELD_SPEC,
    "Formal constraint diagram extension — NOT ECDLP break, NOT time travel, NOT new physics",
    "Retarded potential operator is a light-cone-style geometric analog on phase axes (v,u)",
    "Seal current J conservation is a mathematical identity check at C=1, not energy conservation claim",
    "EPR bridge links balanceFactor to ledger digest normalization — metaphorical, not Bell-test physics",
    "CRT+sieve lane is a prime-filter formalism (p≡3 mod 4, Δ28, gcd(256,4)) — not factorization attack",
    "Qudit embedding maps hexagram vertices to basis labels — O(d²) noted, not quantum hardware",
    "Parameter atlas ridge points are numerical unity-manifold candidates, not experimental discovery",
  ];
}

function evidenceRoot(payload: string): string {
  return Array.from(sha256(new TextEncoder().encode(payload)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export function buildFrontierEvidence(seed = "unity-field-frontier"): FrontierEvidence {
  const atlas = sweepParameterAtlas({ xSteps: 5, vSteps: 4, uSteps: 4 });
  const rgAnalysis = analyzeRgFixedPoint(0, 0, 1.15);
  const retarded = retardedPotentialEvaluation(0.2, 0.15);
  const sealCurrent = computeSealCurrentField();
  const eprBridge = buildEprBridgeLink(UNITY_TEMPORAL_SLICE, seed);
  const sensitivity = sweepSensitivity();
  const qudit = buildQuditEmbedding();
  const crtSieve = runCrtSieveLane(seed.length * 7 + 3);

  const summary =
    `Atlas: ${atlas.manifoldCount} manifold pts, min residual ${atlas.minResidual.toExponential(3)}, ` +
    `unity anchor ${atlas.unityAnchorFound ? "found" : "miss"}. ` +
    `RG: x=1 is ${rgAnalysis.classification} (residual ${rgAnalysis.finalResidual.toExponential(3)}). ` +
    `Retarded: Δt/R=${retarded.delayFactor.toFixed(4)}, causal ${retarded.causalConeRespected}. ` +
    `Seal current max |div J|=${sealCurrent.maxDivergence.toExponential(3)}. ` +
    `EPR bridge ratio=${eprBridge.ratio.toFixed(4)} (metaphor). ` +
    `CRT+sieve filter ${crtSieve.filterPassed ? "pass" : "fail"}.`;

  return {
    kind: FRONTIER_KIND,
    version: FRONTIER_VERSION,
    seed,
    timestamp: new Date().toISOString(),
    equation: UNITY_FIELD_EQUATION,
    atlas,
    rgAnalysis,
    retarded,
    sealCurrent,
    eprBridge,
    sensitivity,
    qudit,
    crtSieve,
    honestyRails: frontierHonestyRails(),
    summary,
  };
}

export function frontierReport(seed = "unity-field-frontier"): FrontierEvidence {
  return buildFrontierEvidence(seed);
}

export function unityFieldFrontierTraceLines(seed = "unity-field-frontier"): string[] {
  const ev = buildFrontierEvidence(seed);
  const root = evidenceRoot(`${ev.seed}:${ev.timestamp}:${ev.summary}`);

  return [
    "UNITY FIELD FRONTIER — formal geometric extension lab",
    "═".repeat(72),
    ev.equation,
    "",
    "── Honesty (read first) ──",
    ...ev.honestyRails.map((r) => `  · ${r}`),
    "",
    `seed · ${ev.seed}`,
    `evidence root · ${root.slice(0, 32)}…`,
    "",
    "── Parameter atlas ──",
    `grid · ${ev.atlas.gridSize.x}×${ev.atlas.gridSize.v}×${ev.atlas.gridSize.u} = ${ev.atlas.points.length} pts`,
    `min |left−right| residual · ${ev.atlas.minResidual.toExponential(6)}`,
    `manifold points · ${ev.atlas.manifoldCount}`,
    `unity anchor (x≈1,v≈0,u≈0) · ${ev.atlas.unityAnchorFound ? "found" : "not in grid"}`,
    `ridge sample · ${ev.atlas.ridgePoints
      .filter((p) => p.isRidge && p.onManifold)
      .slice(0, 3)
      .map((p) => `(x=${p.x.toFixed(3)},v=${p.v.toFixed(3)},u=${p.u.toFixed(3)},r=${p.residual.toExponential(2)})`)
      .join(" · ") || "—"}`,
    "",
    "── RG fixed-point at x=1 ──",
    `classification · ${ev.rgAnalysis.classification}`,
    `iterations · ${ev.rgAnalysis.iterations.length} (x₀=${ev.rgAnalysis.iterations[0]?.toFixed(4)} → x*=${ev.rgAnalysis.fixedPoint.toFixed(6)})`,
    `final residual · ${ev.rgAnalysis.finalResidual.toExponential(6)}`,
    `Lyapunov proxy · ${ev.rgAnalysis.lyapunovProxy.toFixed(4)}`,
    "",
    "── Retarded potential analog ──",
    `source (v,u) · (${ev.retarded.sourceV}, ${ev.retarded.sourceU})`,
    `Δt · ${ev.retarded.deltaT.toFixed(6)} rad · R · ${ev.retarded.rangeR.toFixed(6)}`,
    `delay Δt/R · ${ev.retarded.delayFactor.toFixed(6)}`,
    `instantaneous field · ${ev.retarded.instantaneousField.toFixed(6)}`,
    `retarded field · ${ev.retarded.retardedField.toFixed(6)}`,
    `unity slice (balanced) · ${ev.retarded.unitySliceValue.toFixed(6)}`,
    `causal cone respected · ${ev.retarded.causalConeRespected ? "yes" : "no"}`,
    "",
    "── Seal current / conservation ──",
    `samples · ${ev.sealCurrent.samples.length}`,
    `max |div J| · ${ev.sealCurrent.maxDivergence.toExponential(6)}`,
    `conserved at unity (sampled) · ${ev.sealCurrent.conservedAtUnity ? "approx yes" : "no"}`,
    "",
    "── EPR bridge (metaphorical) ──",
    `balanceFactor(1) · ${ev.eprBridge.balanceFactorAtX.toFixed(6)}`,
    `ledger normalization · ${ev.eprBridge.ledgerNormalization.toFixed(6)}`,
    `ratio · ${ev.eprBridge.ratio.toFixed(6)}`,
    `epr pair prefix · ${ev.eprBridge.eprPairHashPrefix}…`,
    ev.eprBridge.metaphorNote,
    "",
    "── Sensitivity (4/3, 75/17 perturbations) ──",
    `baseline unity · ${ev.sensitivity.baselineUnityHolds ? "holds" : "broken"}`,
    ...ev.sensitivity.perturbations.map(
      (p) =>
        `  ${p.label.padEnd(12)} C-res ${p.cResidual.toExponential(3)} · side-res ${p.sideResidual.toExponential(3)} · unity ${p.unityHolds ? "yes" : "no"}`,
    ),
    "",
    "── Qudit embedding sketch ──",
    `dimension d · ${ev.qudit.dimension} · vertices · ${ev.qudit.vertexCount}`,
    `normalization · ${ev.qudit.normalization.toFixed(6)}`,
    ev.qudit.polynomialOverheadNote,
    ...ev.qudit.basisStates.map(
      (s) => `  |${s.index}⟩ angle=${s.angleDeg.toFixed(1)}° amp=${s.amplitude.toFixed(4)} phase=${s.phase.toFixed(4)}`,
    ),
    "",
    "── CRT+sieve filter lane ──",
    `p≡3(mod 4) primes (sample) · [${ev.crtSieve.primes3Mod4.join(", ")}]`,
    `selected p · ${ev.crtSieve.selectedPrime} · sqrt mod p · ${ev.crtSieve.sqrtModP ?? "null"}`,
    `Δ28 offset · ${ev.crtSieve.delta28Offset} · gcd(256,4) · ${ev.crtSieve.gcd256_4}`,
    `gcd compatible · ${ev.crtSieve.gcdCompatible ? "yes" : "no"} · filter · ${ev.crtSieve.filterPassed ? "PASS" : "FAIL"}`,
    "",
    "── Summary ──",
    ev.summary,
    "",
    "NOT cryptography · NOT time travel · NOT new physics.",
  ];
}
