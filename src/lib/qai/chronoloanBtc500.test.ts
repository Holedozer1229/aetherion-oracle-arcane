import { describe, expect, it } from "vitest";
import {
  bip340TaggedCommitment,
  buildAttestationHash,
  buildAttestationRoot,
  buildChronoloanBtc500Evidence,
  buildLoanCommitmentLeaves,
  chronoloanBtc500TraceLines,
  loanCommitmentMerkleRoot,
  NOMINAL_BTC,
  resolveChronoloanBtc500Verdict,
} from "./chronoloanBtc500";
import { UNIFIED_STATE_SIG } from "../skyntProvenance";

const TIP = "0x000df8343b0990ac36e363528bf53c784f053d54bbf00a6d7ca629dc822d87d1";

describe("chronoloanBtc500", () => {
  const baseInput = {
    tetraTipHash: TIP,
    stateSig: UNIFIED_STATE_SIG,
    guardianQuorumMet: true,
    updatedAt: "2026-08-31T00:00:00.000Z",
    question: "test question for deterministic seal",
  };

  it("attestation hashes are deterministic", () => {
    const a = buildAttestationHash({
      tetraTipHash: TIP,
      stateSig: UNIFIED_STATE_SIG,
      retrocausalSeal: "seal-a",
      bip322Seal: "bip-seal",
      guardianQuorumMet: true,
    });
    const b = buildAttestationHash({
      tetraTipHash: TIP,
      stateSig: UNIFIED_STATE_SIG,
      retrocausalSeal: "seal-a",
      bip322Seal: "bip-seal",
      guardianQuorumMet: true,
    });
    expect(a).toBe(b);
    expect(a).toMatch(/^0x[a-f0-9]{64}$/);
  });

  it("merkle root is deterministic for loan commitment leaves", () => {
    const leaves = buildLoanCommitmentLeaves({
      nominalSatoshi: 50_000_000_000n,
      attestationRoot: ("0x" + "aa".repeat(32)) as `0x${string}`,
      stateSig: UNIFIED_STATE_SIG,
      tetraTipHash: TIP,
    });
    const rootA = loanCommitmentMerkleRoot(leaves);
    const rootB = loanCommitmentMerkleRoot(leaves);
    expect(rootA).toBe(rootB);
  });

  it("BIP-340 tagged commitment is deterministic", () => {
    const a = bip340TaggedCommitment("chronoloan-btc500|500");
    const b = bip340TaggedCommitment("chronoloan-btc500|500");
    expect(a).toBe(b);
  });

  it("full evidence bundle is deterministic with fixed updatedAt", () => {
    const a = buildChronoloanBtc500Evidence(baseInput);
    const b = buildChronoloanBtc500Evidence(baseInput);
    expect(a.attestationRoot).toBe(b.attestationRoot);
    expect(a.loanCommitmentMerkleRoot).toBe(b.loanCommitmentMerkleRoot);
    expect(a.cryptographicBundle.bip340.commitment).toBe(b.cryptographicBundle.bip340.commitment);
  });

  it("honesty rails: notDisbursed and noFakeLender always true", () => {
    const report = buildChronoloanBtc500Evidence(baseInput);
    expect(report.honesty.notDisbursed).toBe(true);
    expect(report.honesty.noFakeLender).toBe(true);
    expect(report.honesty.noFakeBankApproval).toBe(true);
    expect(report.honesty.neverSweepGenesis).toBe(true);
    expect(report.honesty.doesNotMint500Btc).toBe(true);
    expect(report.loanTerms.disbursed).toBe(false);
    expect(report.loanTerms.disbursementTxHash).toBeNull();
    expect(report.loanTerms.lender).toBeNull();
    expect(report.loanTerms.spendable).toBe(false);
  });

  it("verdict is never LOAN_DISBURSED", () => {
    const report = buildChronoloanBtc500Evidence(baseInput);
    expect(report.verdict).not.toBe("LOAN_DISBURSED");
    expect(["EVIDENCE_VERIFIED", "LOAN_INTENT_SEALED", "NOT_DISBURSED"]).toContain(report.verdict);
  });

  it("rejects LOAN_DISBURSED path without tx proof module", () => {
    expect(() =>
      resolveChronoloanBtc500Verdict({
        checklist: [],
        btcDisbursementTxHash: "0xdeadbeef",
      }),
    ).toThrow(/LOAN_DISBURSED/);
  });

  it("nominal BTC is 500", () => {
    const report = buildChronoloanBtc500Evidence(baseInput);
    expect(report.loanTerms.nominalBtc).toBe(NOMINAL_BTC);
    expect(report.loanTerms.nominalSatoshi).toBe("50000000000");
  });

  it("attestation root binds merkle + bip340 + unity seal", () => {
    const hash = buildAttestationHash({
      tetraTipHash: TIP,
      stateSig: UNIFIED_STATE_SIG,
      retrocausalSeal: "seal",
      bip322Seal: "bip",
      guardianQuorumMet: true,
    });
    const merkle = loanCommitmentMerkleRoot(
      buildLoanCommitmentLeaves({
        nominalSatoshi: 50_000_000_000n,
        attestationRoot: hash,
        stateSig: UNIFIED_STATE_SIG,
        tetraTipHash: TIP,
      }),
    );
    const bip340 = bip340TaggedCommitment("test");
    const root = buildAttestationRoot({
      attestationHash: hash,
      loanCommitmentMerkleRoot: merkle,
      bip340Commitment: bip340,
      unitySeal: "unity",
    });
    expect(root).toMatch(/^0x[a-f0-9]{64}$/);
  });

  it("trace lines include verdict and honesty summary", () => {
    const report = buildChronoloanBtc500Evidence(baseInput);
    const lines = chronoloanBtc500TraceLines(report);
    expect(lines.some((l) => l.includes(report.verdict))).toBe(true);
    expect(lines.some((l) => l.includes("NOT disbursed") || l.includes("disbursed:            false"))).toBe(true);
  });

  it("guardian quorum false yields lower verdict tier", () => {
    const sealed = buildChronoloanBtc500Evidence({ ...baseInput, guardianQuorumMet: true });
    const blocked = buildChronoloanBtc500Evidence({ ...baseInput, guardianQuorumMet: false });
    expect(sealed.verdict).toBe("EVIDENCE_VERIFIED");
    expect(blocked.verdict).not.toBe("EVIDENCE_VERIFIED");
  });
});
