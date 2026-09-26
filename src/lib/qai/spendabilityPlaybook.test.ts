import { describe, expect, it } from "vitest";
import {
  aaveCollateralRequired,
  buildSpendabilityPlaybook,
  minimumDeployGasEth,
  spendabilityTraceLines,
} from "./spendabilityPlaybook";
import { CANONICAL_BOOTY_ETH } from "../pirateTreasureFunding";
import { EXCAL_CREATE2_PREDICTED } from "../eip7949Excal";
import { UNIFIED_STATE_SIG } from "../skyntProvenance";

describe("spendabilityPlaybook", () => {
  const baseProbe = {
    vaultL1Wei: 4_799_693_119_737n,
    vaultZkWei: 6_664_630_444_351_097n,
    operatorL1Wei: 0n,
    skyntPortfolioL1Wei: 155_757_356_182_537n,
    create2HasCode: false,
    create2Wei: 0n,
    provenance: {
      stateSig: UNIFIED_STATE_SIG,
      verdict: "PROOF-LOCKED",
      onChainL1TxFound: 0,
    },
    tetra: {
      tipHash: "000df8343b0990ac",
      predictedL1: EXCAL_CREATE2_PREDICTED,
      excalNodeMatchesCreate2: true,
    },
  };

  it("never marks 137 ETH as spendable on L1", () => {
    const pb = buildSpendabilityPlaybook(baseProbe);
    expect(pb.proofLedger.spendableOnL1).toBe(false);
    expect(pb.proofLedger.canonicalEth).toBe(CANONICAL_BOOTY_ETH);
    expect(pb.l1Reality.spendableCanonical).toBe(false);
    expect(pb.operatorPlan.unlocks137Eth).toBe(false);
    expect(pb.honesty.doesNotMint137Eth).toBe(true);
    expect(pb.honesty.notSpendableL1Eth).toBe(true);
  });

  it("ranks external funding and refuses genesis sweep", () => {
    const pb = buildSpendabilityPlaybook(baseProbe);
    expect(pb.rankedByFeasibility[0]).toBe("external-operator-funding");
    const genesis = pb.paths.find((p) => p.id === "bitcoin-genesis-sweep");
    expect(genesis?.feasibility).toBe("refused");
    expect(genesis?.honesty.neverSweepGenesis).toBe(true);
    const proofColl = pb.paths.find((p) => p.id === "proof-ledger-as-collateral");
    expect(proofColl?.feasibility).toBe("refused");
  });

  it("computes Aave collateral for minimum deploy gas", () => {
    const minGas = minimumDeployGasEth();
    expect(minGas).toBeGreaterThan(0);
    const coll = aaveCollateralRequired(minGas);
    expect(coll).toBeGreaterThan(minGas);
    const pb = buildSpendabilityPlaybook(baseProbe);
    expect(pb.operatorPlan.aaveCollateralForMinGasEth).toBeCloseTo(coll, 6);
  });

  it("cross-references Tetra-PoW when provided", () => {
    const pb = buildSpendabilityPlaybook(baseProbe);
    expect(pb.tetraCrossRef?.tipHash).toBe("000df8343b0990ac");
    expect(pb.tetraCrossRef?.excalNodeMatchesCreate2).toBe(true);
  });

  it("emits trace lines without claiming unlock", () => {
    const pb = buildSpendabilityPlaybook(baseProbe);
    const text = spendabilityTraceLines(pb).join("\n");
    expect(text).toMatch(/NOT spendable L1/i);
    expect(text).not.toMatch(/unlocked 137/i);
  });

  it("all paths have canUnlock137Eth false", () => {
    const pb = buildSpendabilityPlaybook(baseProbe);
    for (const p of pb.paths) {
      expect(p.canUnlock137Eth).toBe(false);
      expect(p.honesty.doesNotMint137Eth).toBe(true);
    }
  });
});
