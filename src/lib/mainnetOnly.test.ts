import { describe, expect, it } from "vitest";
import {
  buildMainnetOnlyPolicy,
  ETHEREUM_MAINNET_CHAIN_ID,
  isRefusedChainId,
  REFUSED_CHAIN_IDS,
} from "./mainnetOnly";

describe("mainnetOnly", () => {
  it("policy targets Ethereum mainnet chainId 1", () => {
    const p = buildMainnetOnlyPolicy();
    expect(p.ethereum.chainId).toBe(1);
    expect(p.genesis.chainId).toBe(1);
    expect(p.refused.sepolia).toBe(true);
    expect(p.refused.hardhatLocalhost).toBe(true);
  });

  it("refuses sepolia and hardhat", () => {
    expect(isRefusedChainId(11155111)).toBe(true);
    expect(isRefusedChainId(31337)).toBe(true);
    expect(isRefusedChainId(ETHEREUM_MAINNET_CHAIN_ID)).toBe(false);
    expect(REFUSED_CHAIN_IDS).toContain(280);
  });
});
