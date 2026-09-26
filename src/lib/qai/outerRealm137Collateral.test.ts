import { describe, expect, it } from "vitest";
import {
  buildCollateralCovenant,
  buildOuterRealm137Collateral,
  computeChronoloanDraw,
  FINE_STRUCTURE_COUPLING,
  OUTER_REALM_137_KIND,
  outerRealm137TraceLines,
} from "./outerRealm137Collateral";
import { CANONICAL_BOOTY_ETH } from "../pirateTreasureFunding";
import { merkabaUnfold } from "../sacredGeometry/merkabaUnfold";

describe("outerRealm137Collateral", () => {
  it("computes chronoloan draw at 1/137 LTV", () => {
    const terms = computeChronoloanDraw();
    expect(terms.ltvDivisor).toBe(FINE_STRUCTURE_COUPLING);
    expect(terms.collateralEth).toBe(CANONICAL_BOOTY_ETH);
    expect(terms.maxDrawEth).toBeCloseTo(CANONICAL_BOOTY_ETH / FINE_STRUCTURE_COUPLING, 5);
    expect(terms.drawUnit).toBe("proof_ledger_eth_not_l1");
    expect(terms.drawBlockers.some((b) => /does not mint/i.test(b))).toBe(true);
  });

  it("builds covenant with stateSig and vault", () => {
    const covenant = buildCollateralCovenant("test-intent");
    expect(covenant.stateSig).toMatch(/^0x/);
    expect(covenant.vault).toMatch(/^0x/);
    expect(covenant.canonicalEth).toBe(CANONICAL_BOOTY_ETH);
    expect(covenant.covenantHashHex).toHaveLength(64);
    expect(covenant.intent).toBe("test-intent");
  });

  it("fold seal round-trips with ledger", () => {
    const seal = buildOuterRealm137Collateral();
    const unfolded = merkabaUnfold(seal.foldDigestHex, seal.foldLedger);
    expect(unfolded.verified).toBe(true);
    expect(seal.foldDigestHex).toBe(seal.foldLedger.digestHex);
  });

  it("maps eight outer-realm uncertainty octants", () => {
    const seal = buildOuterRealm137Collateral();
    expect(seal.outerRealmOctants).toHaveLength(8);
    expect(seal.outerRealmOctants.map((o) => o.octant)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(seal.outerRealmOctants.every((o) => o.foldStep === "cube_trace")).toBe(true);
  });

  it("artifact is speculative and does not claim L1 mint", () => {
    const seal = buildOuterRealm137Collateral();
    expect(seal.kind).toBe(OUTER_REALM_137_KIND);
    expect(seal.speculative).toBe(true);
    expect(seal.honesty.doesNotMint137Eth).toBe(true);
    expect(seal.honesty.collateralIsProofLedgerOnly).toBe(true);
    expect(seal.honesty.notOnChainCollateral).toBe(true);
    expect(seal.verdict).toBe("SPECULATIVE_CHRONOLOAN_RECEIPT");
  });

  it("binds collateral to full_node_state consensus phase", () => {
    const seal = buildOuterRealm137Collateral();
    expect(seal.consensusBinding.collateralPhase).toBe("full_node_state");
    expect(seal.consensusBinding.sealPhase).toBe("sealed_header");
  });

  it("trace lines include chronoloan and octants", () => {
    const lines = outerRealm137TraceLines();
    const text = lines.join("\n");
    expect(text).toMatch(/OUTER REALM/);
    expect(text).toMatch(/Chronoloan/);
    expect(text).toMatch(/1\/137/);
    expect(text).toMatch(/SPECULATIVE_CHRONOLOAN_RECEIPT/);
    expect(lines.length).toBeGreaterThan(20);
  });
});
