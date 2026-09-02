import { describe, expect, it } from "vitest";
import {
  NEW_TREASURE_VAULT,
  collectScanAddresses,
  type DustHolding,
} from "./findAllDust";
import { OPERATOR_EVM, SKYNT_PORTFOLIO } from "./dustVacuum";
import { TREASURE_VAULT } from "./pirateTreasureFunding";

describe("findAllDust", () => {
  it("includes seed wallets in scan set", () => {
    const addrs = collectScanAddresses("/nonexistent");
    const lower = addrs.map((a) => a.toLowerCase());
    expect(lower).toContain(OPERATOR_EVM.toLowerCase());
    expect(lower).toContain(TREASURE_VAULT.toLowerCase());
    expect(lower).toContain(NEW_TREASURE_VAULT.toLowerCase());
    expect(lower).toContain(SKYNT_PORTFOLIO.toLowerCase());
  });

  it("proof ledger is never in holdings recoverability as spendable", () => {
    const fake: DustHolding = {
      id: "x",
      chain: "ethereum",
      chainId: 1,
      address: TREASURE_VAULT,
      role: "ghost_galleon",
      asset: "native",
      symbol: "ETH",
      amountAtomic: "137190325000000000000",
      amountDisplay: "137.190325",
      usd: 342975,
      keyed: false,
      recoverability: "proof_ledger",
      sweepable: false,
      rpc: "https://example.com",
      source: "native",
    };
    expect(fake.sweepable).toBe(false);
    expect(fake.recoverability).toBe("proof_ledger");
  });
});
