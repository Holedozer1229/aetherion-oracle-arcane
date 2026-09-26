import { describe, expect, it } from "vitest";
import {
  CAD_GROVER_FUN,
  MAX_LAB_KEY_BITS,
  SECP256K1_KEY_BITS,
  TETRA_GROVER_SPEC,
  buildTetraGroverAttestation,
  deriveLabTargetKey,
  groverDiffusion,
  groverGate,
  groverHonestyRails,
  groverLabKeySearch,
  groverOracle,
  groverSearch,
  groverStep,
  initQubitRegister,
  labPubkeyFromScalar,
  measureRegister,
  optimalGroverIterations,
  pubkeyMatchPredicate,
  successProbability,
  tetraGroverAttestationMessage,
  tetraGroverTipHash,
  tetraGroverTraceLines,
} from "./tetraGrover";

describe("tetraGrover", () => {
  const seed = "vitest-tetra-grover";

  it("caps lab key bits and documents secp256k1 infeasibility", () => {
    expect(MAX_LAB_KEY_BITS).toBeLessThanOrEqual(12);
    expect(SECP256K1_KEY_BITS).toBe(256);
    expect(TETRA_GROVER_SPEC).toMatch(/256-bit/i);
    expect(() => groverSearch({ keyBits: 20, predicate: () => false })).toThrow();
  });

  it("initializes uniform qubit register", () => {
    const reg = initQubitRegister(4);
    expect(reg.qubits).toBe(4);
    expect(reg.dimension).toBe(16);
    expect(reg.amplitudes[0]!).toBeCloseTo(1 / 4, 10);
  });

  it("oracle marks and diffusion amplifies target state", () => {
    const keyBits = 4;
    const target = 7n;
    const targetPk = labPubkeyFromScalar(target, keyBits);
    const pred = pubkeyMatchPredicate(targetPk, keyBits);
    const reg = initQubitRegister(keyBits);
    const optimal = optimalGroverIterations(reg.dimension);
    for (let i = 0; i < optimal; i++) groverStep(reg, pred);
    expect(successProbability(reg, pred)).toBeGreaterThan(0.9);
    expect(measureRegister(reg)).toBe(target);
  });

  it("groverLabKeySearch finds seed-derived key at 8 bits", () => {
    const lab = groverLabKeySearch(seed, 8);
    expect(lab.foundKey).toBe(lab.targetKey);
    expect(groverGate(lab.foundKey, lab.targetKey, 8)).toBe(1n);
    expect(lab.groverQueries).toBeLessThan(lab.classicalQueries);
    expect(lab.complexityNote).toMatch(/Lab O\(√N\)/);
  });

  it("groverSearch returns null when predicate never matches", () => {
    const reg = initQubitRegister(3);
    const never = (_: bigint) => false;
    groverOracle(reg, never);
    groverDiffusion(reg);
    expect(groverSearch({ keyBits: 3, predicate: never, iterations: 2 }).foundKey).toBeNull();
  });

  it("deriveLabTargetKey is deterministic", () => {
    const a = deriveLabTargetKey(seed, 6);
    expect(deriveLabTargetKey(seed, 6)).toBe(a);
    expect(a).toBeLessThan(1n << 6n);
  });

  it("binds Tetra tip hash and attestation message", () => {
    const lab = groverLabKeySearch(seed, 6);
    const tip = tetraGroverTipHash(seed);
    expect(tip).toHaveLength(64);
    expect(
      tetraGroverAttestationMessage({ tipHash: tip, sealDigest: "abc", keyBits: 6, foundKey: lab.foundKey }).length,
    ).toBe(32);
  });

  it("buildTetraGroverAttestation includes chain and seal", async () => {
    const lab = groverLabKeySearch(seed, 6);
    const att = await buildTetraGroverAttestation(seed, 6, lab);
    expect(att.chain).toMatch(/Tetra-PoW/);
    expect(att.tick).toBe("EXCAL");
    expect(att.sealDigest).toHaveLength(64);
  });

  it("groverHonestyRails mentions mainnet infeasibility", () => {
    expect(groverHonestyRails().some((r) => /256-bit|mainnet|infeasible/i.test(r))).toBe(true);
  });

  it("tetraGroverTraceLines reports found key and gate OK", async () => {
    const text = (await tetraGroverTraceLines("vitest")).join("\n");
    expect(text).toMatch(/TETRA GROVER/i);
    expect(text).toMatch(/groverGate \(RTL parity\) → OK/);
    expect(CAD_GROVER_FUN).toBe(0x12);
  });
});
