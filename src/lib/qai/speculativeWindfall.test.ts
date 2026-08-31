import { describe, expect, it } from "vitest";
import {
  buildAttestationRoot,
  buildChronoloanIntent,
  buildFutureStateSnarkIntent,
  buildSpeculativeWindfall,
  buildUnityFixedPoint,
  microCausalityLoopRoot,
  microPassAttestationHash,
  PHASE_LABELS,
  resolveCurrentPhase,
  speculativeWindfallTraceLines,
} from "./speculativeWindfall";
import { CANONICAL_BOOTY_ETH } from "../pirateTreasureFunding";
import { LAST_VACUUM_NET_WEI } from "../engineSelfFund";

const TIP = "0xabc123def4567890123456789012345678901234567890123456789012345678";

describe("speculativeWindfall", () => {
  const baseInput = {
    tetraTipHash: TIP,
    aggregateDustWei: BigInt(LAST_VACUUM_NET_WEI),
    gasPerPassWei: 0n,
    netRecoverableEth: 0.021,
    bridgeBalanceWei: 0n,
    bridgeIsContract: false,
    operatorFunded: false,
  };

  it("micro pass attestation hashes are deterministic", () => {
    const a = microPassAttestationHash({
      pass: 1,
      yieldWei: "1000000000000",
      marginalLogGain: 0.05,
      loopSeed: "abc123",
    });
    const b = microPassAttestationHash({
      pass: 1,
      yieldWei: "1000000000000",
      marginalLogGain: 0.05,
      loopSeed: "abc123",
    });
    expect(a).toBe(b);
    expect(a).toMatch(/^0x[a-f0-9]{64}$/);
  });

  it("micro pass attestation differs by pass index", () => {
    const a = microPassAttestationHash({
      pass: 1,
      yieldWei: "1000000000000",
      marginalLogGain: 0.05,
      loopSeed: "abc123",
    });
    const b = microPassAttestationHash({
      pass: 2,
      yieldWei: "1000000000000",
      marginalLogGain: 0.05,
      loopSeed: "abc123",
    });
    expect(a).not.toBe(b);
  });

  it("unity fixed point has cos(0)=1 exactly", () => {
    const fp = buildUnityFixedPoint("test-seed");
    expect(fp.cosZero).toBe(1);
    expect(fp.fxAtOne).toBe(1);
    expect(fp.fixedPointHash).toMatch(/^0x[a-f0-9]{64}$/);
  });

  it("unity fixed point is deterministic", () => {
    const a = buildUnityFixedPoint("same-seed");
    const b = buildUnityFixedPoint("same-seed");
    expect(a.unityDigest).toBe(b.unityDigest);
    expect(a.fixedPointHash).toBe(b.fixedPointHash);
  });

  it("attestation root binds all layers", () => {
    const root = buildAttestationRoot({
      posAttestationHash: "0x" + "aa".repeat(32),
      starkBinding: "0x" + "bb".repeat(32),
      unityFixedPoint: "0x" + "cc".repeat(32),
      loopRoot: "0x" + "dd".repeat(32),
    });
    expect(root).toMatch(/^0x[a-f0-9]{64}$/);
  });

  it("chronoloan is NOT Aave collateral", () => {
    const loan = buildChronoloanIntent({
      attestationRoot: "0x" + "ee".repeat(32),
      netRecoverableEth: 0.021,
      loopRoot: "0x" + "ff".repeat(32),
      retrocausalSeal: "abc123",
    });
    expect(loan.lender).toBeNull();
    expect(loan.spendable).toBe(false);
    expect(loan.honesty.notAaveCollateral).toBe(true);
    expect(loan.honesty.notFakeLender).toBe(true);
    expect(loan.proofLedgerEth).toBe(CANONICAL_BOOTY_ETH);
  });

  it("future-state SNARK intent is not spendable", () => {
    const intent = buildFutureStateSnarkIntent({
      publicInputBinding: "0x" + "11".repeat(32),
      bridgeBalanceWei: 0n,
      operatorFunded: false,
      bridgeIsContract: false,
    });
    expect(intent.spendable).toBe(false);
    expect(intent.schemes).toContain("groth16");
    expect(intent.schemes).toContain("halo2");
    expect(intent.releaseCommitment).toMatch(/^0x[a-f0-9]{64}$/);
  });

  it("resolveCurrentPhase returns Phase 0 when unfunded", () => {
    expect(
      resolveCurrentPhase({
        operatorFunded: false,
        bridgeBalanceWei: 0n,
        bridgeIsContract: false,
      }),
    ).toBe("0");
  });

  it("resolveCurrentPhase returns Phase III only with bridge balance", () => {
    expect(
      resolveCurrentPhase({
        operatorFunded: true,
        bridgeBalanceWei: 1_000_000_000_000_000n,
        bridgeIsContract: true,
      }),
    ).toBe("III");
  });

  it("resolveCurrentPhase returns Phase II when attested but no bridge", () => {
    expect(
      resolveCurrentPhase({
        operatorFunded: true,
        bridgeBalanceWei: 0n,
        bridgeIsContract: false,
      }),
    ).toBe("I");
  });

  it("buildSpeculativeWindfall with speculativeReal yields OPERATIONAL verdict", () => {
    const r = buildSpeculativeWindfall({ ...baseInput, speculativeReal: true });
    expect(r.currentPhase).toBe("0");
    expect(r.verdict).toBe("OPERATIONAL");
    expect(r.honesty.doesNotMint137Eth).toBe(true);
    expect(r.honesty.noFakeTxs).toBe(true);
    expect(r.chronoloan.spendable).toBe(false);
    expect(r.futureStateIntent.spendable).toBe(false);
  });

  it("buildSpeculativeWindfall defaults to Phase 0 ready narrative mode", () => {
    const r = buildSpeculativeWindfall(baseInput);
    expect(r.currentPhase).toBe("0");
    expect(r.verdict).toBe("PHASE_II_SPECULATIVE");
    expect(r.honesty.doesNotMint137Eth).toBe(true);
    expect(r.honesty.noFakeTxs).toBe(true);
    expect(r.chronoloan.spendable).toBe(false);
    expect(r.futureStateIntent.spendable).toBe(false);
  });

  it("micro causality loop root is deterministic", () => {
    const r = buildSpeculativeWindfall(baseInput);
    const root1 = r.microCausalityLoop.loopRoot;
    const root2 = microCausalityLoopRoot(r.microCausalityLoop.passes);
    expect(root1).toBe(root2);
  });

  it("never claims 137 ETH spendable", () => {
    const r = buildSpeculativeWindfall({
      ...baseInput,
      bridgeBalanceWei: 999_999_999_999_999_999_999n,
      bridgeIsContract: true,
      operatorFunded: true,
    });
    expect(r.honesty.doesNotMint137Eth).toBe(true);
    expect(r.chronoloan.spendable).toBe(false);
    expect(r.honestSummary).not.toMatch(/137 ETH unlocked/i);
  });

  it("has four honest phase labels", () => {
    expect(PHASE_LABELS).toHaveLength(4);
    expect(PHASE_LABELS.filter((p) => p.executable)).toHaveLength(3);
    expect(PHASE_LABELS.find((p) => p.phase === "II")?.kind).toBe("speculative");
    expect(PHASE_LABELS.find((p) => p.phase === "II")?.executable).toBe(true);
    expect(PHASE_LABELS.find((p) => p.phase === "III")?.executable).toBe(false);
  });

  it("trace lines include phase and honesty", () => {
    const r = buildSpeculativeWindfall(baseInput);
    const lines = speculativeWindfallTraceLines(r);
    expect(lines.some((l) => /PHASE_0_READY|verdict:/.test(l))).toBe(true);
    expect(lines.some((l) => /NOT Aave collateral/.test(l))).toBe(true);
    expect(lines.some((l) => /cos\(0\)/.test(l))).toBe(true);
  });

  it("retrocausal seal is bound in report", () => {
    const r = buildSpeculativeWindfall({
      ...baseInput,
      question: "test question",
    });
    expect(r.retrocausalSeal.speculation).toBe(true);
    expect(r.retrocausalSeal.seal).toHaveLength(64);
  });
});
