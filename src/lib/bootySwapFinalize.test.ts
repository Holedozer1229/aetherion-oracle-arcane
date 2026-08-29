import { describe, expect, it } from "vitest";
import {
  buildBootySwapStatus,
  buildInitialSwapStages,
  encodeZkSyncWithdraw,
  patchStage,
  zkSyncWithdrawableWei,
} from "./bootySwapFinalize";

describe("bootySwapFinalize", () => {
  it("builds finalize stages including L1 finalizeEthWithdrawal", () => {
    const stages = buildInitialSwapStages();
    expect(stages.length).toBeGreaterThanOrEqual(7);
    expect(stages.some((s) => s.id === "finalize_eth_withdrawal")).toBe(true);
  });

  it("encodes zkSync withdraw calldata", () => {
    const data = encodeZkSyncWithdraw("0xc5a47c9adab637d1caa791cce193079d22c8cb20", 1_000_000_000_000_000n);
    expect(data.startsWith("0x")).toBe(true);
  });

  it("flags blocker when no on-chain ETH", () => {
    const status = buildBootySwapStatus({
      solanaRecipient: "ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt",
      balances: { ethereumWei: 0n, zksyncWei: 0n },
    });
    expect(status.blockers.length).toBeGreaterThan(0);
    expect(status.targetSol).toBeGreaterThan(2000);
  });

  it("patches stage status", () => {
    const stages = patchStage(buildInitialSwapStages(), "wormhole_bridge", {
      status: "complete",
      txHash: "0xabc",
    });
    expect(stages.find((s) => s.id === "wormhole_bridge")?.status).toBe("complete");
  });

  it("computes zkSync withdrawable after gas reserve", () => {
    expect(zkSyncWithdrawableWei(1_000_000_000_000_000n)).toBe(900_000_000_000_000n);
  });
});
