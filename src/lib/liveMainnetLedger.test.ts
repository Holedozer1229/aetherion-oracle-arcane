import { describe, expect, it } from "vitest";
import { CANONICAL_BOOTY_ETH, TREASURE_VAULT } from "./pirateTreasureFunding";
import { FLYWHEEL_BERTH } from "./unchartedDustFlywheel";
import {
  SOLANA_DERIVED_EVM,
  buildLiveMainnetLedger,
  classifyAccount,
  ledgerHash,
  planLedgerAnchor,
} from "./liveMainnetLedger";

describe("liveMainnetLedger", () => {
  it("classifies empty berth vs keyed leftover vs ghost", () => {
    expect(classifyAccount({ wei: 0n, hasCode: false, role: "create2_berth" })).toBe("empty");
    expect(classifyAccount({ wei: 1n, hasCode: false, role: "treasure_vault" })).toBe("spendable_if_keyed");
    expect(classifyAccount({ wei: 0n, hasCode: true, role: "skynt_portfolio" })).toBe("inventory_only");
    expect(classifyAccount({ wei: 10n ** 18n, hasCode: false, role: "ghost_galleon" })).toBe("ledger_only");
  });

  it("hashes deterministically and never spends 137 ETH", () => {
    const a = buildLiveMainnetLedger({
      updatedAt: "2026-08-29T00:00:00.000Z",
      accounts: [
        { address: TREASURE_VAULT, role: "treasure_vault", chain: "ethereum", chainId: 1, wei: 1000n },
        { address: FLYWHEEL_BERTH, role: "create2_berth", chain: "ethereum", chainId: 1, wei: 0n },
        { address: SOLANA_DERIVED_EVM, role: "operator", chain: "ethereum", chainId: 1, wei: 0n },
      ],
    });
    const b = buildLiveMainnetLedger({
      updatedAt: "2026-08-29T00:00:00.000Z",
      accounts: [
        { address: TREASURE_VAULT, role: "treasure_vault", chain: "ethereum", chainId: 1, wei: 1000n },
        { address: FLYWHEEL_BERTH, role: "create2_berth", chain: "ethereum", chainId: 1, wei: 0n },
        { address: SOLANA_DERIVED_EVM, role: "operator", chain: "ethereum", chainId: 1, wei: 0n },
      ],
    });
    expect(a.hash).toBe(b.hash);
    expect(a.hash.startsWith("0x")).toBe(true);
    expect(a.totals.ghostGalleonEth).toBe(CANONICAL_BOOTY_ETH);
    expect(a.totals.ghostGalleonSpendable).toBe(false);
    expect(a.berth.empty).toBe(true);
    expect(a.operator.canBroadcast).toBe(false);
  });

  it("fail-closes the on-chain hash post without gas", () => {
    expect(planLedgerAnchor({ live: false, operatorL1Wei: 0n, postCostWei: 1n }).blocker).toBe("dry_run_default");
    expect(
      planLedgerAnchor({ live: true, signerAddress: SOLANA_DERIVED_EVM, operatorL1Wei: 0n, postCostWei: 1n }).blocker,
    ).toBe("operator_l1_empty");
  });
});
