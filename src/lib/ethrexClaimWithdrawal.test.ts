import { describe, expect, it } from "vitest";
import {
  buildWithdrawalPlan,
  computeWithdrawableL2,
  encodeEthrexClaimWithdrawal,
  encodeL2Withdraw,
  encodeZkSyncFinalizeEthWithdrawal,
  L2_GAS_RESERVE_WEI,
  ZKSYNC_L1_DIAMOND,
  ZKSYNC_L2_ETH_TOKEN,
} from "./ethrexClaimWithdrawal";
import { TREASURE_VAULT } from "./pirateTreasureFunding";

const PROOF = [
  `0x${"11".repeat(32)}`,
  `0x${"22".repeat(32)}`,
] as const;

describe("ethrexClaimWithdrawal", () => {
  it("encodes L2 withdraw(address)", () => {
    const data = encodeL2Withdraw(TREASURE_VAULT);
    expect(data.startsWith("0x")).toBe(true);
    expect(data.length).toBeGreaterThan(10);
  });

  it("encodes ethrex claimWithdrawal(amount, batch, messageId, proof)", () => {
    const data = encodeEthrexClaimWithdrawal({
      claimedAmountWei: "6733194498430073",
      withdrawalBatchNumber: "42",
      withdrawalMessageId: "1",
      withdrawalProof: [...PROOF],
    });
    expect(data.startsWith("0x")).toBe(true);
    expect(data.length).toBeGreaterThan(200);
  });

  it("encodes zkSync finalizeEthWithdrawal", () => {
    const data = encodeZkSyncFinalizeEthWithdrawal({
      l2BatchNumber: "500000",
      l2MessageIndex: "0",
      l2TxNumberInBatch: 1,
      message: "0x1234",
      merkleProof: [...PROOF],
    });
    expect(data.startsWith("0x")).toBe(true);
  });

  it("reserves L2 gas before withdraw", () => {
    expect(computeWithdrawableL2(L2_GAS_RESERVE_WEI)).toBe(0n);
    expect(computeWithdrawableL2(L2_GAS_RESERVE_WEI + 1n)).toBe(1n);
  });

  it("plans fail-closed when 137 ETH is not on L1 and no merkle proof", () => {
    const plan = buildWithdrawalPlan(
      { ethereumWei: 480_906_268_409n, zksyncWei: 6_733_194_498_430_073n },
      { l1Receiver: TREASURE_VAULT },
    );
    expect(plan.l2WithdrawTo).toBe(ZKSYNC_L2_ETH_TOKEN);
    expect(plan.zksyncL1Diamond).toBe(ZKSYNC_L1_DIAMOND);
    expect(plan.withdrawableL2Wei).not.toBe("0");
    expect(plan.ethrexClaimCalldata).toBeNull();
    expect(plan.blockers.some((b) => /137 ETH is proof-locked/i.test(b))).toBe(true);
    expect(plan.blockers.some((b) => /merkle proof/i.test(b))).toBe(true);
  });

  it("includes ethrex calldata when proof is present", () => {
    const plan = buildWithdrawalPlan(
      { ethereumWei: 0n, zksyncWei: 0n },
      {
        ethrexCommonBridgeL1: "0x1111111111111111111111111111111111111111",
        ethrexProof: {
          claimedAmountWei: "1000",
          withdrawalBatchNumber: "1",
          withdrawalMessageId: "0",
          withdrawalProof: [...PROOF],
        },
      },
    );
    expect(plan.ethrexClaimCalldata).toMatch(/^0x/);
  });
});
