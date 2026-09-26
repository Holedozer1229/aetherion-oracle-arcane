import { describe, expect, it } from "vitest";
import {
  CONSTRUCTION_STEPS,
  DEFAULT_RADIUS,
  HIDDEN_OBJECT,
  attestationForStep,
  downTriangle,
  halfTriangleEdge,
  hexagramVertices,
  innerRadius,
  isEquilateral,
  lowerHalf,
  merkabaEdges,
  merkabaVertices3D,
  sixRhombi,
  tetrahedronEdge,
  tetrahedronVertices3D,
  triforceLayout,
  triforceOuter,
  upTriangle,
  upperHalf,
} from "./hexagramTetrahedron";

describe("hexagramTetrahedron", () => {
  it("places six hexagram vertices on a circle", () => {
    const verts = hexagramVertices(DEFAULT_RADIUS);
    expect(verts).toHaveLength(6);
    for (const v of verts) {
      expect(Math.hypot(v.x, v.y)).toBeCloseTo(DEFAULT_RADIUS, 6);
    }
  });

  it("forms two equilateral triangles for up and down", () => {
    expect(isEquilateral(upTriangle())).toBe(true);
    expect(isEquilateral(downTriangle())).toBe(true);
  });

  it("bisects into equilateral upper and lower halves", () => {
    expect(isEquilateral(upperHalf())).toBe(true);
    expect(isEquilateral(lowerHalf())).toBe(true);
    expect(upperHalf()[0].y).toBeCloseTo(DEFAULT_RADIUS, 6);
    expect(lowerHalf()[0].y).toBeCloseTo(-DEFAULT_RADIUS, 6);
  });

  it("uses inner radius R/√3 on the bisector", () => {
    const r = innerRadius(DEFAULT_RADIUS);
    expect(r).toBeCloseTo(DEFAULT_RADIUS / Math.sqrt(3), 6);
    expect(upperHalf()[1].x).toBeCloseTo(-r, 6);
    expect(upperHalf()[2].x).toBeCloseTo(r, 6);
  });

  it("builds triforce from three half-triangles", () => {
    const triforce = triforceLayout();
    expect(triforce).toHaveLength(3);
    for (const tri of triforce) {
      expect(isEquilateral(tri)).toBe(true);
      expect(Math.hypot(tri[0].x, tri[0].y)).toBeCloseTo(0, 4);
    }
    const outer = triforceOuter();
    expect(isEquilateral(outer)).toBe(true);
  });

  it("derives tetrahedron vertices with equal edges", () => {
    const a = tetrahedronEdge();
    const verts = tetrahedronVertices3D(a);
    expect(verts).toHaveLength(4);
    const dists: number[] = [];
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        dists.push(
          Math.hypot(
            verts[i].x - verts[j].x,
            verts[i].y - verts[j].y,
            verts[i].z - verts[j].z,
          ),
        );
      }
    }
    expect(dists.every((d) => Math.abs(d - dists[0]) < 1e-6)).toBe(true);
    expect(dists[0]).toBeCloseTo(a, 4);
  });

  it("half-triangle edge matches tetrahedron edge", () => {
    expect(halfTriangleEdge()).toBeCloseTo(tetrahedronEdge(), 6);
  });

  it("subdivides into six rhombi around center", () => {
    const rhombi = sixRhombi();
    expect(rhombi).toHaveLength(6);
    for (const r of rhombi) {
      expect(r[0]).toEqual({ x: 0, y: 0 });
      expect(r).toHaveLength(4);
    }
  });

  it("merkaba has eight vertices and stellated edges", () => {
    const verts = merkabaVertices3D();
    expect(verts).toHaveLength(8);
    const edges = merkabaEdges();
    expect(edges.length).toBe(12);
  });

  it("binds Tetra-PoW attestation to construction step index", () => {
    const att0 = attestationForStep(0, "abc123");
    const att6 = attestationForStep(6, "abc123");
    expect(att0.stepIndex).toBe(0);
    expect(att6.stepIndex).toBe(6);
    expect(att6.hiddenObject).toBe(HIDDEN_OBJECT);
    expect(att0.messageHex).not.toBe(att6.messageHex);
    expect(att0.digestHex).toMatch(/^[0-9a-f]{64}$/);
  });

  it("has seven construction steps ending in merkaba reveal", () => {
    expect(CONSTRUCTION_STEPS).toHaveLength(7);
    expect(CONSTRUCTION_STEPS[6].id).toBe("merkaba");
    expect(CONSTRUCTION_STEPS[6].hiddenObjectHint).toBe(HIDDEN_OBJECT);
  });
});
