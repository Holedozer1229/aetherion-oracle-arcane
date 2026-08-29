import { describe, expect, it } from "vitest";
import { evmPrivateKeyFromSolanaSecret, SKYNT_PORTFOLIO_EVM } from "./bridgeKeyResolver";
import { privateKeyToAccount } from "viem/accounts";

describe("bridgeKeyResolver", () => {
  it("maps solana seed bytes to deterministic EVM address", () => {
    const seed = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32]);
    const pk = evmPrivateKeyFromSolanaSecret(seed);
    expect(pk).toMatch(/^0x[0-9a-f]{64}$/i);
    expect(privateKeyToAccount(pk).address).toMatch(/^0x/);
  });

  it("documents SKYNT portfolio address constant", () => {
    expect(SKYNT_PORTFOLIO_EVM).toBe("0x5592CF5822Dea1c7AC79E17DDaBD67B2B095Db2A");
  });
});
