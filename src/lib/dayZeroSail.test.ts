import { describe, expect, it } from "vitest";
import { padHex } from "viem";
import { CREATE2_SALT } from "./skyntProvenance";
import { CREATE2_FACTORY, GENESIS_CREATE2_SALT, predictSphinxBridgeAddress } from "./bootyInject";
import {
  LETTER_OF_MARQUE,
  buildDayZeroStatus,
  decideDayZeroAction,
  evaluateDayZeroKeel,
  isSlackTide,
} from "./dayZeroSail";

describe("dayZeroSail", () => {
  it("pads genesis salt to bytes32", () => {
    expect(GENESIS_CREATE2_SALT).toBe(padHex(CREATE2_SALT, { size: 32 }));
    expect(GENESIS_CREATE2_SALT.endsWith("7c2bac1d")).toBe(true);
  });

  it("predicts a deterministic CREATE2 berth", () => {
    const a = predictSphinxBridgeAddress("0x6080604052");
    const b = predictSphinxBridgeAddress("0x6080604052");
    expect(a).toBe(b);
    expect(a.startsWith("0x")).toBe(true);
    expect(a).not.toBe(CREATE2_FACTORY);
  });

  it("funds keel only when dust+refunds beat sweep+deploy — 137 ETH excluded", () => {
    const funded = evaluateDayZeroKeel({
      reclaimableWei: 10_000_000_000_000_000n,
      refundWei: 1_000_000_000_000_000n,
      sweepFeeWei: 21_000n,
      l1WeiPerGas: 50_000_000n, // 0.05 gwei
      zkWeiPerGas: 50_000_000n,
      zkSyncLeftoverWei: 6_000_000_000_000_000n,
    });
    expect(funded.engineKeelFunded).toBe(true);
    expect(funded.ghostGalleonExcludedWei.startsWith("137")).toBe(true);

    const dry = evaluateDayZeroKeel({
      reclaimableWei: 1_000n,
      sweepFeeWei: 1_000_000_000_000_000n,
      l1WeiPerGas: 30_000_000_000n,
      zkWeiPerGas: 30_000_000_000n,
      zkSyncLeftoverWei: 0n,
    });
    expect(dry.engineKeelFunded).toBe(false);
  });

  it("withdraws the longboat first when leftover covers withdraw+dock and vault key exists", () => {
    const keel = evaluateDayZeroKeel({
      reclaimableWei: 7_000_000_000_000_000n,
      sweepFeeWei: 0n,
      l1WeiPerGas: 50_000_000n,
      zkWeiPerGas: 50_000_000n,
      zkSyncLeftoverWei: 7_000_000_000_000_000n,
    });
    expect(
      decideDayZeroAction({ keel, slackTide: true, hasVaultKey: true, hasL1SignerGas: false }),
    ).toBe("withdraw_zksync_then_create2");
  });

  it("CREATE2-docks empty when keel is funded and signer has L1 gas but no vault key", () => {
    const keel = evaluateDayZeroKeel({
      reclaimableWei: 10_000_000_000_000_000n,
      sweepFeeWei: 0n,
      l1WeiPerGas: 50_000_000n,
      zkWeiPerGas: 50_000_000n,
      zkSyncLeftoverWei: 1000n,
    });
    expect(
      decideDayZeroAction({ keel, slackTide: true, hasVaultKey: false, hasL1SignerGas: true }),
    ).toBe("create2_dock_empty");
  });

  it("beachcombs when keel is unfunded", () => {
    const keel = evaluateDayZeroKeel({
      reclaimableWei: 1n,
      sweepFeeWei: 1n,
      l1WeiPerGas: 50_000_000_000n,
      zkWeiPerGas: 50_000_000_000n,
      zkSyncLeftoverWei: 0n,
    });
    expect(
      decideDayZeroAction({ keel, slackTide: true, hasVaultKey: false, hasL1SignerGas: false }),
    ).toBe("beachcomb_only");
  });

  it("waits for slack tide", () => {
    const noonMonday = new Date("2026-08-31T12:00:00Z"); // Monday
    expect(isSlackTide(noonMonday, 5_000_000_000n)).toBe(false);
    expect(isSlackTide(noonMonday, 100_000_000n)).toBe(true);
    expect(isSlackTide(new Date("2026-08-29T12:00:00Z"), 5_000_000_000n)).toBe(true); // Saturday
  });

  it("ships letter of marque and claim value 0", () => {
    const keel = evaluateDayZeroKeel({
      reclaimableWei: 1n,
      sweepFeeWei: 0n,
      l1WeiPerGas: 1n,
      zkWeiPerGas: 1n,
      zkSyncLeftoverWei: 0n,
    });
    const status = buildDayZeroStatus({
      keel,
      slackTide: true,
      nextAction: "beachcomb_only",
      predictedBridge: "0x1111111111111111111111111111111111111111",
    });
    expect(status.claimValueWei).toBe("0");
    expect(status.letterOfMarque).toEqual([...LETTER_OF_MARQUE]);
    expect(status.captainsCutDest).toBe("0x1111111111111111111111111111111111111111");
    expect(status.blockers.some((b) => b.includes("ghost galleon"))).toBe(true);
  });
});
