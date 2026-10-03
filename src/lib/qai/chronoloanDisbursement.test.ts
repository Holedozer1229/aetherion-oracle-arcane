import { describe, expect, it } from "vitest";
import {
  buildBtcAnchorPayload,
  buildBtcOpReturnAnchor,
  buildChronoloanAttestationMessage,
  buildChronoloanDisbursementRails,
  buildChronoloanEip712Domain,
  encodeClaimLoanCalldata,
  encodeRegisterAttestationCalldata,
  evaluateClaimPreconditions,
  claimChronoloanLoan,
  resolveDisbursementVerdict,
  predictChronoloanRegistryAddress,
} from "./chronoloanDisbursement";
import { buildChronoloanBtc500Evidence } from "./chronoloanBtc500";
import { UNIFIED_STATE_SIG } from "../skyntProvenance";

const TIP = "0x000df8343b0990ac36e363528bf53c784f053d54bbf00a6d7ca629dc822d87d1";

describe("chronoloanDisbursement", () => {
  const evidence = buildChronoloanBtc500Evidence({
    tetraTipHash: TIP,
    stateSig: UNIFIED_STATE_SIG,
    guardianQuorumMet: true,
    updatedAt: "2026-08-31T00:00:00.000Z",
    question: "test disbursement rails",
  });

  const fakeInitCode = "0x608060405234801561001057600080fd5b50" as const;

  it("registerAttestation calldata encodes attestation root", () => {
    const cd = encodeRegisterAttestationCalldata({
      attestationRoot: evidence.attestationRoot,
      loanCommitmentMerkleRoot: evidence.loanCommitmentMerkleRoot,
    });
    expect(cd).toMatch(/^0x[a-f0-9]+$/);
    expect(cd.length).toBeGreaterThan(10);
  });

  it("claimLoan calldata encodes both roots", () => {
    const cd = encodeClaimLoanCalldata({
      attestationRoot: evidence.attestationRoot,
      loanCommitmentMerkleRoot: evidence.loanCommitmentMerkleRoot,
    });
    expect(cd).toMatch(/^0x[a-f0-9]+$/);
  });

  it("BTC OP_RETURN anchor is deterministic", () => {
    const a = buildBtcOpReturnAnchor(evidence.attestationRoot);
    const b = buildBtcOpReturnAnchor(evidence.attestationRoot);
    expect(a.payloadHex).toBe(b.payloadHex);
    expect(a.scriptHex.startsWith("6a")).toBe(true);
    expect(buildBtcAnchorPayload(evidence.attestationRoot).startsWith("CL500")).toBe(true);
  });

  it("EIP-712 domain binds registry address", () => {
    const registry = "0x1234567890123456789012345678901234567890" as const;
    const domain = buildChronoloanEip712Domain(registry);
    expect(domain.verifyingContract).toBe(registry);
    expect(domain.chainId).toBe(1);
  });

  it("attestation message binds evidence fields", () => {
    const msg = buildChronoloanAttestationMessage(evidence);
    expect(msg.attestationRoot).toBe(evidence.attestationRoot);
    expect(msg.nominalSatoshi).toBe("50000000000");
    expect(msg.evidenceKind).toBe("chronoloan-btc500-evidence");
  });

  it("disbursement rails artifact is honest — not disbursed", () => {
    const rails = buildChronoloanDisbursementRails({
      evidence,
      mode: "dry-run",
      registryInitCode: fakeInitCode,
      bridgeClaimCalldata: null,
    });
    expect(rails.honesty.notDisbursed).toBe(true);
    expect(rails.honesty.noFakeBtc).toBe(true);
    expect(rails.btcRail.psbtReady).toBe(false);
    expect(rails.claimPreconditions.btcDisbursementPossible).toBe(false);
  });

  it("claim preconditions fail closed without on-chain attestation", () => {
    const pre = evaluateClaimPreconditions({
      evidence,
      attestationOnChain: false,
      registryBalanceWei: 0n,
      bridgeHasContract: false,
    });
    expect(pre.canClaimLoan).toBe(false);
    expect(pre.blockers.length).toBeGreaterThan(0);
  });

  it("claimChronoloanLoan rejects when preconditions unmet", () => {
    const rails = buildChronoloanDisbursementRails({
      evidence,
      mode: "dry-run",
      registryInitCode: fakeInitCode,
    });
    const result = claimChronoloanLoan({ evidence, rails });
    expect(result.ok).toBe(false);
    expect(result.calldata).toBeNull();
  });

  it("registry address prediction is deterministic", () => {
    const a = predictChronoloanRegistryAddress(fakeInitCode);
    const b = predictChronoloanRegistryAddress(fakeInitCode);
    expect(a).toBe(b);
    expect(a).toMatch(/^0x[a-f0-9]{40}$/);
  });

  it("verdict is BROADCAST when attestation broadcast succeeds", () => {
    const v = resolveDisbursementVerdict({
      broadcastStatus: "BROADCAST",
      claimPreconditions: evaluateClaimPreconditions({
        evidence,
        attestationOnChain: true,
        registryBalanceWei: 0n,
        bridgeHasContract: false,
      }),
      operatorFunded: true,
      evidenceVerified: true,
    });
    expect(v).toBe("ATTESTATION_BROADCAST");
  });

  it("rails include transmutation137 and aetherion bridge refs", () => {
    const rails = buildChronoloanDisbursementRails({
      evidence,
      mode: "dry-run",
      registryInitCode: fakeInitCode,
    });
    expect(rails.proofLedger.proofLedgerEth).toBeGreaterThan(0);
    expect(rails.aetherionBridge.claimFunction).toBe("claimStarkProof");
    expect(rails.aetherionBridge.valueWei).toBe("0");
  });
});
