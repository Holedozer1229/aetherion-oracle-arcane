import { describe, expect, it } from "vitest";
import {
  computeRollupFundingFromTreasure,
  ROLLUP_SOL_BUDGET,
  targetSolFromTreasure,
  TREASURE_PROOFS,
  TREASURE_VAULT,
} from "./pirateTreasureFunding";

describe("pirateTreasureFunding", () => {
  it("aggregates Davy Jones canonical booty + micro bridge claims", () => {
    const ledger = computeRollupFundingFromTreasure();
    expect(ledger.canonicalEthBooty).toBeGreaterThanOrEqual(137);
    expect(ledger.microBridgeEth).toBeGreaterThan(0);
    expect(ledger.totalEthBooty).toBeGreaterThan(137);
    expect(ledger.verifiedCount).toBe(TREASURE_PROOFS.length);
  });

  it("treasure surplus fully funds rollup SOL budget", () => {
    const ledger = computeRollupFundingFromTreasure();
    expect(ledger.fullyFunded).toBe(true);
    expect(ledger.solAffordable).toBeGreaterThan(ROLLUP_SOL_BUDGET);
    expect(ledger.surplusSol).toBeGreaterThan(0);
    expect(ledger.captainGreeting).toMatch(/Arrr/);
  });

  it("targets mainnet SOL budget from full canonical booty", () => {
    const ledger = computeRollupFundingFromTreasure();
    expect(targetSolFromTreasure(ledger, "mainnet-beta")).toBeGreaterThan(2000);
  });

  it("targets deploy budget capped by affordable SOL on devnet", () => {
    expect(targetSolFromTreasure()).toBe(ROLLUP_SOL_BUDGET);
  });

  it("points treasure vault at Sphinx bridge dest", () => {
    expect(TREASURE_VAULT).toMatch(/^0x[a-fA-F0-9]{40}$/);
    const davy = TREASURE_PROOFS.find((p) => p.kind === "davy_jones_receipt");
    expect(davy?.guardians).toContain("Blackbeard");
  });
});
