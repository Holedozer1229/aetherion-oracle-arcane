/**
 * Hexagram → Tetrahedron sacred geometry construction.
 *
 * Two overlapping equilateral triangles (hexagram), bisected halves, triforce
 * assembly, tetrahedron net, 6-fold rhombic subdivision, cube projection, and
 * the hidden Merkaba (stellated octahedron).
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { tetraHash, TETRA_CHAIN, TETRA_TICK } from "../tetraPow";

export const HEXAGRAM_TETRA_PATH = "/caduceus/speculative/hexagram-tetra";

export const HIDDEN_OBJECT = "Merkaba (stellated octahedron)" as const;

export const HIDDEN_OBJECT_ALIASES = [
  "Star tetrahedron",
  "Interlocking tetrahedra",
  "3D hexagram",
] as const;

export type Vec2 = { x: number; y: number };
export type Vec3 = { x: number; y: number; z: number };

export type ConstructionStepId =
  | "hexagram"
  | "halves"
  | "triforce"
  | "tetrahedron"
  | "sixfold"
  | "cube"
  | "merkaba";

export type ConstructionStep = {
  id: ConstructionStepId;
  index: number;
  title: string;
  prose: string;
  hiddenObjectHint?: string;
};

export const CONSTRUCTION_STEPS: ConstructionStep[] = [
  {
    id: "hexagram",
    index: 0,
    title: "Hexagram",
    prose:
      "Two equilateral triangles — one ascending, one descending — share a center. Six outer vertices, sixfold symmetry. The flat Star of David.",
  },
  {
    id: "halves",
    index: 1,
    title: "Upper & lower halves",
    prose:
      "Bisect through the horizontal diameter. Each half is an equilateral triangle: apex at a pole, base on the inner hexagon width (R/√3).",
  },
  {
    id: "triforce",
    index: 2,
    title: "Triforce triangle",
    prose:
      "Copy one half-triangle three times. Rotate by 120° and translate so the three apices meet at the center — a larger equilateral triangle (tripod / triforce).",
  },
  {
    id: "tetrahedron",
    index: 3,
    title: "Tetrahedron net",
    prose:
      "Four congruent equilateral faces fold into a tetrahedron. Each face is the same half-triangle scaled — four triforce units form the classic 4-face net.",
  },
  {
    id: "sixfold",
    index: 4,
    title: "Six-fold division",
    prose:
      "Connect each outer vertex through the center. The star splits into six rhombi (or six 60° wedges) — the hexagram's crystalline lattice.",
  },
  {
    id: "cube",
    index: 5,
    title: "Cube trace",
    prose:
      "The hexagram is the orthographic shadow of a cube: six vertices of the star map to six cube corners; the inner hexagon traces the equatorial square.",
  },
  {
    id: "merkaba",
    index: 6,
    title: "Hidden object revealed",
    prose:
      "Fold the tetrahedron net while holding the hexagram/cube trace: the concealed solid is the Merkaba — two interlocking tetrahedra (stellated octahedron). The 2D hexagram is its projection.",
    hiddenObjectHint: HIDDEN_OBJECT,
  },
];

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/** Outer circumradius of the hexagram. */
export const DEFAULT_RADIUS = 100;

/** Inner radius (indentation / horizontal bisector half-width). */
export function innerRadius(outerR = DEFAULT_RADIUS): number {
  return outerR / Math.sqrt(3);
}

export function polar(r: number, deg: number): Vec2 {
  const a = deg * DEG;
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}

/** Six outer vertices: alternating up/down triangle tips (90° start, 60° steps). */
export function hexagramVertices(outerR = DEFAULT_RADIUS): Vec2[] {
  const angles = [90, 30, 330, 270, 210, 150];
  return angles.map((d) => polar(outerR, d));
}

/** Up-pointing equilateral triangle (indices 0, 4, 2 in vertex ring). */
export function upTriangle(outerR = DEFAULT_RADIUS): Vec2[] {
  return [hexagramVertices(outerR)[0], hexagramVertices(outerR)[4], hexagramVertices(outerR)[2]];
}

/** Down-pointing equilateral triangle. */
export function downTriangle(outerR = DEFAULT_RADIUS): Vec2[] {
  return [hexagramVertices(outerR)[3], hexagramVertices(outerR)[1], hexagramVertices(outerR)[5]];
}

/** Upper half-triangle after horizontal bisection. */
export function upperHalf(outerR = DEFAULT_RADIUS): Vec2[] {
  const r = innerRadius(outerR);
  return [polar(outerR, 90), { x: -r, y: 0 }, { x: r, y: 0 }];
}

/** Lower half-triangle (mirror of upper). */
export function lowerHalf(outerR = DEFAULT_RADIUS): Vec2[] {
  const r = innerRadius(outerR);
  return [polar(outerR, 270), { x: r, y: 0 }, { x: -r, y: 0 }];
}

export function rotate2(v: Vec2, deg: number, origin: Vec2 = { x: 0, y: 0 }): Vec2 {
  const a = deg * DEG;
  const dx = v.x - origin.x;
  const dy = v.y - origin.y;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: origin.x + dx * c - dy * s, y: origin.y + dx * s + dy * c };
}

export function translate2(v: Vec2, dx: number, dy: number): Vec2 {
  return { x: v.x + dx, y: v.y + dy };
}

/** Edge length of the half-triangle (equilateral). */
export function halfTriangleEdge(outerR = DEFAULT_RADIUS): number {
  const [a, b] = upperHalf(outerR);
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Three half-triangles arranged as triforce: apices meet at the origin, bases outward.
 * Returns three triangles, each an array of 3 Vec2.
 */
export function triforceLayout(outerR = DEFAULT_RADIUS): Vec2[][] {
  const half = upperHalf(outerR);
  const apex = half[0];
  const centered = half.map((p) => ({ x: p.x - apex.x, y: p.y - apex.y }));
  return [0, 120, 240].map((deg) => centered.map((p) => rotate2(p, deg)));
}

/** Outer vertices of the large triforce equilateral triangle (outward tips). */
export function triforceOuter(outerR = DEFAULT_RADIUS): Vec2[] {
  const edge = halfTriangleEdge(outerR);
  return [polar(edge, 90), polar(edge, 210), polar(edge, 330)];
}

/** Tetrahedron edge length derived from half-triangle. */
export function tetrahedronEdge(outerR = DEFAULT_RADIUS): number {
  return halfTriangleEdge(outerR);
}

/** Four face triangles as 2D net (central + three satellites). */
export function tetrahedronNet(outerR = DEFAULT_RADIUS): Vec2[][] {
  const a = tetrahedronEdge(outerR);
  const h = (Math.sqrt(3) / 2) * a;
  const base: Vec2[] = [
    { x: 0, y: 0 },
    { x: a, y: 0 },
    { x: a / 2, y: h },
  ];
  const attach = [
    { x: 0, y: 0, rot: 0 },
    { x: a, y: 0, rot: 180 },
    { x: a / 2, y: h, rot: 120 },
    { x: a / 2, y: -h, rot: -120 },
  ];
  return attach.map(({ x, y, rot }) =>
    base.map((p) => translate2(rotate2(p, rot, { x: a / 2, y: h / 3 }), x, y - h / 3)),
  );
}

/** Regular tetrahedron vertices (edge length a, centered at origin). */
export function tetrahedronVertices3D(a = tetrahedronEdge()): Vec3[] {
  const s = a / (2 * Math.sqrt(2));
  return [
    { x: s, y: s, z: s },
    { x: s, y: -s, z: -s },
    { x: -s, y: s, z: -s },
    { x: -s, y: -s, z: s },
  ];
}

/** Six rhombi: each outer vertex paired with two inner neighbors. */
export function sixRhombi(outerR = DEFAULT_RADIUS): Vec2[][] {
  const outer = hexagramVertices(outerR);
  const r = innerRadius(outerR);
  const inner = [0, 1, 2, 3, 4, 5].map((i) => polar(r, 90 - i * 60));
  return outer.map((o, i) => {
    const prev = inner[(i + 5) % 6];
    const next = inner[i];
    return [{ x: 0, y: 0 }, prev, o, next];
  });
}

/** Six 60° wedges from center to outer vertices. */
export function sixWedges(outerR = DEFAULT_RADIUS): Vec2[][] {
  const outer = hexagramVertices(outerR);
  return outer.map((o, i) => {
    const next = outer[(i + 1) % 6];
    return [{ x: 0, y: 0 }, o, next];
  });
}

/** Inner hexagon (cube equatorial trace in hexagram projection). */
export function innerHexagon(outerR = DEFAULT_RADIUS): Vec2[] {
  const r = innerRadius(outerR);
  return [0, 1, 2, 3, 4, 5].map((i) => polar(r, 90 - i * 60));
}

/** Eight cube vertices for Metatron trace (edge = inner hexagon side). */
export function cubeVertices3D(outerR = DEFAULT_RADIUS): Vec3[] {
  const e = innerRadius(outerR) * 2 / Math.sqrt(3);
  const h = e / 2;
  return [
    { x: -h, y: -h, z: -h },
    { x: h, y: -h, z: -h },
    { x: h, y: h, z: -h },
    { x: -h, y: h, z: -h },
    { x: -h, y: -h, z: h },
    { x: h, y: -h, z: h },
    { x: h, y: h, z: h },
    { x: -h, y: h, z: h },
  ];
}

/** Merkaba: two interlocking tetrahedra (stellated octahedron). */
export function merkabaVertices3D(a = tetrahedronEdge()): Vec3[] {
  const t1 = tetrahedronVertices3D(a);
  const t2 = t1.map((p) => ({ x: -p.x, y: -p.y, z: -p.z }));
  return [...t1, ...t2];
}

export function merkabaEdges(_a = tetrahedronEdge()): [number, number][] {
  const t1: [number, number][] = [
    [0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3],
  ];
  const t2 = t1.map(([i, j]) => [i + 4, j + 4] as [number, number]);
  return [...t1, ...t2];
}

/** Project 3D → 2D for SVG (isometric-ish). */
export function project3D(p: Vec3, scale = 1): Vec2 {
  const x = (p.x - p.z) * 0.866 * scale;
  const y = (p.x + p.z) * 0.5 * scale - p.y * scale;
  return { x, y };
}

export function vec2ToSvg(points: Vec2[], close = true): string {
  if (points.length === 0) return "";
  const head = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(3)} ${p.y.toFixed(3)}`);
  return close ? `${head.join(" ")} Z` : head.join(" ");
}

export function lineSvg(a: Vec2, b: Vec2): string {
  return `M ${a.x.toFixed(3)} ${a.y.toFixed(3)} L ${b.x.toFixed(3)} ${b.y.toFixed(3)}`;
}

export type HexagramSvgLayers = {
  viewBox: string;
  hexagramUp: string;
  hexagramDown: string;
  upperHalf: string;
  lowerHalf: string;
  triforce: string[];
  tetraNet: string[];
  sixfold: string[];
  cubeTrace: string[];
  merkaba: string[];
  center: Vec2;
};

export function hexagramSvgLayers(outerR = DEFAULT_RADIUS, padding = 24): HexagramSvgLayers {
  const extent = outerR * 2.8;
  const cx = 0;
  const cy = 0;
  const viewBox = `${-extent - padding} ${-extent - padding} ${2 * (extent + padding)} ${2 * (extent + padding)}`;

  const merkabaVerts = merkabaVertices3D(tetrahedronEdge(outerR));
  const merkabaLines = merkabaEdges(tetrahedronEdge(outerR)).map(([i, j]) =>
    lineSvg(project3D(merkabaVerts[i], outerR * 0.012), project3D(merkabaVerts[j], outerR * 0.012)),
  );

  const cube = cubeVertices3D(outerR);
  const cubeProj = cube.map((p) => project3D(p, outerR * 0.01));
  const cubeEdges: [number, number][] = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const cubeTrace = cubeEdges.map(([i, j]) => lineSvg(cubeProj[i], cubeProj[j]));

  return {
    viewBox,
    hexagramUp: vec2ToSvg(upTriangle(outerR)),
    hexagramDown: vec2ToSvg(downTriangle(outerR)),
    upperHalf: vec2ToSvg(upperHalf(outerR)),
    lowerHalf: vec2ToSvg(lowerHalf(outerR)),
    triforce: triforceLayout(outerR).map((t) => vec2ToSvg(t)),
    tetraNet: tetrahedronNet(outerR).map((t) => vec2ToSvg(t)),
    sixfold: [
      ...sixWedges(outerR).map((w) => vec2ToSvg(w)),
      vec2ToSvg(innerHexagon(outerR)),
    ],
    cubeTrace,
    merkaba: merkabaLines,
    center: { x: cx, y: cy },
  };
}

export type HexagramTetraAttestation = {
  chain: typeof TETRA_CHAIN;
  tick: typeof TETRA_TICK;
  stepIndex: number;
  stepId: ConstructionStepId;
  hiddenObject: typeof HIDDEN_OBJECT;
  message: Uint8Array;
  messageHex: string;
  digestHex: string;
};

function utf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Bind Tetra-PoW attestation hash to a construction step index. */
export function attestationForStep(
  stepIndex: number,
  tipHash = "0000000000000000000000000000000000000000000000000000000000000000",
): HexagramTetraAttestation {
  const step = CONSTRUCTION_STEPS[stepIndex] ?? CONSTRUCTION_STEPS[0];
  const payload = utf8(
    `hexagram-tetra:v1|${TETRA_CHAIN}|${TETRA_TICK}|step:${step.index}|${step.id}|tip:${tipHash}|hidden:${HIDDEN_OBJECT}`,
  );
  const message = tetraHash(payload);
  const digest = sha256(message);
  return {
    chain: TETRA_CHAIN,
    tick: TETRA_TICK,
    stepIndex: step.index,
    stepId: step.id,
    hiddenObject: HIDDEN_OBJECT,
    message,
    messageHex: toHex(message),
    digestHex: toHex(digest),
  };
}

export function stepById(id: ConstructionStepId): ConstructionStep {
  const found = CONSTRUCTION_STEPS.find((s) => s.id === id);
  if (!found) throw new Error(`hexagramTetrahedron: unknown step ${id}`);
  return found;
}

/** Verify equilateral triangle: all three edges equal within epsilon. */
export function isEquilateral(triangle: Vec2[], eps = 1e-6): boolean {
  if (triangle.length !== 3) return false;
  const [a, b, c] = triangle;
  const ab = Math.hypot(a.x - b.x, a.y - b.y);
  const bc = Math.hypot(b.x - c.x, b.y - c.y);
  const ca = Math.hypot(c.x - a.x, c.y - a.y);
  return Math.abs(ab - bc) < eps && Math.abs(bc - ca) < eps;
}

/** Sum of interior angles for a 3D triangle corner (should be π for flat face). */
export function tetrahedronFaceAngleSum(a = tetrahedronEdge()): number {
  const v = tetrahedronVertices3D(a);
  const edges = [
    Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y, v[0].z - v[1].z),
    Math.hypot(v[0].x - v[2].x, v[0].y - v[2].y, v[0].z - v[2].z),
    Math.hypot(v[0].x - v[3].x, v[0].y - v[3].y, v[0].z - v[3].z),
    Math.hypot(v[1].x - v[2].x, v[1].y - v[2].y, v[1].z - v[2].z),
    Math.hypot(v[1].x - v[3].x, v[1].y - v[3].y, v[1].z - v[3].z),
    Math.hypot(v[2].x - v[3].x, v[2].y - v[3].y, v[2].z - v[3].z),
  ];
  const e = edges[0];
  return edges.every((len) => Math.abs(len - e) < 1e-6) ? TAU / 2 : 0;
}
