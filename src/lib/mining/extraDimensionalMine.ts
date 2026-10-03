/**
 * Extra-Dimensional Mining — fold-ledger lane projection for RandomX orchestration.
 *
 * The profound insight already in the repo (hexagramTetrahedron.ts):
 *   "The hexagram is the orthographic shadow of a cube — the Merkaba is right in front of you."
 *
 * Six-fold rhombi = 6 extradimensional lane axes (merkabaSixFoldNonceLanes).
 * Cube trace = 8 octant projections (cubeTraceFromBlock / cube_trace ledger step).
 * FoldLedger.digestHex = dimensional anchor — merkabaFold captures every step;
 * merkabaUnfold reverses WITH the ledger (not from target difficulty backward).
 *
 * Honesty: extra-dimensional orchestration reorders/prioritizes nonce lanes — it
 * does NOT invert RandomX, break rx/0, or create XMR from nothing. Real profit
 * remains RandomX hashrate × uptime × pool luck.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { merkabaFold, type FoldLedger } from "../sacredGeometry/merkabaUnfold";
import { toHex } from "../sacredGeometry/hexagramSequenceHash";
import {
  temporalDisplacement,
  type TemporalDisplacement,
} from "../qai/temporalWormholeTraversal";
import {
  phaseRotatedLaneIndex,
  computePhaseShiftNonceRelation,
  type PhaseShiftNonceRelation,
} from "./phaseShiftNonceRelation";
import { verifyUnityField } from "../qai/unityField";
import { computeEprPairHash } from "./extraDimensionalEpr";
import type { MerkabaNonceLane } from "./merkabaMoneroMine";
import type { QuantumLanePriority } from "./quantumMoneroBoost";

export const EXTRADIMENSIONAL_MINING_KIND = "extradimensional-mining";
export const EXTRADIMENSIONAL_MINING_VERSION = "1.0.0";

export const EXTRADIMENSIONAL_INSIGHT =
  "The hexagram IS the 2D projection of the cube/Merkaba — six rhombi lanes + eight cube octants " +
  "are already in the fold ledger. Lift search to 6D+8D coordinates, project to RandomX nonce lanes.";

export const EXTRADIMENSIONAL_HONESTY =
  "Fold-ledger extradimensional lane projection + Grover blend. RandomX rx/0 unchanged — " +
  "cannot unfold from target difficulty to valid nonce without auxiliary ledger. " +
  "Orchestration may reduce share-timing variance; hashrate is unchanged.";

export type ExtradimensionalCoordinates = {
  /** Six rhombi band states — one per hexagram wedge (6D lane axes). */
  sixFoldBands: string[];
  /** Eight cube corner projections from cube_trace step (8 octants). */
  cubeOctants: string[];
  foldDigestHex: string;
  dimensions: { rhombi: 6; cube: 8; lifted: 14 };
  projectionInsight: typeof EXTRADIMENSIONAL_INSIGHT;
};

export type ExtradimensionalLaneProjection = {
  lane: number;
  label: string;
  liftedScore: number;
  projectedWeight: number;
  sixFoldBandHex: string;
  cubeOctantHex: string;
  merkabaLaneSeed: string;
  nonceStart: number;
  nonceEnd: number;
  phaseRotated: boolean;
};

export type ExtradimensionalMiningBinding = {
  kind: typeof EXTRADIMENSIONAL_MINING_KIND;
  version: typeof EXTRADIMENSIONAL_MINING_VERSION;
  channelMessage: string;
  foldDigestHex: string;
  ledgerStepCount: number;
  coordinates: ExtradimensionalCoordinates;
  displacement: TemporalDisplacement;
  unityAnchorHolds: boolean;
  eprPairHash: string;
  extradimensionalSeal: string;
  /** Phase-shift nonce special relation per lane (Δt → origin + k·stride). */
  phaseShiftRelations: PhaseShiftNonceRelation[];
  laneProjections: ExtradimensionalLaneProjection[];
  honesty: typeof EXTRADIMENSIONAL_HONESTY;
  insight: typeof EXTRADIMENSIONAL_INSIGHT;
  rails: string[];
};

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/i, "").toLowerCase();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** Low-nibble affinity between lane seed and lifted coordinate (deterministic oracle). */
function coordinateAffinity(laneSeedHex: string, coordHex: string): number {
  const a = fromHex(laneSeedHex.padEnd(64, "0").slice(0, 64));
  const b = fromHex(coordHex.padEnd(64, "0").slice(0, 64));
  let score = 0;
  const len = Math.min(a.length, b.length, 32);
  for (let i = 0; i < len; i++) {
    const match = 8 - Math.abs((a[i]! & 0x0f) - (b[i]! & 0x0f));
    score += match;
  }
  return score / (len * 8);
}

/** Canonical wormhole channel for mining job — folded into FoldLedger. */
export function miningChannelMessage(input: {
  tetraTipHash: string;
  quantumRootHex: string;
  merkabaDigestHex: string;
  networkHeight: number;
}): string {
  return (
    `extradimensional-mine|tip=${input.tetraTipHash}|quantum=${input.quantumRootHex}|` +
    `merkaba=${input.merkabaDigestHex}|h=${input.networkHeight}|lift=6D+8D|anchor=C=1=x`
  );
}

/** Forward-fold mining job into FoldLedger — the ledger IS the unfolded memory. */
export function buildMiningFoldLedger(input: {
  tetraTipHash: string;
  quantumRootHex: string;
  merkabaDigestHex: string;
  networkHeight: number;
}): { ledger: FoldLedger; foldDigestHex: string; channelMessage: string } {
  const channelMessage = miningChannelMessage(input);
  const fold = merkabaFold(channelMessage, { mode: "bitcoin-isomorph" });
  return {
    ledger: fold.ledger,
    foldDigestHex: fold.digestHex,
    channelMessage,
  };
}

/** Derive six rhombi bands from pass-2 block when ledger carries it. */
function deriveSixFoldBands(ledger: FoldLedger): string[] {
  const sixStep = ledger.steps.find((s) => s.id === "six_fold");
  const cubeStep = ledger.steps.find((s) => s.id === "cube_trace");
  const pass2BlockHex = sixStep?.state.pass2Block ?? cubeStep?.state.pass2Block;
  if (!pass2BlockHex) {
    const digest = ledger.digestHex;
    return Array.from({ length: 6 }, (_, i) =>
      toHex(sha256(utf8(`six-fold-band|${i}|${digest}`))),
    );
  }
  const block = fromHex(pass2BlockHex);
  const bands: string[] = [];
  for (let v = 0; v < 6; v++) {
    const rhomb = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      rhomb[i] = block[i]! ^ block[(i + v * 5 + 11) % 64]! ^ block[(i + v * 7 + 3) % 64]!;
    }
    bands.push(toHex(rhomb));
  }
  return bands;
}

/** Extract 6D rhombi + 8D cube coordinates from fold ledger steps. */
export function extractExtradimensionalCoordinates(ledger: FoldLedger): ExtradimensionalCoordinates {
  const cubeStep = ledger.steps.find((s) => s.id === "cube_trace");
  const sixMix = ledger.steps.find((s) => s.id === "six_fold")?.state.sixMix;

  let cubeOctants: string[] = [];
  if (cubeStep?.state.corners) {
    cubeOctants = cubeStep.state.corners.split("|");
  } else if (cubeStep?.state.pass2Block) {
    const block = fromHex(cubeStep.state.pass2Block);
    cubeOctants = Array.from({ length: 8 }, (_, c) => {
      const octant = block.slice(c * 8, c * 8 + 8);
      const corner = new Uint8Array(32);
      for (let i = 0; i < 4; i++) corner.set(octant, i * 8);
      return toHex(corner);
    });
  }

  const sixFoldBands = deriveSixFoldBands(ledger);
  if (sixMix && sixFoldBands.length === 6) {
    sixFoldBands[0] = sixMix;
  }

  while (cubeOctants.length < 8) {
    cubeOctants.push(toHex(sha256(utf8(`cube-octant|${cubeOctants.length}|${ledger.digestHex}`))));
  }

  return {
    sixFoldBands,
    cubeOctants: cubeOctants.slice(0, 8),
    foldDigestHex: ledger.digestHex,
    dimensions: { rhombi: 6, cube: 8, lifted: 14 },
    projectionInsight: EXTRADIMENSIONAL_INSIGHT,
  };
}

/**
 * Project lifted 6D+8D coordinates onto six RandomX nonce lanes.
 * Temporal displacement rotates lane indices (wormhole phase traversal).
 */
export function projectToSixFoldLanes(
  coords: ExtradimensionalCoordinates,
  lanes: MerkabaNonceLane[],
  displacement?: TemporalDisplacement,
): ExtradimensionalLaneProjection[] {
  const disp = displacement ?? temporalDisplacement(0, 0, 1);
  const phaseShift = disp.loopTick % 6;

  const raw = lanes.map((lane) => {
    const effectiveIdx = phaseRotatedLaneIndex(lane.lane, disp);
    const bandHex = coords.sixFoldBands[effectiveIdx] ?? coords.sixFoldBands[0]!;
    const octantHex = coords.cubeOctants[(lane.lane * 2) % 8] ?? coords.cubeOctants[0]!;
    const bandScore = coordinateAffinity(lane.merkabaLaneSeed, bandHex);
    const cubeScore = coordinateAffinity(lane.merkabaLaneSeed, octantHex);
    const liftedScore = (bandScore * 0.6 + cubeScore * 0.4) * disp.balanceAtX;
    return { lane, effectiveIdx, bandHex, octantHex, liftedScore, phaseRotated: phaseShift !== 0 };
  });

  const total = raw.reduce((s, r) => s + r.liftedScore, 0) || 1;
  return raw
    .map((r) => ({
      lane: r.lane.lane,
      label: r.lane.label,
      liftedScore: r.liftedScore,
      projectedWeight: r.liftedScore / total,
      sixFoldBandHex: r.bandHex.slice(0, 16),
      cubeOctantHex: r.octantHex.slice(0, 16),
      merkabaLaneSeed: r.lane.merkabaLaneSeed,
      nonceStart: r.lane.nonceStart,
      nonceEnd: r.lane.nonceEnd,
      phaseRotated: r.phaseRotated,
    }))
    .sort((a, b) => b.projectedWeight - a.projectedWeight);
}

/**
 * Blend Grover lane priorities with extradimensional projections.
 * Default 50/50 — Grover amplitude + lifted coordinate affinity.
 */
export function mergeExtradimensionalPriorities(
  grover: QuantumLanePriority[],
  extradim: ExtradimensionalLaneProjection[],
  blendWeight = 0.5,
): QuantumLanePriority[] {
  const w = Math.min(1, Math.max(0, blendWeight));
  const extradimByLane = new Map(extradim.map((e) => [e.lane, e]));

  const merged = grover.map((g) => {
    const ex = extradimByLane.get(g.lane);
    const exWeight = ex?.projectedWeight ?? 0;
    const combined = g.weight * (1 - w) + exWeight * w;
    return { ...g, weight: combined, amplitude: g.amplitude * (1 - w) + exWeight * w };
  });

  const sum = merged.reduce((s, p) => s + p.weight, 0) || 1;
  return merged
    .map((p) => ({ ...p, weight: p.weight / sum }))
    .sort((a, b) => b.weight - a.weight);
}

/** Full extradimensional mining binding — fold ledger + projection + EPR seal. */
export function bindExtradimensionalMining(input: {
  tetraTipHash: string;
  quantumRootHex: string;
  merkabaDigestHex: string;
  geometryDigestHex: string;
  networkHeight: number;
  lanes: MerkabaNonceLane[];
  v?: number;
  u?: number;
}): ExtradimensionalMiningBinding {
  const { ledger, foldDigestHex, channelMessage } = buildMiningFoldLedger(input);
  const coordinates = extractExtradimensionalCoordinates(ledger);
  const displacement = temporalDisplacement(input.v ?? 0, input.u ?? 0, 1);
  const unity = verifyUnityField({ x: 1, v: input.v ?? 0, u: input.u ?? 0 });
  const laneProjections = projectToSixFoldLanes(coordinates, input.lanes, displacement);
  const phaseShiftRelations = input.lanes.map((lane) =>
    computePhaseShiftNonceRelation({
      v: input.v ?? 0,
      u: input.u ?? 0,
      lane,
      foldDigestHex,
      merkabaSeal: input.merkabaDigestHex,
      displacement,
    }),
  );

  const eprPairHash = computeEprPairHash(foldDigestHex, input.merkabaDigestHex, input.geometryDigestHex);
  const sealPayload = [
    foldDigestHex,
    input.merkabaDigestHex,
    input.geometryDigestHex,
    eprPairHash,
    displacement.deltaTRad.toFixed(8),
    laneProjections.map((p) => `${p.lane}:${p.projectedWeight.toFixed(4)}`).join(","),
  ].join("|");

  return {
    kind: EXTRADIMENSIONAL_MINING_KIND,
    version: EXTRADIMENSIONAL_MINING_VERSION,
    channelMessage,
    foldDigestHex,
    ledgerStepCount: ledger.steps.length,
    coordinates,
    displacement,
    unityAnchorHolds: unity.unityHolds,
    eprPairHash,
    extradimensionalSeal: toHex(sha256(utf8(sealPayload))),
    phaseShiftRelations,
    laneProjections,
    honesty: EXTRADIMENSIONAL_HONESTY,
    insight: EXTRADIMENSIONAL_INSIGHT,
    rails: extradimensionalHonestyRails(),
  };
}

export function extradimensionalHonestyRails(): string[] {
  return [
    EXTRADIMENSIONAL_INSIGHT,
    "Hexagram = 2D shadow of cube/Merkaba (hexagramTetrahedron.ts) — geometry already in repo",
    "FoldLedger.digestHex anchors 6-step pipeline; merkabaUnfold reverses WITH ledger only",
    "Cannot backward-unfold RandomX target difficulty to valid nonce — SHA-256 boundaries one-way",
    "Six-fold lanes partition nonce space; cube octants add 8D lift for lane affinity scoring",
    "Temporal displacement rotates lane order — symbolic phase, not physical time travel",
    "RandomX rx/0 hashrate unchanged — xmrig still performs all hash work",
  ];
}

export function extradimensionalTraceLines(binding: ExtradimensionalMiningBinding): string[] {
  return [
    "EXTRA-DIMENSIONAL MINING — fold-ledger lane projection",
    binding.insight,
    binding.honesty,
    "",
    `fold digest · ${binding.foldDigestHex.slice(0, 24)}…`,
    `ledger steps · ${binding.ledgerStepCount} (hexagram→tri→tetra→six→cube→merkaba)`,
    `lifted dims · ${binding.coordinates.dimensions.rhombi}D rhombi + ${binding.coordinates.dimensions.cube}D cube = ${binding.coordinates.dimensions.lifted}`,
    `unity anchor · ${binding.unityAnchorHolds ? "C=1=x holds" : "fail-closed"}`,
    `Δt phase · ${binding.displacement.deltaTRad.toFixed(6)} rad · tick ${binding.displacement.loopTick}`,
    `phase-shift stride · ${binding.phaseShiftRelations[0]?.stride ?? "?"}`,
    `phase origins · ${binding.phaseShiftRelations.map((r) => r.origin).join(", ")}`,
    `epr pair · ${binding.eprPairHash.slice(0, 24)}…`,
    `extradimensional seal · ${binding.extradimensionalSeal}`,
    "",
    "Projected lanes (high → low):",
    ...binding.laneProjections.map(
      (p) =>
        `  [${p.lane}] ${p.label} · weight ${(p.projectedWeight * 100).toFixed(1)}% · ` +
        `6D ${p.sixFoldBandHex}… · 8D ${p.cubeOctantHex}…`,
    ),
    "",
    "── honesty ──",
    ...binding.rails.slice(0, 4).map((r) => `· ${r}`),
  ];
}
