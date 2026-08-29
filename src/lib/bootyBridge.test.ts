import { describe, expect, it } from "vitest";
import { buildBootyBridgePlan, parseClaimTx, weiToEth } from "./bootyBridge";

const CLAIM = {
  function: "submitVAA",
  contract: "SphinxWormholeBridge",
  to: "0xc5a47c9adab637d1caa791cce193079d22c8cb20",
  amount_wei: "137190325000000000",
  amount_eth: 0.13719,
  calldata_hex: "0x223775e70e6a77718aa35b95324d8c5249333ee1c1b468e1b1110089ebe4d958",
  status: "SIGNED_READY_TO_BROADCAST",
};

describe("bootyBridge", () => {
  it("parses claim tx calldata", () => {
    const tx = parseClaimTx(CLAIM);
    expect(tx.to).toMatch(/^0x/);
    expect(tx.data).toMatch(/^0x/);
    expect(tx.value).toBe(137190325000000000n);
  });

  it("flags blocker when vault balance below claim", () => {
    const plan = buildBootyBridgePlan(
      { ethereumWei: 0n, zksyncWei: 6_664_630_444_351_097n, totalEth: 0.0066 },
      "ESs5u7DPeq7h8SMgYfL8t4M5X2QXc3PtjEUaMhADU9yt",
      CLAIM,
    );
    expect(plan.claimReady).toBe(true);
    expect(plan.blockers.length).toBeGreaterThan(0);
    expect(plan.targetSol).toBeGreaterThan(2000);
  });

  it("converts wei to eth", () => {
    expect(weiToEth(1_000_000_000_000_000_000n)).toBe(1);
  });
});
