import { describe, expect, it } from "vitest";
import { URUU_WRAP_STATUS } from "./uruu";
import {
  WETH_WRAP_STATUS,
  buildWrapLiveView,
  encodeWethWithdraw,
} from "./wrapLive";
import { encodeWethDeposit } from "./eipUruuBridgeClaim";

describe("wrapLive", () => {
  it("marks canonical WETH live and URUU custody wrap not live", () => {
    const view = buildWrapLiveView();
    expect(WETH_WRAP_STATUS).toBe("Live");
    expect(view.weth.live).toBe(true);
    expect(view.uruu.wrapStatus).toBe(URUU_WRAP_STATUS);
    expect(view.uruu.custodyWrapLive).toBe(false);
    expect(view.honesty.wethWrapLive).toBe(true);
    expect(view.honesty.uruuCustodyWrapLive).toBe(false);
    expect(view.honesty.doesNotMint137Eth).toBe(true);
    expect(view.honesty.doesNotMintWuruu).toBe(true);
    expect(view.rails.find((r) => r.id === "weth")?.live).toBe(true);
    expect(view.rails.find((r) => r.id === "uruu-wuruu")?.live).toBe(false);
  });

  it("encodes WETH deposit and withdraw without inventing 137 ETH", () => {
    expect(encodeWethDeposit()).toMatch(/^0xd0e30db0$/i);
    expect(encodeWethWithdraw(1n)).toMatch(/^0x2e1a7d4d/i);
    const view = buildWrapLiveView({ fairLatticeMainnet: false });
    expect(view.honesty.note).toMatch(/ledger-only/i);
    expect(view.rails.find((r) => r.id === "curve")?.live).toBe(false);
  });
});
