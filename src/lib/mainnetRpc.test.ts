import { describe, expect, it } from "vitest";
import { ETHEREUM_RPC_DEFAULT, ethereumRpc, zksyncRpc } from "./mainnetRpc";

describe("mainnetRpc", () => {
  it("defaults Ethereum to publicnode (not llamarpc)", () => {
    expect(ETHEREUM_RPC_DEFAULT).toBe("https://ethereum.publicnode.com");
    expect(ETHEREUM_RPC_DEFAULT).not.toMatch(/llamarpc/);
    expect(ethereumRpc()).not.toMatch(/llamarpc/);
    expect(zksyncRpc()).toMatch(/zksync/);
  });
});
