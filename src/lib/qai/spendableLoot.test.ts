import { describe, expect, it } from "vitest";
import {
  buildSpendableLoot,
  computeSpendableLootLive,
  SPENDABLE_LOOT_KIND,
} from "./spendableLoot";
import { TREASURE_VAULT } from "../pirateTreasureFunding";

describe("spendableLoot", () => {
  it("computes spendable from gas export wallet", () => {
    const live = computeSpendableLootLive({
      gasExport: {
        address: "0x0a8Fc6a8115f7f328D7272cC51bBD13FD138aEA5",
        wei: 1_614_978_412_258_235n,
        keyControlled: true,
      },
      exportSender: {
        address: "0x3926D881A97bDEC33F490fB19aE39143C47Cda0e",
        wei: 320_774_664_000n,
        keyControlled: true,
      },
      vaultL1: { wei: 4_799_693_119_737n },
      vaultZk: { wei: 6_664_630_444_351_097n },
      skyntPortfolio: { wei: 155_757_356_182_537n },
      vaultKeySet: false,
    });
    expect(live.spendableNowEth).toBeGreaterThan(0);
    expect(live.proofLedgerEth).toBe(137.190325);
    expect(live.gapEth).toBeLessThan(137.19);
  });

  it("builds artifact with honesty flags", () => {
    const live = computeSpendableLootLive({
      gasExport: { address: "0xabc", wei: 0n, keyControlled: false },
      exportSender: { address: "0xdef", wei: 0n, keyControlled: false },
      vaultL1: { wei: 0n },
      vaultZk: { wei: 0n },
      skyntPortfolio: { wei: 0n },
      vaultKeySet: false,
    });
    const s = buildSpendableLoot(live, { vaultKeySet: false });
    expect(s.kind).toBe(SPENDABLE_LOOT_KIND);
    expect(s.proofLedger.spendableOnL1).toBe(false);
    expect(s.verdict).toBe("NOT_SPENDABLE");
    expect(s.proofLedger.vault).toBe(TREASURE_VAULT);
  });
});
