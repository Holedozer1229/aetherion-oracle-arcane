import { describe, expect, it } from "vitest";
import {
  buildAllPhaseGates,
  buildPhaseTransitionGate,
  buildSpeculativeReal,
  isSpeculativeRealMode,
  isSpeculativeRealUiDefault,
  requireSpeculativeRealPreflight,
  resolveOperationalVerdict,
  stepExecutionHash,
  SPECULATIVE_REAL_PIPELINE,
  speculativeRealTraceLines,
} from "./speculativeReal";
import { LAST_VACUUM_NET_WEI } from "../engineSelfFund";
import { buildRetrocausalSeal } from "../retrocausalSeal";

const TIP = "0xabc123def4567890123456789012345678901234567890123456789012345678";

describe("speculativeReal", () => {
  const baseInput = {
    tetraTipHash: TIP,
    aggregateDustWei: BigInt(LAST_VACUUM_NET_WEI),
    netRecoverableEth: 0.021,
    bridgeBalanceWei: 0n,
    bridgeIsContract: false,
    operatorFunded: false,
  };

  it("isSpeculativeRealMode detects env flag", () => {
    expect(isSpeculativeRealMode({ SPECULATIVE_REAL: "1" })).toBe(true);
    expect(isSpeculativeRealMode({ SPECULATIVE_REAL: "true" })).toBe(true);
    expect(isSpeculativeRealMode({})).toBe(false);
  });

  it("isSpeculativeRealUiDefault is ON unless explicitly disabled", () => {
    const mock = { getItem: (k: string) => (k === "speculative-is-real" ? null : null), setItem: () => {} };
    expect(isSpeculativeRealUiDefault(mock as Storage)).toBe(true);
    const off = { getItem: () => "0", setItem: () => {} };
    expect(isSpeculativeRealUiDefault(off as Storage)).toBe(false);
  });

  it("phase transition gate is deterministic", () => {
    const a = buildPhaseTransitionGate({
      transition: "0→I",
      retrocausalSeal: "abc123",
      attestationRoot: "0x" + "aa".repeat(32),
      prerequisiteHashes: ["windfall-hunt:0x1"],
      loopSeed: "seed",
    });
    const b = buildPhaseTransitionGate({
      transition: "0→I",
      retrocausalSeal: "abc123",
      attestationRoot: "0x" + "aa".repeat(32),
      prerequisiteHashes: ["windfall-hunt:0x1"],
      loopSeed: "seed",
    });
    expect(a.gateHash).toBe(b.gateHash);
    expect(a.gateHash).toMatch(/^0x[a-f0-9]{64}$/);
  });

  it("phase transition gate differs by transition", () => {
    const base = {
      retrocausalSeal: "abc123",
      attestationRoot: "0x" + "aa".repeat(32) as `0x${string}`,
      prerequisiteHashes: ["x"],
      loopSeed: "seed",
    };
    const g0 = buildPhaseTransitionGate({ ...base, transition: "0→I" });
    const gI = buildPhaseTransitionGate({ ...base, transition: "I→II" });
    expect(g0.gateHash).not.toBe(gI.gateHash);
  });

  it("resolveOperationalVerdict returns NARRATIVE_ONLY when flag off", () => {
    expect(
      resolveOperationalVerdict({
        gates: [],
        bridgeBalanceWei: 0n,
        bridgeIsContract: false,
        operatorFunded: false,
        speculativeReal: false,
      }),
    ).toBe("NARRATIVE_ONLY");
  });

  it("resolveOperationalVerdict returns PHASE_II_SEALED when II gate blocked", () => {
    const seal = buildRetrocausalSeal("test");
    const gates = buildAllPhaseGates({
      retrocausalSeal: seal,
      attestationRoot: "0x" + "bb".repeat(32),
      loopSeed: "seed",
      phase0Hashes: ["a"],
      phaseIHashes: ["b"],
      phaseIIHashes: ["c"],
      bridgeBalanceWei: 0n,
      bridgeIsContract: false,
      operatorFunded: false,
    });
    gates[0]!.passed = true;
    gates[1]!.passed = true;
    gates[2]!.passed = false;
    expect(
      resolveOperationalVerdict({
        gates,
        bridgeBalanceWei: 0n,
        bridgeIsContract: false,
        operatorFunded: false,
        speculativeReal: true,
      }),
    ).toBe("PHASE_II_SEALED");
  });

  it("buildSpeculativeReal produces OPERATIONAL windfall verdict when gates pass", () => {
    const report = buildSpeculativeReal({
      ...baseInput,
      executions: [
        { phase: "0", stepId: "windfall-hunt", command: "npm run windfall:hunt", status: "executed" },
        { phase: "0", stepId: "deploy-all", command: "npm run deploy:all-windfall", status: "executed" },
        { phase: "I", stepId: "pos-evidence", command: "npm run pos:evidence", status: "executed" },
        { phase: "I", stepId: "zk-validate", command: "npm run zk:validate", status: "executed" },
        { phase: "II", stepId: "retrocausal-seal", command: "npm run speculative:real", status: "executed" },
      ],
    });
    expect(report.speculativeReal).toBe(true);
    expect(report.honesty.doesNotMint137Eth).toBe(true);
    expect(report.phaseGates.length).toBe(3);
    expect(report.retrocausalSeal.seal).toHaveLength(64);
  });

  it("never claims 137 ETH unlocked in operational summary", () => {
    const report = buildSpeculativeReal(baseInput);
    expect(report.honestSummary).not.toMatch(/137 ETH unlocked/i);
    expect(report.honesty.doesNotMint137Eth).toBe(true);
  });

  it("stepExecutionHash is deterministic", () => {
    const a = stepExecutionHash("windfall-hunt", '{"kind":"windfall"}');
    const b = stepExecutionHash("windfall-hunt", '{"kind":"windfall"}');
    expect(a).toBe(b);
  });

  it("requireSpeculativeRealPreflight passes when flag off", () => {
    const r = requireSpeculativeRealPreflight({ env: {}, rootDir: "/nonexistent" });
    expect(r.ok).toBe(true);
  });

  it("pipeline has real script commands for all phases", () => {
    expect(SPECULATIVE_REAL_PIPELINE.some((s) => s.npmScript === "windfall:hunt")).toBe(true);
    expect(SPECULATIVE_REAL_PIPELINE.some((s) => s.npmScript === "deploy:all-windfall")).toBe(true);
    expect(SPECULATIVE_REAL_PIPELINE.some((s) => s.npmScript === "pos:evidence")).toBe(true);
    expect(SPECULATIVE_REAL_PIPELINE.some((s) => s.npmScript === "zk:validate")).toBe(true);
  });

  it("trace lines include operational verdict", () => {
    const report = buildSpeculativeReal(baseInput);
    const lines = speculativeRealTraceLines(report);
    expect(lines.some((l) => /operational:/.test(l))).toBe(true);
    expect(lines.some((l) => /PHASE GATES/.test(l))).toBe(true);
  });
});
