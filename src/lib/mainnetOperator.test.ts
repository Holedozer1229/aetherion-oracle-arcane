import { describe, expect, it } from "vitest";
import { buildMainnetOperatorStatus } from "./mainnetOperator";
import { CLAIM_TX_VALUE_WEI } from "./zkStarknetClaim";

describe("mainnetOperator", () => {
  it("fails closed when 137 ETH is not on L1 and vault is EOA", () => {
    const status = buildMainnetOperatorStatus({
      vaultL1Wei: 480_906_268_409n,
      vaultZkWei: 6_733_194_498_430_073n,
      signerPresent: false,
      claimValueWei: "0",
      claimContractIsContract: false,
      provenanceVerdict: "PROOF_LOCKED",
      provenanceOnChainL1TxFound: 0,
      injectBytecodePresent: true,
      solanaRecipient: "ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt",
    });
    expect(status.verdict).toBe("FAIL_CLOSED");
    expect(status.readyToBroadcast).toBe(false);
    expect(status.softwareReady).toBe(true);
    expect(status.claimTxValueWei).toBe(CLAIM_TX_VALUE_WEI);
    expect(status.onChain.spendableCanonical).toBe(false);
    expect(status.blockers.some((b) => /not spendable on L1/i.test(b))).toBe(true);
    expect(status.blockers.some((b) => /EOA/i.test(b))).toBe(true);
    expect(status.stages.find((s) => s.id === "l2_withdraw")?.status).toBe("blocked");
  });

  it("does not mark L2 withdraw ready unless signer is the vault", () => {
    const status = buildMainnetOperatorStatus({
      vaultL1Wei: 0n,
      vaultZkWei: 6_733_194_498_430_073n,
      signerPresent: true,
      signerAddress: "0xf8F395CEb5D866ecc94c7b1685A22432ef7F47d6",
      signerL1Wei: 0n,
      claimValueWei: "0",
      claimContractIsContract: false,
      injectBytecodePresent: true,
      solanaRecipient: "ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt",
    });
    expect(status.stages.find((s) => s.id === "l2_withdraw")?.status).toBe("blocked");
    expect(status.blockers.some((b) => /vault EOA/i.test(b))).toBe(true);
  });

  it("flags stale claim valueWei that attaches 137 ETH", () => {
    const status = buildMainnetOperatorStatus({
      vaultL1Wei: 0n,
      vaultZkWei: 0n,
      signerPresent: true,
      signerL1Wei: 10n ** 16n,
      claimValueWei: "137190325000000000000",
      claimContractIsContract: true,
      injectBytecodePresent: true,
      solanaRecipient: "ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt",
    });
    expect(status.softwareReady).toBe(false);
    expect(status.blockers.some((b) => /valueWei must be 0/i.test(b))).toBe(true);
  });

  it("is READY_TO_BROADCAST only with funded L1 + contract + key", () => {
    const status = buildMainnetOperatorStatus({
      vaultL1Wei: 137_190_325_000_000_000_000n,
      vaultZkWei: 0n,
      signerPresent: true,
      signerL1Wei: 137_190_325_000_000_000_000n,
      claimValueWei: "0",
      claimContractIsContract: true,
      provenanceVerdict: "VERIFIED",
      provenanceOnChainL1TxFound: 1,
      injectBytecodePresent: true,
      injectBridgeAddress: "0xabc",
      solanaRecipient: "ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt",
      ethrexProofPresent: true,
    });
    expect(status.verdict).toBe("READY_TO_BROADCAST");
    expect(status.onChain.spendableCanonical).toBe(true);
  });
});
