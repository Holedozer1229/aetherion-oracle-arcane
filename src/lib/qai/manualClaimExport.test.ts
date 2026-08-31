import { describe, expect, it } from "vitest";
import starkRaw from "../../../public/treasure/stark-bridge-claim-1814332222_88b0.json";
import {
  buildManualClaimExport,
  buildManualSteps,
  buildPreflightChecklist,
  buildWindfallStatus,
  MANUAL_CLAIM_HONESTY,
} from "./manualClaimExport";
import { buildStarknetClaimEvidence } from "./starknetClaimEvidence";
import type { StarkBridgeClaimInput } from "../zkStarknetClaim";
import type { ClaimSubmitPreflight } from "./zkClaimPipeline";
import { buildWindfallHunt } from "../windfallHunt";

const stark = starkRaw as StarkBridgeClaimInput;

const basePreflight: ClaimSubmitPreflight = {
  signerPresent: false,
  signerFunded: false,
  bridgeIsContract: false,
  bridgeBalanceWei: "4799693119737",
  bridgeBalanceEth: 0.000004799693119737,
  vault: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
  claimValueWei: "0",
  simulationOk: false,
  blockers: ["Vault is EOA — deploy SphinxBootyBridge first"],
};

describe("manualClaimExport", () => {
  it("builds export with STARK proof and claimStarkProof calldata", () => {
    const artifact = buildManualClaimExport({
      starkBridge: stark,
      preflight: basePreflight,
      predictedCreate2Bridge: "0x1234567890123456789012345678901234567890",
      groth16: {
        proof: {
          pi_a: ["1", "2", "1"],
          pi_b: [
            ["1", "2"],
            ["3", "4"],
            ["1", "0"],
          ],
          pi_c: ["5", "6", "1"],
        },
        publicSignals: [
          "28433152982126780341797453817925649329103353756830713925565884540914216237545",
          "9835059580760848586789910082320007501602596496425054851789345509774746597268",
          "137190325000000000000",
          "109885565508500918639185584009010857281527402466495418916973683016887402395853",
        ],
        artifact: "zk/examples/groth16-booty-lock.json",
      },
    });

    expect(artifact.kind).toBe("manual-claim-export");
    expect(artifact.honesty).toBe(MANUAL_CLAIM_HONESTY);
    expect(artifact.canonicalEthBooty).toBeCloseTo(137.19, 2);
    expect(artifact.stateSig).toMatch(/^0x/);
    expect(artifact.claimStarkProof.ethereum.function).toBe("claimStarkProof");
    expect(artifact.claimStarkProof.ethereum.valueWei).toBe("0");
    expect(artifact.claimStarkProof.ethereum.calldata).toMatch(/^0x7c8da064/);
    expect(artifact.starkProof.queriesVerified).toBeGreaterThanOrEqual(5);
    expect(artifact.starkProof.guardianQuorumMet).toBe(true);
    expect(artifact.publicInputs.bootyWei).toBe("137190325000000000000");
    expect(artifact.verdict).not.toBe("SUBMIT_READY");
    expect(artifact.spendable).toBe(false);
    expect(artifact.preflight.blockers.length).toBeGreaterThan(0);
  });

  it("preflight checklist marks vault EOA as blocked", () => {
    const evidence = buildStarknetClaimEvidence(stark);
    const checklist = buildPreflightChecklist(basePreflight, evidence);
    const bridgeCheck = checklist.find((c) => c.id === "bridge-contract");
    expect(bridgeCheck?.met).toBe(false);
    const valueCheck = checklist.find((c) => c.id === "claim-value-zero");
    expect(valueCheck?.met).toBe(true);
  });

  it("manual steps include copy-paste calldata on broadcast step", () => {
    const calldata = "0x7c8da064deadbeef" as `0x${string}`;
    const steps = buildManualSteps({
      calldata,
      vault: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
      bridgeContract: null,
      predictedCreate2: "0xabcd",
      stateSig: stark.stateSig as `0x${string}`,
      bootyWei: stark.lock.amountWei,
    });
    const broadcast = steps.find((s) => s.step === 6);
    expect(broadcast?.calldata).toBe(calldata);
    expect(broadcast?.valueWei).toBe("0");
    expect(steps[0]?.step).toBe(1);
    expect(steps.length).toBeGreaterThanOrEqual(7);
  });

  it("windfall status derives from hunt artifact", () => {
    const hunt = buildWindfallHunt({
      vaultL1Wei: 4799693119737n,
      vaultZkWei: 6664630444351097n,
      operatorL1Wei: 0n,
      skyntPortfolioL1Wei: 155757356182537n,
      live: false,
    });
    const status = buildWindfallStatus(hunt);
    expect(status.proofLedgerExcludedEth).toBe(137.190325);
    expect(status.topPath).not.toBeNull();
    expect(["MICRO_DUST_WINDFALL", "EVIDENCE_ONLY", "FAIL_CLOSED"]).toContain(status.verdict);
  });
});
