import { describe, expect, it } from "vitest";
import {
  buildDlpBreakAnalysis,
  dlpBreakTraceLines,
  dlpBreakVerdict,
  DLP_BREAK_HEADLINE,
  attemptPubkeyOnlyDiscreteLog,
  runFoldLedgerRoundTripDemo,
} from "./dlpBreakAnalysis";
import { SECP256K1_KEY_BITS } from "../qai/tetraGrover";

describe("dlpBreakAnalysis", () => {
  it("headline separates fold-loss from secp256k1 DLP", () => {
    const v = dlpBreakVerdict();
    expect(v.headline).toBe(DLP_BREAK_HEADLINE);
    expect(v.whatWasBroken.some((s) => /FoldLedger|fold/i.test(s))).toBe(true);
    expect(v.whatWasNotBroken.some((s) => /secp256k1|ECDSA|discrete log/i.test(s))).toBe(true);
  });

  it("fold ledger round-trip verifies with ledger", () => {
    const demo = runFoldLedgerRoundTripDemo("hello");
    expect(demo.verified).toBe(true);
    expect(demo.recovered).toBe("hello");
    expect(demo.note).toMatch(/FoldLedger/i);
  });

  it("pubkey-only discrete log attempt is fail-closed", () => {
    const attempt = attemptPubkeyOnlyDiscreteLog("vitest-dlp");
    expect(attempt.status).toBe("FAIL_CLOSED");
    expect(attempt.secretKeyRecovered).toBeNull();
    expect(attempt.searchSpaceBits).toBe(SECP256K1_KEY_BITS);
    expect(attempt.note).toMatch(/FAIL_CLOSED|does not recover/i);
  });

  it("buildDlpBreakAnalysis ties fold demo, DLP fail-closed, and Grover rails", () => {
    const analysis = buildDlpBreakAnalysis({ message: "test", seed: "vitest" });
    expect(analysis.kind).toBe("dlp-break-honesty");
    expect(analysis.foldDemo.verified).toBe(true);
    expect(analysis.dlpAttempt.secretKeyRecovered).toBeNull();
    expect(analysis.groverHonestyRails.length).toBeGreaterThan(0);
    expect(analysis.merkabaReverseCrossRef.preimageFeasibility).toMatch(/infeasible/i);
  });

  it("trace lines mention fold-loss and fail-closed DLP", () => {
    const lines = dlpBreakTraceLines("x", "y");
    const text = lines.join("\n");
    expect(text).toMatch(/fold-loss|FoldLedger/i);
    expect(text).toMatch(/FAIL_CLOSED/);
    expect(text).toMatch(/256-bit|secp256k1/i);
  });
});
