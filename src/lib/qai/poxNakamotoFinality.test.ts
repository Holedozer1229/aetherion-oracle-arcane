import { describe, expect, it } from "vitest";
import {
  assessReplaySemantics,
  buildPoxNakamotoFinalityArtifact,
  compareNakamotoVsBitcoinFinality,
  computeFinalityStrength,
  evaluateBtcReorgImpact,
  NAKAMOTO_ACTIVATION_BTC_HEIGHT,
  POX_NAKAMOTO_FINALITY_KIND,
  poxNakamotoFinalityTraceLines,
  runPoxNakamotoFinalityDemo,
} from "./poxNakamotoFinality";

describe("poxNakamotoFinality", () => {
  it("tenure tip txs are not final", () => {
    const tip = computeFinalityStrength(6, "tip");
    expect(tip.level).toBe("NONE");
    expect(tip.reversibleWithoutBtcReorg).toBe(true);
    expect(tip.note).toMatch(/NOT final/i);
  });

  it("deep BTC confirmations yield strong or equivalent finality", () => {
    const strong = computeFinalityStrength(6, "base");
    expect(["STRONG", "PROBABILISTIC"]).toContain(strong.level);
    expect(strong.reversibleWithoutBtcReorg).toBe(false);

    const equivalent = computeFinalityStrength(100, "base");
    expect(equivalent.level).toBe("BTC_EQUIVALENT");
  });

  it("BTC reorg causes Stacks reorg and replay requirement", () => {
    const impact = evaluateBtcReorgImpact(3, 6);
    expect(impact.stacksReorgs).toBe(true);
    expect(impact.txsReenterMempool).toBe(true);
    expect(impact.signerReplayRequired).toBe(true);
    expect(impact.note).toMatch(/replay/i);
  });

  it("no BTC reorg means no Stacks reorg", () => {
    const impact = evaluateBtcReorgImpact(0, 6);
    expect(impact.stacksReorgs).toBe(false);
    expect(impact.stxBlocksOrphaned).toBe(0);
  });

  it("replay semantics distinguish tip, final, and orphaned", () => {
    const tip = assessReplaySemantics({
      txId: "tip",
      includedAtBtcHeight: 100,
      includedAtTenureIndex: 3,
      atTenureTip: true,
    });
    expect(tip.replayStatus).toBe("AT_TIP_UNFINAL");

    const final = assessReplaySemantics({
      txId: "final",
      includedAtBtcHeight: 100,
      includedAtTenureIndex: 1,
    });
    expect(final.replayStatus).toBe("FINAL");

    const orphan = assessReplaySemantics({
      txId: "orphan",
      includedAtBtcHeight: 100,
      includedAtTenureIndex: 1,
      reorgDepth: 2,
    });
    expect(orphan.replayStatus).toBe("ORPHANED_REPLAYABLE");
    expect(orphan.replayEnforcedBySigners).toBe(true);
  });

  it("comparison table covers fork rule and PoX honestly", () => {
    const rows = compareNakamotoVsBitcoinFinality();
    expect(rows.length).toBeGreaterThanOrEqual(5);
    const mining = rows.find((r) => r.dimension === "Mining / block production");
    expect(mining?.honestDelta).toMatch(/NOT hash grinding/i);
    const finality = rows.find((r) => r.dimension === "Finality source");
    expect(finality?.honestDelta).toMatch(/NOT instant/i);
  });

  it("demo verdict is honest — not marketing absolute", () => {
    const demo = runPoxNakamotoFinalityDemo();
    expect(demo.kind).toBe(POX_NAKAMOTO_FINALITY_KIND);
    expect(demo.verdict).toBe("BTC_INHERITED_FINALITY");
    expect(demo.notClaims).toContain("NOT_INSTANT_STX_FINALITY");
    expect(demo.notClaims).toContain("NOT_INDEPENDENT_POW");
    expect(demo.doesNot.some((d) => /NOT claim instant/i.test(d))).toBe(true);
    expect(demo.nakamotoActivationBtcHeight).toBe(NAKAMOTO_ACTIVATION_BTC_HEIGHT);
  });

  it("trace lines include verdict and reorg sections", () => {
    const lines = poxNakamotoFinalityTraceLines();
    const text = lines.join("\n");
    expect(text).toMatch(/POX NAKAMOTO FINALITY/);
    expect(text).toMatch(/verdict · BTC_INHERITED_FINALITY/);
    expect(text).toMatch(/NOT_INSTANT_STX_FINALITY/);
    expect(text).toMatch(/Replay semantics/);
  });

  it("artifact is reproducible", () => {
    const a = buildPoxNakamotoFinalityArtifact();
    const b = buildPoxNakamotoFinalityArtifact();
    expect(a.comparison.length).toBe(b.comparison.length);
    expect(a.verdict).toBe(b.verdict);
  });
});
