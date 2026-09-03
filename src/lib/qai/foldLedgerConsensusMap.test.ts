import { describe, expect, it } from "vitest";
import { merkabaFold, merkabaUnfold } from "../sacredGeometry/merkabaUnfold";
import {
  buildFoldLedgerConsensusMap,
  FOLD_LEDGER_CONSENSUS_MAP_KIND,
  foldLedgerConsensusTableLines,
  foldLedgerConsensusTraceLines,
  mapFoldLedgerToConsensus,
  mapFoldStepToConsensus,
} from "./foldLedgerConsensusMap";

describe("foldLedgerConsensusMap", () => {
  const message = "vitest-fold-consensus";
  const { digestHex, ledger } = merkabaFold(message, { mode: "bitcoin-isomorph" });

  it("maps all 6 fold steps to consensus phases", () => {
    const mappings = mapFoldLedgerToConsensus(ledger);
    expect(mappings).toHaveLength(6);
    expect(mappings.map((m) => m.stepIndex)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(mappings[0].consensusPhase).toBe("mempool_entry");
    expect(mappings[5].consensusPhase).toBe("sealed_header");
  });

  it("marks SHA-256 boundaries as one-way", () => {
    const mappings = mapFoldLedgerToConsensus(ledger);
    const oneWay = mappings.filter((m) => m.oneWayBoundary);
    expect(oneWay.map((m) => m.stepId)).toEqual(
      expect.arrayContaining(["tri_fold", "tetrahedron", "merkaba_seal"]),
    );
    expect(mappings.find((m) => m.stepId === "hexagram_fold")?.oneWayBoundary).toBe(false);
    expect(mappings.find((m) => m.stepId === "six_fold")?.oneWayBoundary).toBe(false);
  });

  it("digestHex maps to merkaba_seal commitment field", () => {
    const seal = mapFoldStepToConsensus(ledger.steps[5]);
    expect(seal.commitmentField).toMatch(/digestHex/);
    expect(seal.analogy).toMatch(/dual SHA-256/i);
  });

  it("PoX mapping references BTC anchor at tri_fold", () => {
    const tri = mapFoldStepToConsensus(ledger.steps[1]);
    expect(tri.pox).toMatch(/BTC block hash/i);
    expect(tri.consensusFamily).toBe("PoW");
  });

  it("ledger round-trip preserves digest for consensus binding", () => {
    const unfolded = merkabaUnfold(digestHex, ledger);
    expect(unfolded.verified).toBe(true);
    const artifact = buildFoldLedgerConsensusMap(message, "bitcoin-isomorph");
    expect(artifact.digestHex).toBe(digestHex);
    expect(artifact.structuralBindings.ledger).toMatch(/100% reversibility/i);
  });

  it("artifact verdict is structural analogy not protocol claim", () => {
    const artifact = buildFoldLedgerConsensusMap(message);
    expect(artifact.kind).toBe(FOLD_LEDGER_CONSENSUS_MAP_KIND);
    expect(artifact.verdict).toBe("STRUCTURAL_ANALOGY");
    expect(artifact.notClaims.some((n) => /NOT a novel hash/i.test(n))).toBe(true);
    expect(artifact.rails.some((r) => /dual SHA-256 only/i.test(r))).toBe(true);
    expect(artifact.rails.some((r) => /NOT CPU hash mining/i.test(r))).toBe(true);
  });

  it("table lines include 6-step mapping", () => {
    const lines = foldLedgerConsensusTableLines(message);
    const text = lines.join("\n");
    expect(text).toMatch(/FOLD-LEDGER ↔ CONSENSUS/);
    expect(text).toMatch(/hexagram_fold|Hexagram fold/i);
    expect(text).toMatch(/merkaba_seal|Merkaba seal/i);
    expect(text).toMatch(/sealed_header/);
  });

  it("trace lines match table output", () => {
    const trace = foldLedgerConsensusTraceLines(message);
    expect(trace.length).toBeGreaterThan(10);
    expect(trace.some((l) => l.includes("Structural bindings"))).toBe(true);
  });
});
