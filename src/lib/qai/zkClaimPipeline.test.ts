import { describe, expect, it } from "vitest";
import starkRaw from "../../../public/treasure/stark-bridge-claim-1814332222_88b0.json";
import groth16Raw from "../../../zk/examples/groth16-booty-lock.json";
import halo2Raw from "../../../zk/examples/halo2-booty-lock.json";
import halo3Raw from "../../../zk/examples/halo3-booty-lock.json";
import circomRaw from "../../../zk/examples/circom-booty-lock.json";
import {
  buildStarknetClaimEvidence,
  skyntPublicInputBinding,
} from "./starknetClaimEvidence";
import {
  assessSubmitPreflight,
  bindPublicSignalsToSkynt,
  buildZkClaimPipeline,
  derivePipelineVerdict,
  isBn128FieldElement,
  validateCircomBundle,
  validateGroth16Proof,
  validateHalo2Proof,
  validateHalo3Proof,
  type Groth16Proof,
  type Halo2Proof,
  type CircomProofBundle,
} from "./zkClaimPipeline";
import { type StarkBridgeClaimInput } from "../zkStarknetClaim";

const stark = starkRaw as StarkBridgeClaimInput;

describe("starknetClaimEvidence", () => {
  it("builds EVIDENCE_ONLY from stark bridge artifact", () => {
    const ev = buildStarknetClaimEvidence(stark);
    expect(ev.verdict).toBe("EVIDENCE_ONLY");
    expect(ev.spendable).toBe(false);
    expect(ev.validationErrors).toEqual([]);
    expect(ev.bootyWei).toBe("137190325000000000000");
  });

  it("computes stable public input binding", () => {
    const ev = buildStarknetClaimEvidence(stark);
    const binding = skyntPublicInputBinding({
      stateSig: ev.stateSig,
      lockCommitment: ev.lockCommitment,
      bootyWei: ev.bootyWei,
      traceRoot: ev.traceRoot,
      nonce: ev.nonce,
    });
    expect(binding).toBe(ev.publicInputBinding);
  });
});

describe("zkClaimPipeline proof parsing", () => {
  const evidence = buildStarknetClaimEvidence(stark);
  const binding = {
    stateSig: evidence.stateSig,
    lockCommitment: evidence.lockCommitment,
    bootyWei: evidence.bootyWei,
    traceRoot: evidence.traceRoot,
    nonce: evidence.nonce,
    vault: evidence.vault,
  };

  it("accepts bn128 field elements", () => {
    expect(isBn128FieldElement("0")).toBe(true);
    expect(isBn128FieldElement("137190325000000000000")).toBe(true);
    expect(isBn128FieldElement("not-a-number")).toBe(false);
  });

  it("validates example Groth16 structure + binding", () => {
    const result = validateGroth16Proof(
      groth16Raw.proof as Groth16Proof,
      groth16Raw.publicSignals,
      binding,
    );
    expect(result.valid).toBe(true);
    expect(result.scheme).toBe("groth16");
  });

  it("validates Halo2 and Halo3 examples", () => {
    expect(validateHalo2Proof(halo2Raw as Halo2Proof, binding).valid).toBe(true);
    const h3 = validateHalo3Proof(halo3Raw as Halo2Proof, binding);
    expect(h3.valid).toBe(true);
    expect(h3.notes.some((n) => n.includes("Halo3"))).toBe(true);
  });

  it("validates Circom bundle", () => {
    expect(validateCircomBundle(circomRaw as CircomProofBundle, binding).valid).toBe(true);
  });

  it("rejects unbound public signals", () => {
    const bad = validateGroth16Proof(
      groth16Raw.proof as Groth16Proof,
      ["1", "2", "3"],
      binding,
    );
    expect(bad.valid).toBe(false);
    expect(bad.publicInputBound).toBe(false);
  });
});

describe("zkClaimPipeline submit fail-closed", () => {
  const evidence = buildStarknetClaimEvidence(stark);

  it("assessSubmitPreflight blocks EOA vault and unfunded operator", () => {
    const { ready, blockers } = assessSubmitPreflight({
      signerPresent: false,
      bridgeIsContract: false,
      bridgeBalanceWei: "0",
      bridgeBalanceEth: 0,
      vault: evidence.vault,
      claimValueWei: "0",
      simulationOk: false,
      blockers: ["Vault is EOA"],
    });
    expect(ready).toBe(false);
    expect(blockers.some((b) => b.includes("EOA"))).toBe(true);
    expect(blockers.some((b) => b.includes("operator key"))).toBe(true);
  });

  it("rejects non-zero claim value", () => {
    const { ready, blockers } = assessSubmitPreflight({
      signerPresent: true,
      signerFunded: true,
      bridgeIsContract: true,
      bridgeBalanceWei: "137190325000000000000",
      bridgeBalanceEth: 137.19,
      vault: evidence.vault,
      claimValueWei: "137190325000000000000",
      simulationOk: true,
      blockers: [],
    });
    expect(ready).toBe(false);
    expect(blockers.some((b) => b.includes("value must be 0"))).toBe(true);
  });

  it("builds pipeline with VALIDATED_EVIDENCE when preflight blocked", () => {
    const artifact = buildZkClaimPipeline({
      starknetEvidence: evidence,
      groth16: {
        proof: groth16Raw.proof as Groth16Proof,
        publicSignals: groth16Raw.publicSignals,
      },
      halo2: halo2Raw as Halo2Proof,
      halo3: halo3Raw as Halo2Proof,
      circom: circomRaw as CircomProofBundle,
      preflight: {
        signerPresent: false,
        bridgeIsContract: false,
        bridgeBalanceWei: "0",
        bridgeBalanceEth: 0,
        vault: evidence.vault,
        claimValueWei: "0",
        simulationOk: false,
        blockers: ["Vault is EOA"],
      },
    });
    expect(artifact.verdict).toBe("VALIDATED_EVIDENCE");
    expect(artifact.spendable).toBe(false);
    expect(artifact.claimCalldata.valueWei).toBe("0");
    expect(artifact.schemes.length).toBeGreaterThanOrEqual(5);
  });

  it("derivePipelineVerdict returns SUBMIT_READY only when preflight passes", () => {
    const schemes = [{ scheme: "stark" as const, valid: true, structuralOk: true, publicInputBound: true, errors: [], notes: [] }];
    expect(
      derivePipelineVerdict(schemes, {
        signerPresent: true,
        signerFunded: true,
        bridgeIsContract: true,
        bridgeBalanceWei: "137190325000000000000",
        bridgeBalanceEth: 137.19,
        vault: evidence.vault,
        claimValueWei: "0",
        simulationOk: true,
        blockers: [],
      }),
    ).toBe("SUBMIT_READY");
  });

  it("bindPublicSignalsToSkynt accepts example signals", () => {
    const bound = bindPublicSignalsToSkynt(groth16Raw.publicSignals, {
      stateSig: evidence.stateSig,
      lockCommitment: evidence.lockCommitment,
      bootyWei: evidence.bootyWei,
      traceRoot: evidence.traceRoot,
      nonce: evidence.nonce,
      vault: evidence.vault,
    });
    expect(bound.ok).toBe(true);
  });
});
