import { describe, expect, it } from "vitest";
import { URUU_ADDRESS } from "./uruu";
import { TREASURE_VAULT } from "./pirateTreasureFunding";
import { ZKSYNC_L1_DIAMOND } from "./vacuumWatch";
import {
  buildEipUruuBridgeClaim,
  encodeL1ToL2EthDeposit,
  encodeWethDeposit,
  eipGates,
} from "./eipUruuBridgeClaim";

describe("eipUruuBridgeClaim", () => {
  it("passes EIP-2 / EIP-6 / EIP-3326 / EIP-7949 gates", () => {
    const gates = eipGates();
    expect(gates.map((g) => g.id)).toEqual(["eip-2", "eip-6", "eip-3326", "eip-7949"]);
    expect(gates.every((g) => g.ok)).toBe(true);
  });

  it("encodes WETH deposit and zkSync L1→L2 mailbox call", () => {
    expect(encodeWethDeposit()).toMatch(/^0xd0e30db0$/i);
    const data = encodeL1ToL2EthDeposit(TREASURE_VAULT, 0n);
    expect(data.startsWith("0x")).toBe(true);
    expect(data.length).toBeGreaterThan(10);
  });

  it("fail-closes broadcast and does not treat 137 ETH as L1", () => {
    const claim = buildEipUruuBridgeClaim({ live: true, operatorWei: 0n, l1Wei: 0n });
    expect(claim.gatesPass).toBe(true);
    expect(claim.broadcast).toBe("FAIL_CLOSED");
    expect(claim.txHash).toBeNull();
    expect(claim.spendable.ledgerIsL1).toBe(false);
    expect(claim.wrap.uruu).toBe(URUU_ADDRESS);
    expect(claim.wrap.wrapLive).toBe(false);
    expect(claim.wrap.wethLive).toBe(true);
    expect(claim.honesty.wethWrapLive).toBe(true);
    expect(claim.blockers).not.toContain("uruu_wrap_not_live");
    expect(claim.l1ToL2.diamond).toBe(ZKSYNC_L1_DIAMOND);
    expect(claim.blockers).toContain("operator_l1_empty");
    expect(claim.blockers).toContain("ledger_137_not_l1");
    expect(claim.honesty.doesNotMint137Eth).toBe(true);
  });
});
